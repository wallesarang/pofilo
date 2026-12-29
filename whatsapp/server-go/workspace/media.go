package workspace

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"image"
	"image/draw"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// ---------------- PRO-ONLY CLIENT MEDIA STORAGE (COMPRESSED JPEG <= 1 MB) ----------------
// Stores uploaded client images inside each user's isolated VPS folder:
//   workspaces/<uid>/media/img_<hex>.jpg
// Strictly rejects videos and non-image payloads, always re-encodes to clean JPEG <= 1 MB,
// and returns a public HTTPS URL usable in WhatsApp messages & Google Sheets =IMAGE(...).

const (
	MaxMediaUploadRawBytes = 12 * 1024 * 1024 // 12 MB raw upload cap before server compression
	MaxMediaStoredBytes    = 1024 * 1024      // 1 MB target max stored JPEG size
	MaxMediaPerUser        = 150              // Guardrail per client folder
	MaxImageDimension      = 1600             // Resize longest side if larger
)

var validMediaFilenameRe = regexp.MustCompile(`^img_[a-f0-9]{10,20}\.jpg$`)

type UploadedMediaResult struct {
	FileName  string `json:"fileName"`
	URL       string `json:"url"`
	SizeBytes int    `json:"sizeBytes"`
	Width     int    `json:"width"`
	Height    int    `json:"height"`
	Format    string `json:"format"`
	CreatedAt string `json:"createdAt"`
}

func isVideoFileNameOrMime(fileName, contentType string) bool {
	ct := strings.ToLower(strings.TrimSpace(contentType))
	if strings.HasPrefix(ct, "video/") {
		return true
	}
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(fileName)))
	switch ext {
	case ".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".3gp", ".wmv", ".flv":
		return true
	}
	return false
}

// resizeImageNearestBilinear downscales an image smoothly (box/bilinear) to fit within maxDim.
func downscaleImage(src image.Image, maxDim int) *image.RGBA {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= 0 || h <= 0 {
		return image.NewRGBA(image.Rect(0, 0, 1, 1))
	}
	newW, newH := w, h
	if w > maxDim || h > maxDim {
		if w >= h {
			newW = maxDim
			newH = (h * maxDim) / w
		} else {
			newH = maxDim
			newW = (w * maxDim) / h
		}
		if newW < 1 {
			newW = 1
		}
		if newH < 1 {
			newH = 1
		}
	}

	// Flatten onto white background (so transparent PNGs look crisp in JPEG)
	dst := image.NewRGBA(image.Rect(0, 0, newW, newH))
	draw.Draw(dst, dst.Bounds(), image.White, image.Point{}, draw.Src)

	if newW == w && newH == h {
		draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Over)
		return dst
	}

	// Bilinear downscale with alpha compositing onto white
	xRatio := float64(w) / float64(newW)
	yRatio := float64(h) / float64(newH)
	for dy := 0; dy < newH; dy++ {
		sy := int(float64(dy)*yRatio) + b.Min.Y
		if sy >= b.Max.Y {
			sy = b.Max.Y - 1
		}
		for dx := 0; dx < newW; dx++ {
			sx := int(float64(dx)*xRatio) + b.Min.X
			if sx >= b.Max.X {
				sx = b.Max.X - 1
			}
			r16, g16, b16, a16 := src.At(sx, sy).RGBA()
			a := float64(a16) / 65535.0
			r := uint8((float64(r16)/65535.0 + (1.0-a)) * 255.0)
			g := uint8((float64(g16)/65535.0 + (1.0-a)) * 255.0)
			bl := uint8((float64(b16)/65535.0 + (1.0-a)) * 255.0)
			off := dst.PixOffset(dx, dy)
			dst.Pix[off+0] = r
			dst.Pix[off+1] = g
			dst.Pix[off+2] = bl
			dst.Pix[off+3] = 255
		}
	}
	return dst
}

