package main

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/purpshell/meowcaller"
)

func TestContinuousAudioSourceNeverEndsUntilClosed(t *testing.T) {
	src := NewContinuousAudioSource()
	src.EnqueuePCM16(GenerateTonePCM(120, 440), false)

	// Read 5 frames (300ms): first 2 are tone, remaining 3 must seamlessly be silence (no EOF!)
	for i := 0; i < 5; i++ {
		frame, err := src.ReadFrame()
		if err != nil {
			t.Fatalf("frame %d unexpected err: %v", i, err)
		}
		if len(frame) != meowcaller.FrameSamples {
			t.Fatalf("expected %d samples, got %d", meowcaller.FrameSamples, len(frame))
		}
	}
	_ = src.Close()
	if _, err := src.ReadFrame(); err == nil {
		t.Fatalf("expected io.EOF after Close()")
	}
}

func TestCallingManagerSimulateAcceptRejectAndVoiceOTP(t *testing.T) {
	mgr := NewCallingManager(t.TempDir())

	// 1. Simulate incoming call -> accept -> speak -> hangup
	sim := mgr.SimulateIncomingCall("+919876543210", "Sarang", false)
	if sim.Status != "ringing" {
		t.Fatalf("expected ringing, got %s", sim.Status)
	}
	acc, err := mgr.AcceptCall(sim.ID, "Hello from Go calling", false)
	if err != nil || acc.Status != "active" {
		t.Fatalf("accept failed: %v (%s)", err, acc.Status)
	}
	turn, wavB64, err := mgr.SpeakInCall(sim.ID, "Testing slow voice")
	if err != nil || turn.Text == "" || len(wavB64) < 64 {
		t.Fatalf("speak failed: %v", err)
	}
	ended, err := mgr.HangupCall(sim.ID)
	if err != nil || ended.Status != "ended" {
		t.Fatalf("hangup failed: %v", err)
	}

	// 2. Voice Call OTP generation & verification
	otpRes, err := mgr.TriggerVoiceCallOTP("+27631380530", "sarangwalle@gmail.com", true)
	if err != nil {
		t.Fatalf("TriggerVoiceCallOTP failed: %v", err)
	}
	code, _ := otpRes["previewCode"].(string)
	if len(code) != 6 {
		t.Fatalf("expected 6-digit previewCode, got %q", code)
	}
	if ok, _ := mgr.VerifyVoiceCallOTP("+27631380530", "000000"); ok {
		t.Fatalf("expected wrong OTP to fail")
	}
	if ok, errMsg := mgr.VerifyVoiceCallOTP("+27631380530", code); !ok {
		t.Fatalf("expected valid OTP to verify, got %s", errMsg)
	}
}

func TestConfigVPSAndOriginHandling(t *testing.T) {
	mgr := NewCallingManager(t.TempDir())
	handler := buildHandler(mgr, "")
	req := httptest.NewRequest(http.MethodPut, "/api/calls/config", strings.NewReader(`{"autoReplyOnReject":false,"autoSpeakOnAccept":false,"aiConversationEnabled":false}`))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != 200 {
		t.Fatalf("config: %d", rec.Code)
	}
	cfg := mgr.SafeConfig()
	if cfg["autoReplyOnReject"] != false || cfg["autoSpeakOnAccept"] != false || cfg["aiConversationEnabled"] != false || cfg["callReconnectAllowed"] != false {
		t.Fatalf("unexpected settings: %+v", cfg)
	}
	reloaded := NewCallingManager(filepath.Dir(mgr.configFile))
	if reloaded.SafeConfig()["autoSpeakOnAccept"] != false {
		t.Fatal("settings did not survive restart")
	}
	req = httptest.NewRequest(http.MethodPost, "/api/vps/sync", strings.NewReader(`{"userId":"test-user","connectedPhone":"+919999999999","jwtToken":"never-store-this"}`))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != 200 || mgr.VPSInfo()["userId"] != "test-user" {
		t.Fatal("VPS metadata sync failed")
	}
	if _, exists := mgr.VPSInfo()["jwtToken"]; exists {
		t.Fatal("VPS token persisted")
	}
	req = httptest.NewRequest(http.MethodPost, "/api/calls/place", strings.NewReader(`{}`))
	req.Header.Set("Origin", "https://untrusted.example")
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("untrusted origin: %d", rec.Code)
	}
}

func TestDisconnectFinalizesCallsWithoutRetry(t *testing.T) {
	mgr := NewCallingManager(t.TempDir())
	call := mgr.SimulateIncomingCall("+919999999999", "Test", false)
	mgr.Disconnect(false)
	snap := mgr.Snapshot()
	if len(snap["ringing"].([]CallRecord)) != 0 || len(snap["active"].([]CallRecord)) != 0 {
		t.Fatal("disconnect retained calls")
	}
	history := snap["history"].([]CallRecord)
	if len(history) != 1 || history[0].Status != "ended" {
		t.Fatal("call was not ended")
	}
	if _, err := mgr.AcceptCall(call.ID, "", false); err == nil {
		t.Fatal("ended call was resumed")
	}
}
