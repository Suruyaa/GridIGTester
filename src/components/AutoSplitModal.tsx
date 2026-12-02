import { useEffect, useRef, useState } from 'react';
import {
  Download,
  GalleryHorizontal,
  Grid3X3,
  ImagePlus,
  Loader2,
  Move,
  RotateCcw,
  Send,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  computeCoverDrawRect,
  sliceCarouselImage,
  slicePuzzleImage,
} from '../lib/imageSplitter';
import { generateId, getExportDimensions, loadImageFromBlob } from '../lib/imageUtils';
import { exportCarouselZip, exportPuzzleZip } from '../lib/zipExporter';
import type { CropTransform, FeedPost, PostAspectRatio } from '../types/instagram';

interface AutoSplitModalProps {
  onAddPosts: (posts: FeedPost[]) => void;
  onClose: () => void;
}

type SplitMode = 'puzzle' | 'carousel';

const PUZZLE_PRESETS = [
  { label: '3×1', rows: 1 },
  { label: '3×2', rows: 2 },
  { label: '3×3', rows: 3 },
  { label: '3×4', rows: 4 },
  { label: '3×5', rows: 5 },
  { label: '3×6', rows: 6 },
];

export function AutoSplitModal({ onAddPosts, onClose }: AutoSplitModalProps) {
  const [mode, setMode] = useState<SplitMode>('puzzle');
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('');

  // Puzzle config
  const [rows, setRows] = useState(3);
  const [gapCompensation, setGapCompensation] = useState(false);

  // Carousel config
  const [slideCount, setSlideCount] = useState(4);

  // Shared config
  const [tileRatio, setTileRatio] = useState<PostAspectRatio>('4:5');
  const [transform, setTransform] = useState<CropTransform>({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [isBusy, setIsBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({ active: false, startX: 0, startY: 0, origOffsetX: 0, origOffsetY: 0 });

  const handleSelectFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const img = await loadImageFromBlob(file);
    setSourceImg(img);
    setSourceName(file.name);
    setTransform({ zoom: 1, offsetX: 0, offsetY: 0 });
  };

  // Render interactive preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;

    const { width: unitW, height: unitH } = getExportDimensions(tileRatio);
    const cols = mode === 'puzzle' ? 3 : slideCount;
    const activeRows = mode === 'puzzle' ? rows : 1;
    const gapUnit = mode === 'puzzle' && gapCompensation ? Math.round(unitW * 0.012) : 0;

    const totalVirtualW = cols * unitW + (cols - 1) * gapUnit;
    const totalVirtualH = activeRows * unitH + (activeRows - 1) * gapUnit;

    // Fit preview canvas cleanly within 760x520
    const maxW = 760;
    const maxH = 500;
    const scale = Math.min(maxW / totalVirtualW, maxH / totalVirtualH);
    const cw = Math.max(120, Math.round(totalVirtualW * scale));
    const ch = Math.max(120, Math.round(totalVirtualH * scale));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;

    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Draw image
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, cw, ch);

    const { dx, dy, dw, dh } = computeCoverDrawRect(
      sourceImg.naturalWidth,
      sourceImg.naturalHeight,
      cw,
      ch,
      transform
    );
    ctx.drawImage(sourceImg, dx, dy, dw, dh);

    // Draw grid gap mask (if gap compensation enabled)
    const tileW = unitW * scale;
    const tileH = unitH * scale;
    const gapPx = gapUnit * scale;

    if (gapPx > 0.5) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      for (let c = 1; c < cols; c++) {
        const gx = c * tileW + (c - 1) * gapPx;
        ctx.fillRect(gx, 0, gapPx, ch);
      }
      for (let r = 1; r < activeRows; r++) {
        const gy = r * tileH + (r - 1) * gapPx;
        ctx.fillRect(0, gy, cw, gapPx);
      }
    }

    // Draw crisp dashed cut lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);

    for (let c = 1; c < cols; c++) {
      const x = c * (tileW + gapPx) - gapPx / 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ch);
      ctx.stroke();
    }
    for (let r = 1; r < activeRows; r++) {
      const y = r * (tileH + gapPx) - gapPx / 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cw, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw upload-order or slide badges
    const total = cols * activeRows;
    for (let r = 0; r < activeRows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * (tileW + gapPx);
        const y = r * (tileH + gapPx);
        const visualIdx = r * cols + c;
        const label =
          mode === 'puzzle' ? `#${total - visualIdx}` : `${visualIdx + 1}`;

        const badgeW = mode === 'puzzle' ? 32 : 26;
        const badgeH = 20;
        ctx.fillStyle = 'rgba(0, 149, 246, 0.9)';
        ctx.beginPath();
        ctx.roundRect(x + 6, y + 6, badgeW, badgeH, 5);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 6 + badgeW / 2, y + 6 + badgeH / 2 + 0.5);
      }
    }
  }, [sourceImg, mode, rows, slideCount, tileRatio, gapCompensation, transform]);

  // Pointer drag-to-pan on preview canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: transform.offsetX,
      origOffsetY: transform.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const sensitivity = 0.006;
    setTransform((prev) => ({
      ...prev,
      offsetX: Math.max(-1, Math.min(1, dragStateRef.current.origOffsetX + dx * sensitivity)),
      offsetY: Math.max(-1, Math.min(1, dragStateRef.current.origOffsetY + dy * sensitivity)),
    }));
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleInsertToFeed = async () => {
    if (!sourceImg) return;
    setIsBusy(true);
    try {
      const now = Date.now();
      if (mode === 'puzzle') {
        const tiles = await slicePuzzleImage(sourceImg, {
          rows,
          cols: 3,
          tileRatio,
          gapCompensation,
          transform,
        });
        const groupId = generateId('puzzle');
        const newPosts: FeedPost[] = tiles.map((tile, idx) => ({
          id: generateId('post'),
          slides: [
            {
              id: generateId('slide'),
              blob: tile.blob,
              width: tile.width,
              height: tile.height,
              filename: tile.filename,
            },
          ],
          aspectRatio: tileRatio,
          caption: `Puzzle 3×${rows} — Baris ${tile.row}, Kolom ${tile.col} (Upload urutan #${tile.uploadOrder})`,
          likesCount: 0,
          isLiked: false,
          isSaved: false,
          createdAt: now - idx * 1000,
          puzzleGroupId: groupId,
          uploadOrder: tile.uploadOrder,
        }));
        onAddPosts(newPosts);
      } else {
        const slides = await sliceCarouselImage(sourceImg, {
          slideCount,
          slideRatio: tileRatio,
          transform,
        });
        const post: FeedPost = {
          id: generateId('post'),
          slides: slides.map((s) => ({
            id: generateId('slide'),
            blob: s.blob,
            width: s.width,
            height: s.height,
            filename: s.filename,
          })),
          aspectRatio: tileRatio,
          caption: `Seamless Carousel ${slideCount} slide (${tileRatio})`,
          likesCount: 0,
          isLiked: false,
          isSaved: false,
          createdAt: now,
        };
        onAddPosts([post]);
      }
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!sourceImg) return;
    setIsBusy(true);
    try {
      if (mode === 'puzzle') {
        const tiles = await slicePuzzleImage(sourceImg, {
          rows,
          cols: 3,
          tileRatio,
          gapCompensation,
          transform,
        });
        await exportPuzzleZip(tiles, rows, 3);
      } else {
        const slides = await sliceCarouselImage(sourceImg, {
          slideCount,
          slideRatio: tileRatio,
          transform,
        });
        await exportCarouselZip(slides, `instagram-carousel-${slideCount}-slides.zip`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Auto-Split Puzzle dan Seamless Carousel"
    >
      <div
        className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--ig-border)] bg-[var(--ig-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ig-border)] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-[var(--ig-text)]">
              Auto-Split &amp; Export
            </h2>
            <div className="flex rounded-lg bg-[var(--ig-subtle)] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('puzzle')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                  mode === 'puzzle'
                    ? 'bg-[var(--ig-surface)] text-[var(--ig-text)] shadow-xs'
                    : 'text-[var(--ig-text-muted)] hover:text-[var(--ig-text)]'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                Puzzle Grid (3×N)
              </button>
              <button
                type="button"
                onClick={() => setMode('carousel')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                  mode === 'carousel'
                    ? 'bg-[var(--ig-surface)] text-[var(--ig-text)] shadow-xs'
                    : 'text-[var(--ig-text-muted)] hover:text-[var(--ig-text)]'
                }`}
              >
                <GalleryHorizontal className="h-3.5 w-3.5" />
                Seamless Carousel
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row">
          {/* Left: Interactive Canvas Preview */}
          <div className="flex flex-1 flex-col items-center justify-center bg-neutral-950 p-4 min-h-[300px]">
            {sourceImg ? (
              <div className="flex flex-col items-center gap-3">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="max-w-full rounded-lg border border-white/15 shadow-2xl cursor-grab active:cursor-grabbing touch-none"
                />
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-neutral-400">
                  <span className="inline-flex items-center gap-1">
                    <Move className="h-3.5 w-3.5" />
                    Drag gambar untuk geser crop
                  </span>
                  <span>•</span>
                  <span className="truncate max-w-[200px]">{sourceName}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-[#0095f6] hover:underline cursor-pointer"
                  >
                    Ganti gambar
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleSelectFile(e.dataTransfer.files[0]);
                }}
                className="flex w-full max-w-md flex-col items-center justify-center rounded-2xl border-2 border-dashed border-neutral-700 px-8 py-14 text-center transition-colors hover:border-[#0095f6] cursor-pointer"
              >
                <ImagePlus className="mb-3 h-10 w-10 text-neutral-400" />
                <p className="text-sm font-semibold text-white">
                  {mode === 'puzzle'
                    ? 'Pilih 1 gambar besar untuk dipotong jadi Puzzle'
                    : 'Pilih 1 gambar panorama untuk Seamless Carousel'}
                </p>
                <p className="mt-1.5 text-xs text-neutral-400">
                  Drag &amp; drop atau klik di sini (PNG, JPG, WebP)
                </p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleSelectFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {/* Right: Controls Sidebar */}
          <div className="flex w-full shrink-0 flex-col justify-between border-t border-[var(--ig-border)] bg-[var(--ig-surface)] p-5 lg:w-[320px] lg:border-t-0 lg:border-l">
            <div className="space-y-5">
              {mode === 'puzzle' ? (
                <>
                  {/* Puzzle Presets */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                      Ukuran Grid Puzzle (3 Kolom)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {PUZZLE_PRESETS.map((p) => (
                        <button
                          key={p.rows}
                          type="button"
                          onClick={() => setRows(p.rows)}
                          className={`rounded-lg border py-2 text-xs font-bold transition-colors cursor-pointer ${
                            rows === p.rows
                              ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10 text-[var(--ig-text)]'
                              : 'border-[var(--ig-border)] text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    {/* Custom rows slider */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-[var(--ig-text-muted)]">Custom Baris:</span>
                      <span className="font-bold text-[var(--ig-text)]">
                        3 × {rows} ({rows * 3} post)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={rows}
                      onChange={(e) => setRows(Number(e.target.value))}
                      className="w-full accent-[var(--ig-blue)]"
                    />
                  </div>

                  {/* Gap Compensation */}
                  <label className="flex items-start gap-2.5 rounded-xl border border-[var(--ig-border)] p-3 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gapCompensation}
                      onChange={(e) => setGapCompensation(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--ig-blue)]"
                    />
                    <div>
                      <div className="font-semibold text-[var(--ig-text)]">
                        Kompensasi Jarak Grid IG
                      </div>
                      <div className="mt-0.5 text-[var(--ig-text-muted)]">
                        Menyesuaikan celah antar kotak grid agar garis diagonal tetap sejajar.
                      </div>
                    </div>
                  </label>
                </>
              ) : (
                /* Carousel Slide Count */
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                      Jumlah Slide Carousel
                    </span>
                    <span className="font-bold text-[var(--ig-text)]">
                      {slideCount} slide
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    value={slideCount}
                    onChange={(e) => setSlideCount(Number(e.target.value))}
                    className="w-full accent-[var(--ig-blue)]"
                  />
                  <div className="flex justify-between text-[10px] text-[var(--ig-text-muted)]">
                    <span>2 slide</span>
                    <span>6 slide</span>
                    <span>10 slide</span>
                  </div>
                </div>
              )}

              {/* Tile / Slide Ratio */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                  Rasio Tiap {mode === 'puzzle' ? 'Potongan' : 'Slide'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['1:1', '1080×1080'],
                      ['4:5', '1080×1350'],
                      ['3:4', '1080×1440'],
                    ] as [PostAspectRatio, string][]
                  ).map(([ratio, dim]) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setTileRatio(ratio)}
                      className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                        tileRatio === ratio
                          ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10 text-[var(--ig-text)]'
                          : 'border-[var(--ig-border)] text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]'
                      }`}
                    >
                      <div className="text-xs font-bold">{ratio}</div>
                      <div className="text-[10px] opacity-75">{dim}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Zoom Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                    <ZoomIn className="h-3.5 w-3.5" />
                    Zoom
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--ig-text)]">
                      {Math.round(transform.zoom * 100)}%
                    </span>
                    {(transform.zoom !== 1 ||
                      transform.offsetX !== 0 ||
                      transform.offsetY !== 0) && (
                      <button
                        type="button"
                        onClick={() =>
                          setTransform({ zoom: 1, offsetX: 0, offsetY: 0 })
                        }
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--ig-blue)] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={transform.zoom}
                  onChange={(e) =>
                    setTransform((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                  }
                  disabled={!sourceImg}
                  className="w-full accent-[var(--ig-blue)] disabled:opacity-40"
                />
              </div>

              {mode === 'puzzle' && (
                <p className="rounded-lg bg-[var(--ig-subtle)]/70 p-2.5 text-[11px] leading-relaxed text-[var(--ig-text-muted)]">
                  Nomor <strong className="text-[var(--ig-text)]">#1</strong> di pojok
                  kanan-bawah adalah file yang harus di-upload pertama ke Instagram.
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-2 border-t border-[var(--ig-border)] pt-4">
              <button
                type="button"
                disabled={!sourceImg || isBusy}
                onClick={handleInsertToFeed}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ig-blue)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] disabled:opacity-40 cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Masukkan ke Feed Preview</span>
              </button>

              <button
                type="button"
                disabled={!sourceImg || isBusy}
                onClick={handleDownloadZip}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ig-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Download ZIP ({mode === 'puzzle' ? `${rows * 3} tile` : `${slideCount} slide`})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
