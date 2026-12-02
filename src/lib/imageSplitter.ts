import type {
  CarouselSliceResult,
  CropTransform,
  PostAspectRatio,
  PuzzleSliceResult,
} from '../types/instagram';
import { canvasToBlob, getExportDimensions } from './imageUtils';

export interface PuzzleSliceOptions {
  rows: number;
  cols: number;
  tileRatio: PostAspectRatio;
  gapCompensation: boolean;
  transform: CropTransform;
}

export interface CarouselSliceOptions {
  slideCount: number;
  slideRatio: PostAspectRatio;
  transform: CropTransform;
}

/**
 * Computes source draw rectangle (in virtual canvas space) for cover-fit + zoom + pan.
 */
export function computeCoverDrawRect(
  imgWidth: number,
  imgHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  transform: CropTransform
): { dx: number; dy: number; dw: number; dh: number } {
  const imgAspect = imgWidth / imgHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  let baseW: number;
  let baseH: number;

  if (imgAspect > canvasAspect) {
    baseH = canvasHeight;
    baseW = canvasHeight * imgAspect;
  } else {
    baseW = canvasWidth;
    baseH = canvasWidth / imgAspect;
  }

  const dw = baseW * transform.zoom;
  const dh = baseH * transform.zoom;

  const maxPanX = Math.max(0, (dw - canvasWidth) / 2);
  const maxPanY = Math.max(0, (dh - canvasHeight) / 2);

  const clampedX = Math.max(-1, Math.min(1, transform.offsetX));
  const clampedY = Math.max(-1, Math.min(1, transform.offsetY));

  const dx = (canvasWidth - dw) / 2 + clampedX * maxPanX;
  const dy = (canvasHeight - dh) / 2 + clampedY * maxPanY;

  return { dx, dy, dw, dh };
}

export async function slicePuzzleImage(
  img: HTMLImageElement,
  options: PuzzleSliceOptions
): Promise<PuzzleSliceResult[]> {
  const { rows, cols, tileRatio, gapCompensation, transform } = options;
  const { width: tileW, height: tileH } = getExportDimensions(tileRatio);

  // Instagram web grid gap is ~3px on ~310px column (~1% of tile width)
  const gapPx = gapCompensation ? Math.round(tileW * 0.012) : 0;

  const totalW = cols * tileW + (cols - 1) * gapPx;
  const totalH = rows * tileH + (rows - 1) * gapPx;

  const { dx, dy, dw, dh } = computeCoverDrawRect(
    img.naturalWidth,
    img.naturalHeight,
    totalW,
    totalH,
    transform
  );

  const totalTiles = rows * cols;
  const results: PuzzleSliceResult[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tileX = c * (tileW + gapPx);
      const tileY = r * (tileH + gapPx);

      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = tileW;
      tileCanvas.height = tileH;
      const ctx = tileCanvas.getContext('2d')!;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, tileW, tileH);

      // Draw image translated so (tileX, tileY) maps to (0, 0)
      ctx.drawImage(img, dx - tileX, dy - tileY, dw, dh);

      const blob = await canvasToBlob(tileCanvas, 'image/png');
      const visualIndex = r * cols + c;
      const uploadOrder = totalTiles - visualIndex; // Bottom-right = 1, Top-left = totalTiles
      const paddedOrder = String(uploadOrder).padStart(2, '0');

      results.push({
        blob,
        width: tileW,
        height: tileH,
        row: r + 1,
        col: c + 1,
        uploadOrder,
        filename: `${paddedOrder}_upload-${uploadOrder}_baris${r + 1}-kolom${c + 1}.png`,
      });
    }
  }

  return results;
}

export async function sliceCarouselImage(
  img: HTMLImageElement,
  options: CarouselSliceOptions
): Promise<CarouselSliceResult[]> {
  const { slideCount, slideRatio, transform } = options;
  const { width: slideW, height: slideH } = getExportDimensions(slideRatio);

  const totalW = slideCount * slideW;
  const totalH = slideH;

  const { dx, dy, dw, dh } = computeCoverDrawRect(
    img.naturalWidth,
    img.naturalHeight,
    totalW,
    totalH,
    transform
  );

  const results: CarouselSliceResult[] = [];

  for (let i = 0; i < slideCount; i++) {
    const slideX = i * slideW;
    const slideCanvas = document.createElement('canvas');
    slideCanvas.width = slideW;
    slideCanvas.height = slideH;
    const ctx = slideCanvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, slideW, slideH);

    ctx.drawImage(img, dx - slideX, dy, dw, dh);

    const blob = await canvasToBlob(slideCanvas, 'image/png');
    const padded = String(i + 1).padStart(2, '0');
    results.push({
      blob,
      width: slideW,
      height: slideH,
      slideIndex: i + 1,
      filename: `slide-${padded}.png`,
    });
  }

  return results;
}
