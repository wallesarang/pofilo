package main

import (
	"bytes"
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/purpshell/meowcaller"
)

const (
	DefaultTTSRate = 135 // Slow, clear phone speed (WPM)
	MinTTSRate     = 95
	MaxTTSRate     = 200
)

func clampTTSRate(r int) int {
	if r <= 0 {
		return DefaultTTSRate
	}
	if r < MinTTSRate {
		return MinTTSRate
	}
	if r > MaxTTSRate {
		return MaxTTSRate
	}
	return r
}

// ContinuousAudioSource feeds meowcaller 960-sample (60 ms @ 16 kHz) float32 frames continuously.
// Never returns io.EOF until Close() so the call never drops RTP or triggers "Reconnecting...".
type ContinuousAudioSource struct {
	mu      sync.Mutex
	samples []float32
	closed  bool
}

func NewContinuousAudioSource() *ContinuousAudioSource {
	return &ContinuousAudioSource{}
}

func (s *ContinuousAudioSource) EnqueuePCM16(pcm []byte, interrupt bool) {
	if len(pcm) < 2 {
		return
	}
	n := len(pcm) / 2
	floats := make([]float32, n)
	for i := 0; i < n; i++ {
		v := int16(binary.LittleEndian.Uint16(pcm[i*2 : i*2+2]))
		floats[i] = float32(v) / 32768.0
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return
	}
	if interrupt {
		s.samples = floats
	} else {
		s.samples = append(s.samples, floats...)
	}
}

func (s *ContinuousAudioSource) ReadFrame() ([]float32, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return nil, io.EOF
	}
	frame := make([]float32, meowcaller.FrameSamples)
	if len(s.samples) == 0 {
		// Emit silence frame to keep RTP alive cleanly
		return frame, nil
	}
	take := meowcaller.FrameSamples
	if len(s.samples) < take {
		take = len(s.samples)
	}
	copy(frame, s.samples[:take])
	s.samples = s.samples[take:]
	return frame, nil
}

func (s *ContinuousAudioSource) Close() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closed = true
	s.samples = nil
	return nil
}

// CallerVADSink receives live float32 16 kHz frames from the peer, runs lightweight RMS VAD,
// ignores self-echo while AI is speaking, and invokes onUtterance with raw s16le PCM.
type CallerVADSink struct {
	mu                sync.Mutex
	enabled           bool
	aiSpeakingUntil   time.Time
	inSpeech          bool
	buf               []byte
	consecutiveSpeech float64
	silenceMs         float64
	onSpeechStart     func()
	onUtterance       func(pcm []byte, durationMs int)
}

func NewCallerVADSink(onSpeechStart func(), onUtterance func([]byte, int)) *CallerVADSink {
	return &CallerVADSink{
		enabled:       true,
		onSpeechStart: onSpeechStart,
		onUtterance:   onUtterance,
	}
}

func (v *CallerVADSink) SetEnabled(en bool) {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.enabled = en
	if !en {
		v.resetLocked()
	}
}

func (v *CallerVADSink) MarkAISpeaking(durationMs int) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if durationMs < 800 {
		durationMs = 800
	}
	until := time.Now().Add(time.Duration(durationMs+450) * time.Millisecond)
	if until.After(v.aiSpeakingUntil) {
		v.aiSpeakingUntil = until
	}
	v.resetLocked()
}

func (v *CallerVADSink) resetLocked() {
	v.inSpeech = false
	v.buf = nil
	v.consecutiveSpeech = 0
	v.silenceMs = 0
}

