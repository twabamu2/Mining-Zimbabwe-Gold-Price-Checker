export interface PreprocessedImage {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
}

/**
 * Normalizes orientation, scales to optimal OCR resolution (1600-2200px),
 * and applies gentle contrast + sharpening for clearer price-table recognition.
 */
export async function preprocessFlyerImage(file: File): Promise<PreprocessedImage> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let drawSource: CanvasImageSource;
    let bitmap: ImageBitmap | null = null;

    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
    } else {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image'));
        el.src = rawDataUrl;
      });
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
    }

    const maxSide = Math.max(sourceWidth, sourceHeight);
    let targetW = sourceWidth;
    let targetH = sourceHeight;

    // Optimal resolution window for Gemini Vision financial OCR
    if (maxSide > 2200) {
      const scale = 2200 / maxSide;
      targetW = Math.round(sourceWidth * scale);
      targetH = Math.round(sourceHeight * scale);
    } else if (maxSide < 1200 && maxSide > 0) {
      const scale = Math.min(2, 1600 / maxSide);
      targetW = Math.round(sourceWidth * scale);
      targetH = Math.round(sourceHeight * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap?.close();
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type || 'image/jpeg',
        width: sourceWidth,
        height: sourceHeight,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(drawSource, 0, 0, targetW, targetH);
    bitmap?.close();

    // Subtle cross-browser contrast stretch to sharpen printed digits
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    const data = imageData.data;
    const contrastFactor = 1.14;
    const intercept = 128 * (1 - contrastFactor);

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, data[i] * contrastFactor + intercept));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] * contrastFactor + intercept));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] * contrastFactor + intercept));
    }
    ctx.putImageData(imageData, 0, 0);

    const enhancedDataUrl = canvas.toDataURL('image/jpeg', 0.94);
    return {
      dataUrl: enhancedDataUrl,
      mimeType: 'image/jpeg',
      width: targetW,
      height: targetH,
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      width: 0,
      height: 0,
    };
  }
}
