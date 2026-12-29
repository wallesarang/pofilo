import React, { useRef, useState } from 'react';
import {
  Upload,
  Lock,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  X
} from 'lucide-react';
import { uploadWorkspaceImage } from '../../lib/workspaceApi';

const VIDEO_EXT_RE = /\.(mp4|mov|avi|mkv|webm|m4v|3gp|wmv|flv)$/i;
const MAX_UPLOAD_BYTES = 1024 * 1024; // ~1 MB target

// Converts PNG / WEBP / JPG / HEIC (when browser decodes) into a compressed JPEG <= 1 MB via canvas
async function compressImageFileToJpegDataUrl(file) {
  const bitmapOrImg = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('This browser could not decode that image format. Try PNG or JPG.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });

  let maxDim = 1600;
  let dataUrl = '';

  for (let pass = 0; pass < 3; pass++) {
    let w = bitmapOrImg.naturalWidth || bitmapOrImg.width;
    let h = bitmapOrImg.naturalHeight || bitmapOrImg.height;
    if (w > maxDim || h > maxDim) {
      if (w >= h) {
        h = Math.max(1, Math.round((h * maxDim) / w));
        w = maxDim;
      } else {
        w = Math.max(1, Math.round((w * maxDim) / h));
        h = maxDim;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmapOrImg, 0, 0, w, h);

    for (const q of [0.85, 0.72, 0.6, 0.48, 0.36]) {
      dataUrl = canvas.toDataURL('image/jpeg', q);
      const approxBytes = Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
      if (approxBytes <= MAX_UPLOAD_BYTES) {
        return dataUrl;
      }
    }
    maxDim = Math.max(540, Math.round(maxDim * 0.72));
  }
  return dataUrl;
}

export default function ImageUploaderField({
  label = 'Image URL or Upload',
  value = '',
  onChange,
  isPro = false,
  onOpenUpgrade,
  placeholder = 'https://example.com/photo.jpg',
  syncToSheet = true,
  sheetContext = 'Uploaded Image',
  showToast
}) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [metaBadge, setMetaBadge] = useState('');
  const [showProNotice, setShowProNotice] = useState(false);

  const handlePickClick = () => {
    setError('');
    if (!isPro) {
      setShowProNotice(true);
      return;
    }
    fileRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setMetaBadge('');

    if (file.type?.startsWith('video/') || VIDEO_EXT_RE.test(file.name || '')) {
      setError('Videos are not allowed. Upload an image (PNG, JPG, WEBP, or HEIC).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Image is too large (max 15 MB before compression).');
      return;
    }

    setUploading(true);
    try {
      const jpegDataUrl = await compressImageFileToJpegDataUrl(file);
      const res = await uploadWorkspaceImage({
        dataUrl: jpegDataUrl,
        fileName: file.name,
        syncToSheet,
        context: sheetContext
      });
      if (res.success && res.url) {
        onChange(res.url);
        const kb = Math.max(1, Math.round((res.sizeBytes || 0) / 1024));
        setMetaBadge(`JPEG · ${kb} KB · Saved to VPS & Sheet`);
        if (showToast) showToast(`Image converted to JPEG (${kb} KB) & uploaded!`);
      } else {
        if (res.code === 'PRO_REQUIRED') {
          setShowProNotice(true);
        } else {
          setError(res.error || 'Image upload failed.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Could not process image. Try a PNG or JPG file.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11.5px] font-medium text-[#55524B]">{label}</label>
        <span className="text-[10px] font-mono text-[#8E8B82]">
          {isPro ? 'Link or Upload (JPEG ≤ 1 MB)' : 'Link (Free/₹99) · Upload (Pro)'}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="url"
          value={value || ''}
          onChange={(e) => {
            setMetaBadge('');
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E3E0D7] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
        />

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.png,.jpg,.jpeg,.webp,.heic,.heif"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={handlePickClick}
          className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
            isPro
              ? 'bg-[#171614] hover:bg-[#2B2A27] text-white'
              : 'bg-[#F3F2EE] hover:bg-[#EAE8E1] border border-[#DEDCD4] text-[#42403B]'
          }`}
          title={
            isPro
              ? 'Upload image (PNG/JPG/WEBP/HEIC -> auto-converted to compressed JPEG ≤ 1 MB)'
              : 'Direct image upload requires Pro plan (₹299/mo)'
          }
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isPro ? (
            <Upload className="w-3.5 h-3.5 text-[#25D366]" />
          ) : (
            <Lock className="w-3 h-3 text-amber-600" />
          )}
          <span>{uploading ? 'Uploading...' : isPro ? 'Upload' : 'Upload · Pro'}</span>
        </button>
      </div>

      {showProNotice && !isPro && (
        <div className="p-3 rounded-xl bg-[#171614] text-white space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] leading-relaxed text-white/85">
              <strong className="text-[#25D366]">Pro Feature:</strong> Direct file upload (auto-compressed JPEG ≤ 1 MB stored in your client folder &amp; linked in Google Sheets) requires the <strong>Pro plan (₹299/mo)</strong>. Free and ₹99 plans can paste an image URL above.
            </div>
            <button
              type="button"
              onClick={() => setShowProNotice(false)}
              className="text-white/60 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={() => onOpenUpgrade('pro')}
              className="w-full py-1.5 rounded-lg bg-[#25D366] text-[#0A3416] text-[11px] font-bold cursor-pointer"
            >
              Upgrade to Pro — ₹299/mo
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {metaBadge && (
        <div className="p-2 rounded-lg bg-[#EDF9F2] border border-[#CBEFD9] text-[10.5px] text-[#128C4A] flex items-center gap-1.5 font-mono">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{metaBadge}</span>
        </div>
      )}

      {value && /^https?:\/\//i.test(value) && (
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
          <img
            src={value}
            alt="Preview"
            className="w-11 h-11 rounded-lg object-cover border border-[#E3E0D7] bg-white shrink-0"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#171614]">
              <ImageIcon className="w-3 h-3 text-[#128C4A]" />
              <span>Image attached</span>
            </div>
            <div className="text-[10px] font-mono text-[#7D7A72] truncate">{value}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMetaBadge('');
              onChange('');
            }}
            className="p-1 text-[#9A968C] hover:text-red-600 cursor-pointer"
            title="Remove image"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
