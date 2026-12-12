import React, { useRef, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, ExternalLink, Check, Trash2, AlertTriangle, Layers, Zap, Link as LinkIcon } from 'lucide-react';
import { renderCustomQRCode } from '../lib/renderCustomQR';
import { getDedicatedRedirectUrl } from '../lib/qrService';

// Calculate relative luminance for contrast checking
function getLuminance(hex) {
  if (!hex || hex === 'transparent' || hex === '#00000000') return 1;
  const clean = hex.replace('#', '');
  if (clean.length < 6) return 0.5;
  const rgb = [
    parseInt(clean.substr(0, 2), 16) / 255,
    parseInt(clean.substr(2, 2), 16) / 255,
    parseInt(clean.substr(4, 2), 16) / 255,
  ].map((val) => (val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function getContrastRatio(fgHex, bgHex) {
  const l1 = getLuminance(fgHex);
  const l2 = getLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export default function QRPreview({ qrData, baseUrl, onDelete }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const [exportSize, setExportSize] = useState(1024); // 512 | 1024 | 2048

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  const isDynamic = qrData.qr_type === 'dynamic';
  const isAppOpener = qrData.content_type === 'appopener' || qrData.meta_data?.isAppOpener;

  // Direct raw input URL for static, dedicated redirect link for dynamic
  const encodedContent =
    isDynamic && qrData.slug
      ? getDedicatedRedirectUrl(qrData.content_type, qrData.slug, baseUrl)
      : isAppOpener
        ? `${baseUrl}/open?url=${encodeURIComponent(qrData.target_url || '')}&direct=1`
        : qrData.target_url;

  // Contrast check
  const fg = qrData.fg_color || '#000000';
  const bg = qrData.bg_color === '#00000000' ? '#ffffff' : (qrData.bg_color || '#ffffff');
  const contrastRatio = getContrastRatio(fg, bg);
  const isLowContrast = contrastRatio < 2.8;

  useEffect(() => {
    if (!canvasRef.current || !encodedContent) return;

    renderCustomQRCode(canvasRef.current, encodedContent, {
      width: 260,
      fgColor: qrData.fg_color || '#000000',
      bgColor: qrData.bg_color === '#00000000' ? '#00000000' : qrData.bg_color || '#ffffff',
      eccLevel: qrData.ecc_level || 'M',
      shapeStyle: qrData.shape_style || 'square',
      eyeBorderStyle: qrData.eye_border_style || 'square',
      eyeBorderColor: qrData.eye_border_color || qrData.fg_color,
      eyeCenterStyle: qrData.eye_center_style || 'square',
      eyeCenterColor: qrData.eye_center_color || qrData.fg_color,
      frameStyle: qrData.frame_style || 'none',
      frameText: qrData.frame_text || 'SCAN ME',
      frameColor: qrData.frame_color || '#16A34A',
      logoType: qrData.logo_type || 'none',
      customLogoUrl: qrData.custom_logo_url || null,
    });
  }, [encodedContent, qrData]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(encodedContent);
    setCopied(true);
    showToast('Destination link copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPNG = async (size = exportSize) => {
    setDownloading(true);
    try {
      const highResCanvas = document.createElement('canvas');
      await renderCustomQRCode(highResCanvas, encodedContent, {
        width: size,
        fgColor: qrData.fg_color || '#000000',
        bgColor: qrData.bg_color === '#00000000' ? '#00000000' : qrData.bg_color || '#ffffff',
        eccLevel: qrData.ecc_level || 'H',
        shapeStyle: qrData.shape_style || 'square',
        eyeBorderStyle: qrData.eye_border_style || 'square',
        eyeBorderColor: qrData.eye_border_color || qrData.fg_color,
        eyeCenterStyle: qrData.eye_center_style || 'square',
        eyeCenterColor: qrData.eye_center_color || qrData.fg_color,
        frameStyle: qrData.frame_style || 'none',
        frameText: qrData.frame_text || 'SCAN ME',
        frameColor: qrData.frame_color || '#16A34A',
        logoType: qrData.logo_type || 'none',
        customLogoUrl: qrData.custom_logo_url || null,
      });

      const url = highResCanvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      const fileLabel = (qrData.title || qrData.slug || 'qr').toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      a.download = `qrwalla-${fileLabel}-${size}px.png`;
      a.click();
      showToast(`Downloaded PNG (${size}×${size}px)`);
    } catch (err) {
      console.error('PNG download error:', err);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSVG = async () => {
    try {
      const svgString = await QRCode.toString(encodedContent, {
        type: 'svg',
        margin: 2,
        color: {
          dark: qrData.fg_color || '#000000',
          light: qrData.bg_color === '#00000000' ? '#00000000' : qrData.bg_color || '#ffffff',
        },
        errorCorrectionLevel: qrData.ecc_level || 'H',
      });

      const blob = new Blob([svgString], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const fileLabel = (qrData.title || qrData.slug || 'qr').toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      a.download = `qrwalla-${fileLabel}-vector.svg`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded Vector SVG');
    } catch (err) {
      console.error('SVG export error:', err);
    }
  };

  return (
    <div
      className="surface-card"
      style={{
        position: 'relative',
      }}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          left: '12px',
          zIndex: 20,
          padding: '8px 12px',
          borderRadius: '6px',
          backgroundColor: '#161616',
          border: '1px solid var(--accent-border)',
          color: 'var(--text-primary)',
          fontSize: '12px',
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '14px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h2 style={{
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            letterSpacing: '-0.01em',
            margin: 0,
          }}>
            QR Preview
          </h2>
        </div>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: '11px',
          padding: '2px 8px',
          borderRadius: '5px',
          backgroundColor: isDynamic ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
          border: `1px solid ${isDynamic ? 'var(--accent-border)' : 'var(--border-color)'}`,
          color: isDynamic ? 'var(--accent-primary)' : 'var(--text-secondary)',
          fontWeight: 500,
        }}>
          {isDynamic ? <Zap size={11} /> : <Layers size={11} />}
          <span>{isDynamic ? 'Dynamic QR' : 'Static QR'}</span>
        </div>
      </div>

      {/* QR Canvas Display */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px 14px',
        borderRadius: '8px',
        backgroundColor: '#0F0F0F',
        border: '1px solid var(--border-color)',
        marginBottom: '14px',
      }}>
        <div style={{
          padding: '12px',
          borderRadius: '6px',
          backgroundColor: qrData.bg_color === '#00000000' ? '#FFFFFF' : (qrData.bg_color || '#FFFFFF'),
          border: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          maxWidth: '100%',
        }}>
          <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
        </div>

        {/* Contrast Warning if needed */}
        {isLowContrast && (
          <div style={{
            marginTop: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 10px',
            borderRadius: '5px',
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.28)',
            color: 'var(--warning)',
            fontSize: '11px',
          }}>
            <AlertTriangle size={13} style={{ flexShrink: 0 }} />
            <span>Low contrast between colors. Test with a camera before printing.</span>
          </div>
        )}
      </div>

      {/* Live Destination Link Card with Copy Link & Test Button (UI only, never drawn into exported image) */}
      {encodedContent && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '7px 10px',
          borderRadius: '6px',
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-color)',
          marginBottom: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
            <LinkIcon size={13} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
            <span style={{
              fontSize: '11px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {encodedContent}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                borderRadius: '4px',
                border: '1px solid var(--border-color)',
                backgroundColor: copied ? 'rgba(34, 197, 94, 0.15)' : 'var(--bg-card)',
                color: copied ? 'var(--accent-primary)' : 'var(--text-primary)',
                fontSize: '10.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Copy destination link"
            >
              {copied ? <Check size={12} strokeWidth={2.5} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {encodedContent.startsWith('http') && (
              <a
                href={encodedContent}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '24px',
                  height: '24px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  textDecoration: 'none',
                }}
                title="Test destination link"
              >
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Primary Export Actions: Download PNG & Vector SVG Only */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '8px' }}>
        <button
          type="button"
          onClick={() => handleDownloadPNG(1024)}
          disabled={downloading}
          className="btn-primary"
          style={{ width: '100%', minHeight: '38px', padding: '6px 12px', fontSize: '12px' }}
        >
          <Download size={13} />
          <span>{downloading ? 'Preparing...' : `Download PNG`}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadSVG}
          className="btn-secondary"
          style={{ width: '100%', minHeight: '38px', padding: '6px 12px', fontSize: '12px' }}
        >
          <Download size={13} />
          <span>Vector SVG</span>
        </button>
      </div>

      {/* Optional Delete Button - Only for user-owned saved dynamic QR codes */}
      {onDelete && qrData?.id && isDynamic && (
        <button
          type="button"
          onClick={() => {
            const confirmed = window.confirm(`Delete "${qrData.title || 'this QR code'}"?`);
            if (confirmed) {
              onDelete(qrData.id, qrData.slug);
            }
          }}
          className="btn-destructive"
          style={{ width: '100%', marginTop: '10px', minHeight: '34px', fontSize: '12px' }}
        >
          <Trash2 size={13} />
          <span>Delete QR Code</span>
        </button>
      )}
    </div>
  );
}