func (v *CallerVADSink) WriteFrame(frame []float32) error {
	if len(frame) == 0 {
		return nil
	}
	v.mu.Lock()
	if !v.enabled || time.Now().Before(v.aiSpeakingUntil) {
		v.mu.Unlock()
		return nil
	}

	var sumSq float64
	pcm := make([]byte, len(frame)*2)
	for i, sample := range frame {
		s := float64(sample)
		sumSq += s * s
		clamped := math.Max(-1.0, math.Min(1.0, s))
		binary.LittleEndian.PutUint16(pcm[i*2:i*2+2], uint16(int16(clamped*32767)))
	}
	rms := math.Sqrt(sumSq / float64(len(frame)))
	frameMs := float64(len(frame)) * 1000.0 / float64(meowcaller.SampleRate)

	var emitPCM []byte
	var emitDur int
	triggerStart := false

	if rms >= 0.014 {
		v.silenceMs = 0
		v.consecutiveSpeech += frameMs
		if !v.inSpeech && v.consecutiveSpeech >= 110 {
			v.inSpeech = true
			triggerStart = true
		}
		if v.inSpeech {
			v.buf = append(v.buf, pcm...)
		}
	} else if v.inSpeech {
		v.buf = append(v.buf, pcm...)
		v.silenceMs += frameMs
		if v.silenceMs >= 750 {
			emitPCM, emitDur = v.takeUtteranceLocked()
		}
	} else {
		v.consecutiveSpeech = 0
	}

	if v.inSpeech && len(v.buf) >= meowcaller.SampleRate*2*10 {
		emitPCM, emitDur = v.takeUtteranceLocked()
	}
	cbStart := v.onSpeechStart
	cbUtt := v.onUtterance
	v.mu.Unlock()

	if triggerStart && cbStart != nil {
		go cbStart()
	}
	if len(emitPCM) > 0 && cbUtt != nil {
		go cbUtt(emitPCM, emitDur)
	}
	return nil
}

func (v *CallerVADSink) takeUtteranceLocked() ([]byte, int) {
	pcm := v.buf
	durMs := int(float64(len(pcm)/2) * 1000.0 / float64(meowcaller.SampleRate))
	v.resetLocked()
	if durMs < 320 {
		return nil, 0
	}
	return pcm, durMs
}

func (v *CallerVADSink) Close() error {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.enabled = false
	v.resetLocked()
	return nil
}

// PCMToWAV wraps s16le mono 16 kHz PCM into a standard 44-byte RIFF WAVE buffer.
func PCMToWAV(pcm []byte, sampleRate int) []byte {
	if sampleRate <= 0 {
		sampleRate = meowcaller.SampleRate
	}
	var h [44]byte
	copy(h[0:4], "RIFF")
	binary.LittleEndian.PutUint32(h[4:8], uint32(36+len(pcm)))
	copy(h[8:12], "WAVE")
	copy(h[12:16], "fmt ")
	binary.LittleEndian.PutUint32(h[16:20], 16)
	binary.LittleEndian.PutUint16(h[20:22], 1)
	binary.LittleEndian.PutUint16(h[22:24], 1)
	binary.LittleEndian.PutUint32(h[24:28], uint32(sampleRate))
	binary.LittleEndian.PutUint32(h[28:32], uint32(sampleRate*2))
	binary.LittleEndian.PutUint16(h[32:34], 2)
	binary.LittleEndian.PutUint16(h[34:36], 16)
	copy(h[36:40], "data")
	binary.LittleEndian.PutUint32(h[40:44], uint32(len(pcm)))
	out := make([]byte, 44+len(pcm))
	copy(out[:44], h[:])
	copy(out[44:], pcm)
	return out
}

func ExtractWAVPCM(wav []byte) []byte {
	if len(wav) < 44 || string(wav[0:4]) != "RIFF" {
		return wav
	}
	off := 12
	for off+8 <= len(wav) {
		id := string(wav[off : off+4])
		sz := int(binary.LittleEndian.Uint32(wav[off+4 : off+8]))
		start := off + 8
		if id == "data" {
			end := start + sz
			if end > len(wav) {
				end = len(wav)
			}
			return wav[start:end]
		}
		off = start + sz + (sz % 2)
	}
	return wav[44:]
}

