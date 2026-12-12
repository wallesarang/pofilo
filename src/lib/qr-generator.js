import QRCode from "qrcode";

/**
 * Generates an ISO/IEC 18004 compliant QR matrix using standard QRCode engine.
 * @param {string} text - Content or URL to encode
 * @param {string} errorCorrectionLevel - 'L' | 'M' | 'Q' | 'H'
 */
export function generateQRMatrix(text, errorCorrectionLevel = "H") {
  try {
    const validLevel = ["L", "M", "Q", "H"].includes(errorCorrectionLevel) ? errorCorrectionLevel : "H";
    const qr = QRCode.create(text || "https://5araang.in", {
      errorCorrectionLevel: validLevel,
    });

    const size = qr.modules.size;
    const modules = [];

    for (let r = 0; r < size; r++) {
      const row = [];
      for (let c = 0; c < size; c++) {
        row.push(qr.modules.get(r, c) === 1);
      }
      modules.push(row);
    }

    return {
      size,
      modules,
      isFinder: (r, c) => {
        // Top-left finder (7x7 plus 1 separator)
        if (r < 8 && c < 8) return true;
        // Top-right finder (7x7 plus 1 separator)
        if (r < 8 && c >= size - 8) return true;
        // Bottom-left finder (7x7 plus 1 separator)
        if (r >= size - 8 && c < 8) return true;
        return false;
      },
      isFinderCore: (r, c) => {
        if (r < 7 && c < 7) return true;
        if (r < 7 && c >= size - 7) return true;
        if (r >= size - 7 && c < 7) return true;
        return false;
      }
    };
  } catch (e) {
    console.error("QR Code Generation Error:", e);
    const size = 21;
    const modules = Array(size).fill(null).map(() => Array(size).fill(false));
    return {
      size,
      modules,
      isFinder: () => false,
      isFinderCore: () => false,
    };
  }
}
