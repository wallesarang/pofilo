import QRCode from 'qrcode';

/**
 * Fallback polyfill for CanvasRenderingContext2D.roundRect
 */
function drawRoundRect(ctx, x, y, width, height, radius) {
  if (ctx.roundRect) {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }
  let r = radius;
  if (typeof r === 'number') {
    r = [r, r, r, r];
  } else if (!Array.isArray(r)) {
    r = [4, 4, 4, 4];
  }
  const [tl, tr, br, bl] = r;
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + width - tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + tr);
  ctx.lineTo(x + width, y + height - br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - br, y + height);
  ctx.lineTo(x + bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
}

/**
 * Render a customized, high-definition QR code onto an HTML5 Canvas.
 * Supports:
 * - Module shapes: 'square', 'dots', 'rounded', 'classy', 'diamond'
 * - Eye Border styles: 'square', 'rounded', 'circle'
 * - Eye Center styles: 'square', 'rounded', 'circle'
 * - Custom Eye Border & Center colors
 * - Frame styles: 'none', 'bottom-banner', 'top-banner', 'polaroid', 'border-badge'
 * - Center logos (built-in SVG/preset icons or custom uploaded image)
 */
export async function renderCustomQRCode(canvas, text, options = {}) {
  if (!canvas || !text) return;

  const {
    width = 300,
    fgColor = '#000000',
    bgColor = '#ffffff',
    shapeStyle = 'square',
    eyeBorderStyle = 'square',
    eyeBorderColor = null,
    eyeCenterStyle = 'square',
    eyeCenterColor = null,
    frameStyle = 'none',
    frameText = 'SCAN ME',
    frameColor = '#2563eb',
    logoType = 'none',
    customLogoUrl = null,
    eccLevel = 'H',
  } = options;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Determine error correction level (use 'H' when logos or heavy frames are active)
  const effectiveEcc = (logoType && logoType !== 'none') || frameStyle !== 'none' ? 'H' : (eccLevel || 'M');

  let qr;
  try {
    qr = QRCode.create(text, { errorCorrectionLevel: effectiveEcc });
  } catch (err) {
    console.error('QR creation error in renderCustomQRCode:', err);
    return;
  }

  const moduleCount = qr.modules.size;

  // Frame dimension calculations
  let topPadding = 0;
  let bottomPadding = 0;
  let sidePadding = 0;

  if (frameStyle === 'bottom-banner') {
    topPadding = 16;
    bottomPadding = 56;
    sidePadding = 16;
  } else if (frameStyle === 'top-banner') {
    topPadding = 56;
    bottomPadding = 16;
    sidePadding = 16;
  } else if (frameStyle === 'polaroid') {
    topPadding = 18;
    bottomPadding = 64;
    sidePadding = 18;
  } else if (frameStyle === 'border-badge') {
    topPadding = 20;
    bottomPadding = 50;
    sidePadding = 20;
  } else {
    // None
    topPadding = 14;
    bottomPadding = 14;
    sidePadding = 14;
  }

  // Scale calculations for high DPI
  const scaleFactor = width / 300;
  const scaledTop = Math.round(topPadding * scaleFactor);
  const scaledBottom = Math.round(bottomPadding * scaleFactor);
  const scaledSide = Math.round(sidePadding * scaleFactor);

  const qrInnerWidth = width - (scaledSide * 2);
  const totalHeight = qrInnerWidth + scaledTop + scaledBottom;

  canvas.width = width;
  canvas.height = totalHeight;

  // 1. Draw Master Background
  const isTransparentBg = bgColor === '#00000000' || bgColor === 'transparent';
  ctx.clearRect(0, 0, width, totalHeight);

  if (!isTransparentBg) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, totalHeight);
  }

  // 2. Draw Frame Containers if configured
  if (frameStyle === 'border-badge') {
    ctx.save();
    ctx.strokeStyle = frameColor || '#2563eb';
    ctx.lineWidth = Math.max(3, Math.round(3 * scaleFactor));
    ctx.beginPath();
    drawRoundRect(ctx, scaledSide * 0.4, scaledSide * 0.4, width - (scaledSide * 0.8), totalHeight - (scaledSide * 0.8), 16 * scaleFactor);
    ctx.stroke();
    ctx.restore();
  } else if (frameStyle === 'polaroid') {
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(2, Math.round(2 * scaleFactor));
    ctx.beginPath();
    drawRoundRect(ctx, 4, 4, width - 8, totalHeight - 8, 12 * scaleFactor);
    ctx.stroke();
    ctx.restore();
  }

  // 3. QR Matrix Coordinate setup
  const qrX = scaledSide;
  const qrY = scaledTop;
  const cellSize = qrInnerWidth / moduleCount;

  // Helper: check if (r, c) falls inside any of the 3 finder pattern eyes (7x7 modules)
  function isInFinder(r, c) {
    if (r < 7 && c < 7) return true; // Top-Left
    if (r < 7 && c >= moduleCount - 7) return true; // Top-Right
    if (r >= moduleCount - 7 && c < 7) return true; // Bottom-Left
    return false;
  }

  // Helper: check if (r, c) falls in the center logo zone (~20% of area)
  const hasLogo = logoType && logoType !== 'none';
  const logoRadiusModules = Math.floor(moduleCount * 0.16);
  const centerModule = Math.floor(moduleCount / 2);

  function isInLogoZone(r, c) {
    if (!hasLogo) return false;
    return (
      r >= centerModule - logoRadiusModules &&
      r <= centerModule + logoRadiusModules &&
      c >= centerModule - logoRadiusModules &&
      c <= centerModule + logoRadiusModules
    );
  }

  // 4. Render Body Data Modules
  ctx.fillStyle = fgColor;

  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (isInFinder(r, c) || isInLogoZone(r, c)) continue;

      if (qr.modules.get(r, c)) {
        const x = qrX + c * cellSize;
        const y = qrY + r * cellSize;

        if (shapeStyle === 'dots') {
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, (cellSize / 2) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (shapeStyle === 'rounded') {
          ctx.beginPath();
          drawRoundRect(ctx, x + cellSize * 0.05, y + cellSize * 0.05, cellSize * 0.9, cellSize * 0.9, cellSize * 0.35);
          ctx.fill();
        } else if (shapeStyle === 'classy') {
          ctx.beginPath();
          // Petal/leaf rounded corners on opposing sides
          drawRoundRect(ctx, x + cellSize * 0.05, y + cellSize * 0.05, cellSize * 0.9, cellSize * 0.9, [
            cellSize * 0.45,
            0,
            cellSize * 0.45,
            0,
          ]);
          ctx.fill();
        } else if (shapeStyle === 'diamond') {
          ctx.beginPath();
          const cx = x + cellSize / 2;
          const cy = y + cellSize / 2;
          const rad = (cellSize / 2) * 0.92;
          ctx.moveTo(cx, cy - rad);
          ctx.lineTo(cx + rad, cy);
          ctx.lineTo(cx, cy + rad);
          ctx.lineTo(cx - rad, cy);
          ctx.closePath();
          ctx.fill();
        } else {
          // Default square
          ctx.fillRect(x, y, cellSize + 0.15, cellSize + 0.15);
        }
      }
    }
  }

  // 5. Render 3 Finder Eyes (Corner Patterns)
  const eyeBorderFinalColor = eyeBorderColor || fgColor;
  const eyeCenterFinalColor = eyeCenterColor || fgColor;

  const eyePositions = [
    { r: 0, c: 0 }, // Top-Left
    { r: 0, c: moduleCount - 7 }, // Top-Right
    { r: moduleCount - 7, c: 0 }, // Bottom-Left
  ];

  eyePositions.forEach(({ r, c }) => {
    const eyeX = qrX + c * cellSize;
    const eyeY = qrY + r * cellSize;
    const eyeSize = 7 * cellSize;

    // Clear eye background
    if (!isTransparentBg) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(eyeX, eyeY, eyeSize, eyeSize);
    }

    // A. Outer Eye Frame (7x7 modules, 1 module stroke width)
    ctx.strokeStyle = eyeBorderFinalColor;
    ctx.lineWidth = cellSize;

    if (eyeBorderStyle === 'circle') {
      ctx.beginPath();
      ctx.arc(eyeX + eyeSize / 2, eyeY + eyeSize / 2, (eyeSize - cellSize) / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (eyeBorderStyle === 'rounded') {
      ctx.beginPath();
      drawRoundRect(
        ctx,
        eyeX + cellSize / 2,
        eyeY + cellSize / 2,
        eyeSize - cellSize,
        eyeSize - cellSize,
        1.8 * cellSize
      );
      ctx.stroke();
    } else {
      // Square
      ctx.strokeRect(eyeX + cellSize / 2, eyeY + cellSize / 2, eyeSize - cellSize, eyeSize - cellSize);
    }

    // B. Inner Eye Center Dot (3x3 modules centered)
    const centerOffset = 2 * cellSize;
    const centerSize = 3 * cellSize;
    const cx = eyeX + centerOffset;
    const cy = eyeY + centerOffset;

    ctx.fillStyle = eyeCenterFinalColor;

    if (eyeCenterStyle === 'circle') {
      ctx.beginPath();
      ctx.arc(cx + centerSize / 2, cy + centerSize / 2, centerSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (eyeCenterStyle === 'rounded') {
      ctx.beginPath();
      drawRoundRect(ctx, cx, cy, centerSize, centerSize, 0.7 * cellSize);
      ctx.fill();
    } else {
      // Square
      ctx.fillRect(cx, cy, centerSize, centerSize);
    }
  });

  // 6. Draw Center Logo (if enabled)
  if (hasLogo) {
    const logoAreaSize = (logoRadiusModules * 2 + 1) * cellSize;
    const logoX = qrX + (centerModule - logoRadiusModules) * cellSize;
    const logoY = qrY + (centerModule - logoRadiusModules) * cellSize;

    // Logo background pill / circle
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.arc(logoX + logoAreaSize / 2, logoY + logoAreaSize / 2, (logoAreaSize / 2) * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp border around logo
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scaleFactor));
    ctx.stroke();

    // Render Preset or Custom Logo Image
    if (customLogoUrl && (logoType === 'custom' || logoType !== 'none')) {
      try {
        const img = new Image();
        if (typeof customLogoUrl === 'string' && customLogoUrl.startsWith('http')) {
          img.crossOrigin = 'anonymous';
        }
        await new Promise((resolve) => {
          img.onload = () => {
            const innerSize = logoAreaSize * 0.76;
            const innerX = logoX + (logoAreaSize - innerSize) / 2;
            const innerY = logoY + (logoAreaSize - innerSize) / 2;
            ctx.drawImage(img, innerX, innerY, innerSize, innerSize);
            resolve();
          };
          img.onerror = (err) => {
            console.warn('Center logo failed to load:', err);
            resolve();
          };
          img.src = customLogoUrl;
        });
      } catch (e) {
        console.warn('Logo image drawing error:', e);
      }
    } else {
      // Draw Crisp Vector Presets
      ctx.fillStyle = fgColor;
      const centerLogoX = logoX + logoAreaSize / 2;
      const centerLogoY = logoY + logoAreaSize / 2;
      const iconRadius = logoAreaSize * 0.32;

      ctx.beginPath();
      if (logoType === 'wifi') {
        // Wi-Fi wave icon
        ctx.arc(centerLogoX, centerLogoY + iconRadius * 0.4, iconRadius * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(centerLogoX, centerLogoY + iconRadius * 0.4, iconRadius * 0.65, Math.PI * 1.25, Math.PI * 1.75);
        ctx.strokeStyle = fgColor;
        ctx.lineWidth = Math.max(2, 2.5 * scaleFactor);
        ctx.stroke();
      } else if (logoType === 'whatsapp') {
        // WhatsApp bubble
        ctx.fillStyle = '#25D366';
        ctx.arc(centerLogoX, centerLogoY, iconRadius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(14 * scaleFactor)}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('WA', centerLogoX, centerLogoY);
      } else if (logoType === 'website') {
        // Globe icon
        ctx.strokeStyle = fgColor;
        ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
        ctx.arc(centerLogoX, centerLogoY, iconRadius * 0.75, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerLogoX, centerLogoY, iconRadius * 0.35, iconRadius * 0.75, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Star or Star Badge
        ctx.fillStyle = '#f59e0b';
        ctx.font = `bold ${Math.round(16 * scaleFactor)}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', centerLogoX, centerLogoY);
      }
    }
    ctx.restore();
  }

  // 7. Render Frame Banners / Labels
  const bannerText = (frameText || 'SCAN ME').toUpperCase();

  if (frameStyle === 'bottom-banner' || frameStyle === 'border-badge') {
    ctx.save();
    const bannerHeight = Math.round(36 * scaleFactor);
    const bannerWidth = Math.round((width - scaledSide * 1.5) * 0.88);
    const bannerX = (width - bannerWidth) / 2;
    const bannerY = totalHeight - scaledBottom + (scaledBottom - bannerHeight) / 2;

    // Banner Pill
    ctx.fillStyle = frameColor || '#2563eb';
    ctx.beginPath();
    drawRoundRect(ctx, bannerX, bannerY, bannerWidth, bannerHeight, bannerHeight / 2);
    ctx.fill();

    // Banner Text
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(13 * scaleFactor)}px 'Inter', -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0.05em';
    ctx.fillText(bannerText, width / 2, bannerY + bannerHeight / 2 + 0.5);
    ctx.restore();
  } else if (frameStyle === 'top-banner') {
    ctx.save();
    const bannerHeight = Math.round(36 * scaleFactor);
    const bannerWidth = Math.round((width - scaledSide * 1.5) * 0.88);
    const bannerX = (width - bannerWidth) / 2;
    const bannerY = (scaledTop - bannerHeight) / 2;

    ctx.fillStyle = frameColor || '#2563eb';
    ctx.beginPath();
    drawRoundRect(ctx, bannerX, bannerY, bannerWidth, bannerHeight, bannerHeight / 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(13 * scaleFactor)}px 'Inter', -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0.05em';
    ctx.fillText(bannerText, width / 2, bannerY + bannerHeight / 2 + 0.5);
    ctx.restore();
  } else if (frameStyle === 'polaroid') {
    ctx.save();
    ctx.fillStyle = fgColor || '#0f172a';
    ctx.font = `600 ${Math.round(14 * scaleFactor)}px 'Inter', -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0.03em';
    const textY = totalHeight - scaledBottom / 2;
    ctx.fillText(bannerText, width / 2, textY);
    ctx.restore();
  }
}