func GenerateTonePCM(durationMs int, freqHz float64) []byte {
	if durationMs <= 0 {
		durationMs = 500
	}
	total := meowcaller.SampleRate * durationMs / 1000
	buf := make([]byte, total*2)
	for i := 0; i < total; i++ {
		t := float64(i) / float64(meowcaller.SampleRate)
		env := math.Min(1.0, float64(i)/400.0) * math.Min(1.0, float64(total-i)/800.0)
		s := math.Sin(2*math.Pi*freqHz*t) * 0.25 * env
		binary.LittleEndian.PutUint16(buf[i*2:i*2+2], uint16(int16(s*32767)))
	}
	return buf
}

type TTSResult struct {
	PCM        []byte
	Engine     string
	Voice      string
	Rate       int
	DurationMs int
}

// SynthesizeSlowPCM generates calm, slow 16 kHz mono s16le PCM speech.
// macOS: native `/usr/bin/say -r <rate>` + `/usr/bin/afconvert`.
// Linux/other: Google TTS MP3 -> `ffmpeg` s16le 16 kHz mono (slowed via atempo).
func SynthesizeSlowPCM(text, voice string, rate int) TTSResult {
	clean := strings.TrimSpace(strings.Join(strings.Fields(text), " "))
	r := clampTTSRate(rate)
	if voice == "" {
		voice = "Samantha"
	}
	if clean == "" {
		pcm := GenerateTonePCM(500, 523.25)
		return TTSResult{PCM: pcm, Engine: "tone", Voice: voice, Rate: r, DurationMs: 500}
	}

	// 1. Native macOS say + afconvert (zero FFmpeg required)
	if runtime.GOOS == "darwin" {
		idBytes := make([]byte, 6)
		_, _ = rand.Read(idBytes)
		id := hex.EncodeToString(idBytes)
		aiff := filepath.Join(os.TempDir(), "whape-go-call-"+id+".aiff")
		wav := filepath.Join(os.TempDir(), "whape-go-call-"+id+".wav")
		defer os.Remove(aiff)
		defer os.Remove(wav)

		if err := exec.Command("/usr/bin/say", "-v", voice, "-r", strconv.Itoa(r), "-o", aiff, clean).Run(); err == nil {
			if err2 := exec.Command("/usr/bin/afconvert", "-f", "WAVE", "-d", "LEI16@16000", "-c", "1", aiff, wav).Run(); err2 == nil {
				if wb, rErr := os.ReadFile(wav); rErr == nil && len(wb) > 44 {
					pcm := ExtractWAVPCM(wb)
					dur := int(float64(len(pcm)/2) * 1000.0 / float64(meowcaller.SampleRate))
					return TTSResult{PCM: pcm, Engine: "macos-say", Voice: voice, Rate: r, DurationMs: dur}
				}
			}
		}
	}

	// 2. Cross-platform Google TTS + ffmpeg (works on Linux & macOS with ffmpeg)
	if mp3, err := fetchSimpleTTSMP3(clean); err == nil && len(mp3) > 100 {
		tempo := math.Max(0.75, math.Min(1.2, float64(r)/150.0))
		cmd := exec.Command("ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
			"-f", "s16le", "-ar", "16000", "-ac", "1", "-af", fmt.Sprintf("atempo=%.2f", tempo), "pipe:1")
		cmd.Stdin = bytes.NewReader(mp3)
		var out bytes.Buffer
		cmd.Stdout = &out
		if cmd.Run() == nil && out.Len() > 3200 {
			pcm := out.Bytes()
			dur := int(float64(len(pcm)/2) * 1000.0 / float64(meowcaller.SampleRate))
			return TTSResult{PCM: pcm, Engine: "ffmpeg-tts", Voice: "en", Rate: r, DurationMs: dur}
		}
	}

	pcm := GenerateTonePCM(650, 523.25)
	return TTSResult{PCM: pcm, Engine: "tone-fallback", Voice: voice, Rate: r, DurationMs: 650}
}

func fetchSimpleTTSMP3(text string) ([]byte, error) {
	if len(text) > 180 {
		text = text[:180]
	}
	u := "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=" + url.QueryEscape(text)
	req, err := http.NewRequest("GET", u, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("tts status %d", resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 1024*1024))
}