// SaveClientImageJPEG validates an image upload (rejects videos), converts to compressed JPEG <= 1 MB,
// and saves it inside workspaces/<uid>/media/<fileId>.jpg.
func (m *Manager) SaveClientImageJPEG(rawUID string, rawBytes []byte, fileName, contentType, publicAPIBase string) (UploadedMediaResult, error) {
	if isVideoFileNameOrMime(fileName, contentType) {
		return UploadedMediaResult{}, fmt.Errorf("Videos are not allowed. Upload an image (PNG, JPG, WEBP, or HEIC).")
	}
	if len(rawBytes) == 0 {
		return UploadedMediaResult{}, fmt.Errorf("Empty image upload.")
	}
	if len(rawBytes) > MaxMediaUploadRawBytes {
		return UploadedMediaResult{}, fmt.Errorf("Image is too large (max 12 MB before compression).")
	}

	// Verify actual decoded image (blocks videos/scripts spoofed with .png/.jpg extensions)
	img, _, err := image.Decode(bytes.NewReader(rawBytes))
	if err != nil {
		return UploadedMediaResult{}, fmt.Errorf("Unsupported image format. Upload a PNG, JPG, WEBP, or HEIC photo.")
	}

	// Compress into JPEG strictly <= 1 MB (downscale + step quality if needed)
	maxDim := MaxImageDimension
	var jpegBytes []byte
	var finalW, finalH int

	for attempt := 0; attempt < 3; attempt++ {
		rgba := downscaleImage(img, maxDim)
		finalW = rgba.Bounds().Dx()
		finalH = rgba.Bounds().Dy()
		for _, q := range []int{84, 72, 60, 48, 36} {
			var buf bytes.Buffer
			if encErr := jpeg.Encode(&buf, rgba, &jpeg.Options{Quality: q}); encErr != nil {
				return UploadedMediaResult{}, fmt.Errorf("Could not compress image to JPEG.")
			}
			jpegBytes = buf.Bytes()
			if len(jpegBytes) <= MaxMediaStoredBytes {
				break
			}
		}
		if len(jpegBytes) <= MaxMediaStoredBytes {
			break
		}
		maxDim = int(float64(maxDim) * 0.72)
		if maxDim < 480 {
			maxDim = 480
		}
	}

	if len(jpegBytes) == 0 || len(jpegBytes) > MaxMediaStoredBytes {
		return UploadedMediaResult{}, fmt.Errorf("Image could not be compressed under 1 MB. Try a smaller photo.")
	}

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return UploadedMediaResult{}, err
	}
	mediaDir := filepath.Join(dir, "media")
	if err := os.MkdirAll(mediaDir, 0o700); err != nil {
		return UploadedMediaResult{}, err
	}

	// Enforce per-user media file count guardrail
	if entries, rErr := os.ReadDir(mediaDir); rErr == nil && len(entries) >= MaxMediaPerUser {
		return UploadedMediaResult{}, fmt.Errorf("Media storage limit (%d images) reached. Contact support or clear unused files.", MaxMediaPerUser)
	}

	fileID := newID("img") + ".jpg"
	fullPath := filepath.Join(mediaDir, fileID)
	if err := os.WriteFile(fullPath, jpegBytes, 0o600); err != nil {
		return UploadedMediaResult{}, err
	}

	base := strings.TrimRight(strings.TrimSpace(publicAPIBase), "/")
	if base == "" {
		base = "https://wapi.5araang.in"
	}
	publicURL := fmt.Sprintf("%s/api/media/%s/%s", base, uid, fileID)

	return UploadedMediaResult{
		FileName:  fileID,
		URL:       publicURL,
		SizeBytes: len(jpegBytes),
		Width:     finalW,
		Height:    finalH,
		Format:    "jpeg",
		CreatedAt: time.Now().UTC().Format(time.RFC3339),
	}, nil
}

// DecodeBase64ImagePayload extracts raw bytes from a data URL or pure base64 string.
func DecodeBase64ImagePayload(raw string) ([]byte, string, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return nil, "", fmt.Errorf("Empty image data")
	}
	mimeType := ""
	if strings.HasPrefix(s, "data:") {
		comma := strings.Index(s, ",")
		if comma == -1 {
			return nil, "", fmt.Errorf("Invalid data URL")
		}
		meta := s[5:comma]
		if semi := strings.Index(meta, ";"); semi != -1 {
			mimeType = strings.ToLower(strings.TrimSpace(meta[:semi]))
		}
		s = s[comma+1:]
	}
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		return nil, mimeType, fmt.Errorf("Invalid base64 image payload")
	}
	return b, mimeType, nil
}

// ResolveClientMediaPath safely resolves workspaces/<uid>/media/<fileName> preventing path traversal.
func (m *Manager) ResolveClientMediaPath(rawUID, fileName string) (string, error) {
	uid := SanitizeUserID(rawUID)
	if uid == "" {
		return "", fmt.Errorf("invalid user")
	}
	cleanFile := strings.TrimSpace(fileName)
	if !validMediaFilenameRe.MatchString(cleanFile) {
		return "", fmt.Errorf("invalid media file")
	}
	p := filepath.Join(m.RootDir, uid, "media", cleanFile)
	if _, err := os.Stat(p); err != nil {
		return "", err
	}
	return p, nil
}
