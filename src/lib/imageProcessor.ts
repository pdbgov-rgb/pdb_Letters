import { FilterPreset, ScannedPage } from '../types';

const MAX_DIMENSION = 1800;

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = dataUrl;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Estimates whether a document photo has a dark border around a bright page
 * and returns a safe inset margin percentage (0..12%) for automatic cropping.
 */
async function detectDocumentInsetPercent(dataUrl: string): Promise<number> {
  try {
    const img = await loadImage(dataUrl);
    const w = 160;
    const h = Math.max(80, Math.round((img.height / img.width) * w));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    const lum = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    };

    // Sample outer border vs center luminance
    let centerSum = 0;
    let centerCount = 0;
    for (let y = Math.floor(h * 0.25); y < Math.floor(h * 0.75); y += 2) {
      for (let x = Math.floor(w * 0.25); x < Math.floor(w * 0.75); x += 2) {
        centerSum += lum(x, y);
        centerCount++;
      }
    }
    const centerMean = centerSum / Math.max(1, centerCount);

    let borderSum = 0;
    let borderCount = 0;
    for (let x = 0; x < w; x += 2) {
      borderSum += lum(x, 2) + lum(x, h - 3);
      borderCount += 2;
    }
    for (let y = 0; y < h; y += 2) {
      borderSum += lum(2, y) + lum(w - 3, y);
      borderCount += 2;
    }
    const borderMean = borderSum / Math.max(1, borderCount);

    // Only suggest an automatic trim when the desk/table is clearly darker than the paper
    if (centerMean - borderMean < 36) {
      return 0;
    }

    const threshold = borderMean + (centerMean - borderMean) * 0.45;
    let top = 0;
    while (top < Math.floor(h * 0.14)) {
      let bright = 0;
      for (let x = Math.floor(w * 0.2); x < Math.floor(w * 0.8); x += 4) {
        if (lum(x, top) >= threshold) bright++;
      }
      if (bright > Math.floor((w * 0.6) / 4) * 0.55) break;
      top++;
    }
    return Math.min(10, Math.max(0, Math.round((top / h) * 100)));
  } catch {
    return 0;
  }
}

export async function processImagePage(
  originalDataUrl: string,
  rotation: number,
  filter: FilterPreset,
  cropMarginPercent: number
): Promise<string> {
  const img = await loadImage(originalDataUrl);

  const marginFrac = Math.max(0, Math.min(0.18, cropMarginPercent / 100));
  const sx = Math.round(img.width * marginFrac);
  const sy = Math.round(img.height * marginFrac);
  const sw = Math.max(1, img.width - sx * 2);
  const sh = Math.max(1, img.height - sy * 2);

  const normRot = ((rotation % 360) + 360) % 360;
  const isRotated = normRot === 90 || normRot === 270;

  let drawW = isRotated ? sh : sw;
  let drawH = isRotated ? sw : sh;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(drawW, drawH));
  drawW = Math.round(drawW * scale);
  drawH = Math.round(drawH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = drawW;
  canvas.height = drawH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return originalDataUrl;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, drawW, drawH);

  ctx.save();
  ctx.translate(drawW / 2, drawH / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  const rw = isRotated ? drawH : drawW;
  const rh = isRotated ? drawW : drawH;
  ctx.drawImage(img, sx, sy, sw, sh, -rw / 2, -rh / 2, rw, rh);
  ctx.restore();

  if (filter !== 'original') {
    const imageData = ctx.getImageData(0, 0, drawW, drawH);
    const d = imageData.data;

    if (filter === 'enhanced-color') {
      // Gentle contrast & brightness boost that keeps colored rubber stamps (blue/red/purple) crisp!
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, Math.max(0, (d[i] - 128) * 1.18 + 138));
        d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 128) * 1.18 + 138));
        d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 128) * 1.18 + 138));
      }
    } else if (filter === 'enhanced-bw') {
      // High-contrast grayscale document scan look
      for (let i = 0; i < d.length; i += 4) {
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const boosted = Math.min(255, Math.max(0, (gray - 135) * 1.65 + 148));
        d[i] = boosted;
        d[i + 1] = boosted;
        d[i + 2] = boosted;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

export async function createScannedPageFromFile(file: File): Promise<ScannedPage> {
  const dataUrl = await readFileAsDataUrl(file);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    return {
      id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      mimeType: 'application/pdf',
      isPdf: true,
      originalDataUrl: dataUrl,
      processedDataUrl: dataUrl,
      rotation: 0,
      filter: 'original',
      cropMarginPercent: 0,
      sizeBytes: file.size,
    };
  }

  const autoInset = await detectDocumentInsetPercent(dataUrl);
  const processed = await processImagePage(dataUrl, 0, 'enhanced-color', autoInset);

  return {
    id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || `Scan ${new Date().toLocaleTimeString()}`,
    mimeType: 'image/jpeg',
    isPdf: false,
    originalDataUrl: dataUrl,
    processedDataUrl: processed,
    rotation: 0,
    filter: 'enhanced-color',
    cropMarginPercent: autoInset,
    sizeBytes: file.size,
  };
}

export async function createScannedPageFromDataUrl(
  dataUrl: string,
  name: string,
  defaultFilter: FilterPreset = 'enhanced-color'
): Promise<ScannedPage> {
  const autoInset = await detectDocumentInsetPercent(dataUrl);
  const processed = await processImagePage(dataUrl, 0, defaultFilter, autoInset);
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  return {
    id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    mimeType: 'image/jpeg',
    isPdf: false,
    originalDataUrl: dataUrl,
    processedDataUrl: processed,
    rotation: 0,
    filter: defaultFilter,
    cropMarginPercent: autoInset,
    sizeBytes: approxBytes,
  };
}
