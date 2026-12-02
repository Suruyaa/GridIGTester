import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Grid3X3,
  ImagePlus,
  Trash2,
  X,
} from 'lucide-react';
import { fileToSlideItem, generateId } from '../lib/imageUtils';
import type { FeedPost, PostAspectRatio, SlideItem } from '../types/instagram';

interface UploadPostModalProps {
  onAddPosts: (posts: FeedPost[]) => void;
  onClose: () => void;
}

interface PendingSlide {
  item: SlideItem;
  previewUrl: string;
}

export function UploadPostModal({ onAddPosts, onClose }: UploadPostModalProps) {
  const [slides, setSlides] = useState<PendingSlide[]>([]);
  const [insertMode, setInsertMode] = useState<'carousel' | 'separate'>('carousel');
  const [aspectRatio, setAspectRatio] = useState<PostAspectRatio>('4:5');
  const [caption, setCaption] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsProcessing(true);
    try {
      const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      const converted = await Promise.all(
        imageFiles.map(async (file) => {
          const item = await fileToSlideItem(file);
          return {
            item,
            previewUrl: URL.createObjectURL(item.thumbBlob ?? file),
          };
        })
      );
      if (slides.length === 0 && converted.length > 0) {
        const { width, height } = converted[0].item;
        const r = width / height;
        const candidates: [PostAspectRatio, number][] = [
          ['3:4', 3 / 4],
          ['4:5', 4 / 5],
          ['1:1', 1],
          ['1.91:1', 1.91],
        ];
        const closest = candidates.reduce((best, cur) =>
          Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best
        );
        setAspectRatio(closest[0]);
      }
      setSlides((prev) => [...prev, ...converted]);
    } finally {
      setIsProcessing(false);
    }
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeSlide = (index: number) => {
    setSlides((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleClose = () => {
    slides.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (slides.length === 0) return;

    const now = Date.now();
    if (insertMode === 'carousel' || slides.length === 1) {
      const post: FeedPost = {
        id: generateId('post'),
        slides: slides.map((s) => s.item),
        aspectRatio,
        caption: caption.trim(),
        likesCount: 0,
        isLiked: false,
        isSaved: false,
        createdAt: now,
      };
      onAddPosts([post]);
    } else {
      // Insert each image as its own post (great for pre-sliced puzzle tiles)
      const total = slides.length;
      const newPosts: FeedPost[] = slides.map((s, idx) => ({
        id: generateId('post'),
        slides: [s.item],
        aspectRatio,
        caption: caption.trim(),
        likesCount: 0,
        isLiked: false,
        isSaved: false,
        createdAt: now - idx * 1000,
        uploadOrder: total - idx,
      }));
      onAddPosts(newPosts);
    }

    slides.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    onClose();
  };

  return (
    <div
      className="ig-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Upload Post atau Carousel"
    >
      <div
        className="ig-pop-in flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--ig-border)] bg-[var(--ig-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--ig-border)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-[var(--ig-text)]">
              Upload Post / Carousel
            </h2>
            <p className="text-xs text-[var(--ig-text-muted)]">
              Upload 1 foto, beberapa slide carousel, atau potongan puzzle yang sudah jadi
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer ${
              isDraggingOver
                ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10'
                : 'border-[var(--ig-border)] hover:border-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]/40'
            }`}
          >
            <ImagePlus className="mb-2 h-8 w-8 text-[var(--ig-text-muted)]" />
            <p className="text-sm font-semibold text-[var(--ig-text)]">
              {isProcessing ? 'Memuat gambar...' : 'Klik atau drag & drop gambar ke sini'}
            </p>
            <p className="mt-1 text-xs text-[var(--ig-text-muted)]">
              Mendukung PNG, JPG, WebP — bisa pilih banyak file sekaligus
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Preview Strip */}
          {slides.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ig-text)]">
                  {slides.length} gambar terpilih
                </span>
                <span className="text-[var(--ig-text-muted)]">
                  Urutkan pakai panah kiri/kanan
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {slides.map((s, idx) => (
                  <div
                    key={s.item.id}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--ig-border)] bg-[var(--ig-subtle)]"
                  >
                    <img
                      src={s.previewUrl}
                      alt={s.item.filename}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>

                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/70 px-1 py-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        className="rounded p-0.5 text-white hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                        title="Geser kiri"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlide(idx)}
                        className="rounded p-0.5 text-red-400 hover:bg-white/20 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === slides.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        className="rounded p-0.5 text-white hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                        title="Geser kanan"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Insert Mode when > 1 image */}
          {slides.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ig-text-muted)]">
                Mode Penambahan ({slides.length} file)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInsertMode('carousel')}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    insertMode === 'carousel'
                      ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10 text-[var(--ig-text)]'
                      : 'border-[var(--ig-border)] text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]/50'
                  }`}
                >
                  <Copy className="h-4 w-4 shrink-0 text-[var(--ig-blue)]" />
                  <div>
                    <div className="text-xs font-bold text-[var(--ig-text)]">
                      1 Post Carousel
                    </div>
                    <div className="text-[11px] text-[var(--ig-text-muted)]">
                      Jadi 1 post multi-slide
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setInsertMode('separate')}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    insertMode === 'separate'
                      ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10 text-[var(--ig-text)]'
                      : 'border-[var(--ig-border)] text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]/50'
                  }`}
                >
                  <Grid3X3 className="h-4 w-4 shrink-0 text-[var(--ig-blue)]" />
                  <div>
                    <div className="text-xs font-bold text-[var(--ig-text)]">
                      {slides.length} Post Terpisah
                    </div>
                    <div className="text-[11px] text-[var(--ig-text-muted)]">
                      Cocok buat potongan puzzle
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Post Aspect Ratio */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--ig-text-muted)]">
              Rasio Tampilan Post (saat diklik)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['1:1', 'Square'],
                  ['4:5', 'Portrait'],
                  ['3:4', 'Tall IG'],
                  ['1.91:1', 'Landscape'],
                ] as [PostAspectRatio, string][]
              ).map(([ratio, label]) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                    aspectRatio === ratio
                      ? 'border-[var(--ig-blue)] bg-[var(--ig-blue)]/10 text-[var(--ig-text)]'
                      : 'border-[var(--ig-border)] text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)]'
                  }`}
                >
                  <div className="text-xs font-bold">{ratio}</div>
                  <div className="text-[10px] opacity-75">{label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Caption */}
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--ig-text-muted)]">
            <span>Caption (Opsional)</span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Tulis caption dan hashtag untuk preview..."
              className="w-full resize-none rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm font-normal text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
            />
          </label>

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={slides.length === 0}
              className="rounded-lg bg-[var(--ig-blue)] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] disabled:opacity-40 cursor-pointer"
            >
              Tambahkan ke Feed
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
