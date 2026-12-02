import JSZip from 'jszip';
import type { CarouselSliceResult, PuzzleSliceResult, SlideItem } from '../types/instagram';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportPuzzleZip(
  tiles: PuzzleSliceResult[],
  rows: number,
  cols: number
): Promise<void> {
  const zip = new JSZip();
  const ordered = [...tiles].sort((a, b) => a.uploadOrder - b.uploadOrder);

  for (const tile of ordered) {
    zip.file(tile.filename, tile.blob);
  }

  const readme = [
    `PANDUAN UPLOAD PUZZLE INSTAGRAM (${cols}x${rows})`,
    '==========================================',
    '',
    'Upload gambar satu per satu sesuai nomor urut file di folder ini:',
    `1. Mulai dari ${ordered[0]?.filename} (pojok kanan-bawah grid)`,
    `2. Lanjutkan berurutan sampai ${ordered[ordered.length - 1]?.filename} (pojok kiri-atas grid)`,
    '',
    'Tips:',
    '- Jangan menyisipkan postingan lain di tengah proses upload agar susunan puzzle tidak bergeser.',
    '- Dibuat dengan IG GridLab.',
  ].join('\n');

  zip.file('README-urutan-upload.txt', readme);

  const content = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(content, `instagram-puzzle-${cols}x${rows}.zip`);
}

export async function exportCarouselZip(
  slides: CarouselSliceResult[] | SlideItem[],
  zipName = 'instagram-carousel.zip'
): Promise<void> {
  const zip = new JSZip();

  for (let idx = 0; idx < slides.length; idx++) {
    const slide = slides[idx];
    const padded = String(idx + 1).padStart(2, '0');
    const name = 'slideIndex' in slide ? slide.filename : `slide-${padded}_${slide.filename}`;
    let blob: Blob | null = slide.blob;
    if (!blob && 'remoteUrl' in slide && slide.remoteUrl) {
      const res = await fetch(slide.remoteUrl);
      blob = await res.blob();
    }
    if (blob) {
      zip.file(name, blob);
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(content, zipName);
}
