import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat2,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { fileToSlideItem, generateId } from '../lib/imageUtils';
import {
  addSharedComment,
  deleteSharedComment,
  getOwnerToken,
} from '../lib/shareApi';
import { exportCarouselZip, triggerBlobDownload } from '../lib/zipExporter';
import type {
  FeedPost,
  PostAspectRatio,
  PostComment,
  ProfileData,
  SlideItem,
} from '../types/instagram';

interface PostDetailModalProps {
  post: FeedPost;
  profile: ProfileData;
  avatarUrl: string | null;
  hasPrevPost: boolean;
  hasNextPost: boolean;
  readOnly?: boolean;
  shareId?: string | null;
  canDeleteComments?: boolean;
  getBlobUrl: (blob: Blob | null) => string | null;
  onClose: () => void;
  onPrevPost: () => void;
  onNextPost: () => void;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onUpdatePost: (updater: (post: FeedPost) => FeedPost) => void;
  onDeletePost: () => void;
}

const ASPECT_NUMBERS: Record<PostAspectRatio, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '1.91:1': 1.91,
};

interface CarouselViewportProps {
  slides: SlideItem[];
  slideUrls: (string | null)[];
  safeSlideIndex: number;
  aspectRatio: PostAspectRatio;
  onChangeSlide: (nextIndex: number) => void;
}

const CarouselViewport = memo(function CarouselViewport({
  slides,
  slideUrls,
  safeSlideIndex,
  aspectRatio,
  onChangeSlide,
}: CarouselViewportProps) {
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDraggingSlide, setIsDraggingSlide] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const isCarousel = slides.length > 1;
  const aspectNum = ASPECT_NUMBERS[aspectRatio];

  // Pre-decode only immediate neighbors (prev & next) so GPU stays light & instant
  useEffect(() => {
    const neighborIndices = [safeSlideIndex - 1, safeSlideIndex, safeSlideIndex + 1];
    neighborIndices.forEach((idx) => {
      const url = slideUrls[idx];
      if (!url) return;
      const img = new Image();
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [safeSlideIndex, slideUrls]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCarousel) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartXRef.current = e.clientX;
    setIsDraggingSlide(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlide || dragStartXRef.current === null) return;
    let delta = e.clientX - dragStartXRef.current;
    if (
      (safeSlideIndex === 0 && delta > 0) ||
      (safeSlideIndex === slides.length - 1 && delta < 0)
    ) {
      delta *= 0.22;
    }
    setDragOffsetPx(delta);
  };

  const handlePointerUp = () => {
    if (!isDraggingSlide) return;
    const width = viewportRef.current?.clientWidth || 400;
    const threshold = Math.min(72, width * 0.14);
    if (dragOffsetPx < -threshold && safeSlideIndex < slides.length - 1) {
      onChangeSlide(safeSlideIndex + 1);
    } else if (dragOffsetPx > threshold && safeSlideIndex > 0) {
      onChangeSlide(safeSlideIndex - 1);
    }
    dragStartXRef.current = null;
    setIsDraggingSlide(false);
    setDragOffsetPx(0);
  };

  const trackTransform = isDraggingSlide
    ? `translate3d(calc(-${safeSlideIndex * 100}% + ${dragOffsetPx}px), 0, 0)`
    : `translate3d(-${safeSlideIndex * 100}%, 0, 0)`;

  return (
    <div
      className="ig-media-stage relative flex shrink-0 items-center justify-center bg-black"
      style={{ '--post-aspect': String(aspectNum) } as React.CSSProperties}
    >
      <div
        ref={viewportRef}
        className={`ig-media-viewport relative overflow-hidden bg-black select-none touch-pan-y ${
          isCarousel ? (isDraggingSlide ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="flex h-full w-full will-change-transform"
          style={{
            transform: trackTransform,
            transition: isDraggingSlide
              ? 'none'
              : 'transform 220ms cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          }}
        >
          {slides.map((slide, idx) => {
            // Keep only current + adjacent slides mounted as images so GPU memory stays fast
            const isNear = Math.abs(idx - safeSlideIndex) <= 1;
            const url = isNear ? slideUrls[idx] : null;
            return (
              <div
                key={slide.id}
                className="h-full w-full shrink-0 overflow-hidden bg-black"
              >
                {url && (
                  <img
                    src={url}
                    alt={slide.filename || `Slide ${idx + 1}`}
                    className="h-full w-full object-cover pointer-events-none"
                    draggable={false}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Subtle Instagram-style Carousel Chevrons inside image edges */}
        {isCarousel && safeSlideIndex > 0 && (
          <button
            type="button"
            onClick={() => onChangeSlide(Math.max(0, safeSlideIndex - 1))}
            className="absolute left-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-black/85 shadow-md transition-opacity hover:bg-white cursor-pointer"
            aria-label="Slide sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {isCarousel && safeSlideIndex < slides.length - 1 && (
          <button
            type="button"
            onClick={() => onChangeSlide(Math.min(slides.length - 1, safeSlideIndex + 1))}
            className="absolute right-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-black/85 shadow-md transition-opacity hover:bg-white cursor-pointer"
            aria-label="Slide berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {/* Clean Instagram-style bottom dots */}
        {isCarousel && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1">
            {slides.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 w-1.5 rounded-full shadow-xs transition-opacity duration-150 ${
                  idx === safeSlideIndex ? 'bg-white opacity-100' : 'bg-white/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export function PostDetailModal({
  post,
  profile,
  avatarUrl,
  hasPrevPost,
  hasNextPost,
  readOnly = false,
  shareId = null,
  canDeleteComments = !readOnly,
  getBlobUrl,
  onClose,
  onPrevPost,
  onNextPost,
  onToggleLike,
  onToggleSave,
  onUpdatePost,
  onDeletePost,
}: PostDetailModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(post.caption);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [commentAuthor, setCommentAuthor] = useState(() => {
    try {
      return localStorage.getItem('ig-gridlab-comment-author') || '';
    } catch {
      return '';
    }
  });
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const addSlideInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSlideIndex(0);
    setCaptionDraft(post.caption);
    setIsEditingCaption(false);
    setMenuOpen(false);
  }, [post.id, post.caption]);

  const slideUrls = useMemo(
    () =>
      post.slides.map(
        (s) => s.remoteUrl || getBlobUrl(s.displayBlob ?? s.blob)
      ),
    [post.slides, getBlobUrl]
  );

  const safeSlideIndex = Math.min(slideIndex, Math.max(0, post.slides.length - 1));
  const currentSlide = post.slides[safeSlideIndex];
  const isCarousel = post.slides.length > 1;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditingCaption || document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else onClose();
      } else if (e.key === 'ArrowRight') {
        if (isCarousel && safeSlideIndex < post.slides.length - 1) {
          setSlideIndex((i) => Math.min(post.slides.length - 1, i + 1));
        } else if (hasNextPost) {
          onNextPost();
        }
      } else if (e.key === 'ArrowLeft') {
        if (isCarousel && safeSlideIndex > 0) {
          setSlideIndex((i) => Math.max(0, i - 1));
        } else if (hasPrevPost) {
          onPrevPost();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isEditingCaption,
    menuOpen,
    isCarousel,
    safeSlideIndex,
    post.slides.length,
    hasNextPost,
    hasPrevPost,
    onClose,
    onNextPost,
    onPrevPost,
  ]);

  const handleSaveCaption = () => {
    onUpdatePost((p) => ({ ...p, caption: captionDraft }));
    setIsEditingCaption(false);
  };

  const handleDownload = async () => {
    setMenuOpen(false);
    if (isCarousel) {
      await exportCarouselZip(post.slides, `carousel-${post.slides.length}-slides.zip`);
    } else if (currentSlide) {
      let blob = currentSlide.blob;
      if (!blob && currentSlide.remoteUrl) {
        const res = await fetch(currentSlide.remoteUrl);
        blob = await res.blob();
      }
      if (blob) {
        triggerBlobDownload(blob, currentSlide.filename || 'instagram-post.png');
      }
    }
  };

  const handleAddSlides = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newSlides = await Promise.all(Array.from(files).map(fileToSlideItem));
    onUpdatePost((p) => ({ ...p, slides: [...p.slides, ...newSlides] }));
    setSlideIndex(post.slides.length);
  };

  const handleRemoveSlide = (idxToRemove: number) => {
    if (post.slides.length <= 1) return;
    onUpdatePost((p) => ({
      ...p,
      slides: p.slides.filter((_, idx) => idx !== idxToRemove),
    }));
    setSlideIndex((prev) => Math.max(0, Math.min(prev, post.slides.length - 2)));
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    if (!trimmed || isSendingComment) return;

    const author = readOnly
      ? commentAuthor.trim() || 'Viewer'
      : profile.username || 'Pemilik';

    if (readOnly && commentAuthor.trim()) {
      try {
        localStorage.setItem('ig-gridlab-comment-author', commentAuthor.trim());
      } catch {
        // Ignore
      }
    }

    setCommentError(null);
    setIsSendingComment(true);
    try {
      let created: PostComment;
      if (shareId) {
        created = await addSharedComment(shareId, post.id, author, trimmed);
      } else {
        created = {
          id: generateId('cmt'),
          author,
          text: trimmed,
          createdAt: Date.now(),
        };
      }
      onUpdatePost((p) => ({
        ...p,
        comments: [...(p.comments ?? []), created],
      }));
      setCommentInput('');
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Gagal mengirim komentar'
      );
    } finally {
      setIsSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!canDeleteComments) return;
    setCommentError(null);
    try {
      const token = getOwnerToken(shareId);
      if (shareId && token) {
        await deleteSharedComment(shareId, commentId, token);
      }
      onUpdatePost((p) => ({
        ...p,
        comments: (p.comments ?? []).filter((c) => c.id !== commentId),
      }));
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Gagal menghapus komentar'
      );
    }
  };

  const initials = (profile.displayName || profile.username || 'IG')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const dateLabel = new Date(post.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });

  // For landscape 1.91:1, keep modal height comfortable (560px) instead of tall 720px empty black bars
  const modalHeightClass =
    post.aspectRatio === '1.91:1'
      ? 'md:h-[min(74vh,560px)]'
      : 'md:h-[min(84vh,720px)]';

  return (
    <div
      className="ig-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Detail Postingan Instagram"
    >
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        className="fixed top-4 right-4 z-50 flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
        aria-label="Tutup modal"
      >
        <X className="h-6 w-6" />
      </button>

      {/* Outer Post Navigation */}
      {hasPrevPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPrevPost();
          }}
          className="fixed left-4 top-1/2 z-50 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform hover:scale-105 md:flex cursor-pointer"
          title="Postingan sebelumnya"
          aria-label="Postingan sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {hasNextPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNextPost();
          }}
          className="fixed right-4 top-1/2 z-50 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform hover:scale-105 md:flex cursor-pointer"
          title="Postingan berikutnya"
          aria-label="Postingan berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {/* Main Instagram Web Modal Container */}
      <div
        className={`ig-pop-in flex max-h-[90vh] w-full max-w-[440px] flex-col overflow-y-auto rounded-xl bg-[var(--ig-surface)] shadow-2xl md:w-auto md:max-w-[94vw] md:flex-row md:overflow-hidden md:rounded-md ${modalHeightClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Pane: Memoized & Windowed Media Viewport */}
        <CarouselViewport
          slides={post.slides}
          slideUrls={slideUrls}
          safeSlideIndex={safeSlideIndex}
          aspectRatio={post.aspectRatio}
          onChangeSlide={setSlideIndex}
        />

        {/* Right Pane: Authentic Instagram Web Sidebar (guaranteed 400px width, never crushed) */}
        <div className="relative flex w-full shrink-0 flex-col border-t border-[var(--ig-border)] bg-[var(--ig-surface)] md:w-[400px] md:border-t-0 md:border-l">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--ig-border)] px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="ig-avatar-ring shrink-0 rounded-full p-[1.5px]">
                <div className="h-8 w-8 overflow-hidden rounded-full bg-[var(--ig-bg)] p-[1.5px]">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={profile.username}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-neutral-700 text-[11px] font-bold text-white">
                      {initials}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 truncate text-sm">
                <span className="truncate font-semibold text-[var(--ig-text)]">
                  {profile.username}
                </span>
                {profile.isVerified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 fill-[#0095f6] text-white dark:text-black" />
                )}
                <span className="text-[var(--ig-text-muted)]">•</span>
                <span className="font-semibold text-[var(--ig-blue)]">Follow</span>
              </div>
            </div>

            {/* More Options (...) Popover Trigger — instant open, zero heavy thumbnails */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle)] cursor-pointer"
                title="Opsi & Pengaturan Post"
                aria-label="Opsi Post"
              >
                <MoreHorizontal className="h-5 w-5" />
              </button>

              {menuOpen && (
                <div className="ig-pop-in absolute right-0 top-10 z-30 w-64 rounded-xl border border-[var(--ig-border)] bg-[var(--ig-surface)] p-3 shadow-xl space-y-3">
                  {/* Aspect Ratio Switcher */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                      Rasio Tampilan Post
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['1:1', '4:5', '3:4', '1.91:1'] as PostAspectRatio[]).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => onUpdatePost((p) => ({ ...p, aspectRatio: ratio }))}
                          className={`rounded-md py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            post.aspectRatio === ratio
                              ? 'bg-[var(--ig-blue)] text-white'
                              : 'bg-[var(--ig-subtle)] text-[var(--ig-text-muted)] hover:text-[var(--ig-text)]'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Lightweight Slide Selector (instant, zero bitmap decode) */}
                  <div className="space-y-1.5 border-t border-[var(--ig-border)] pt-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-[var(--ig-text-muted)]">
                        Slide ({safeSlideIndex + 1}/{post.slides.length})
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => addSlideInputRef.current?.click()}
                          className="inline-flex items-center gap-0.5 font-semibold text-[var(--ig-blue)] hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Tambah
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {post.slides.map((s, idx) => (
                        <div key={s.id} className="group relative">
                          <button
                            type="button"
                            onClick={() => setSlideIndex(idx)}
                            className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              idx === safeSlideIndex
                                ? 'bg-[var(--ig-blue)] text-white'
                                : 'bg-[var(--ig-subtle)] text-[var(--ig-text)] hover:bg-[var(--ig-subtle-hover)]'
                            }`}
                          >
                            {idx + 1}
                          </button>
                          {!readOnly && post.slides.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSlide(idx)}
                              className="absolute -top-1 -right-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-red-600 text-white group-hover:flex cursor-pointer"
                              title={`Hapus slide ${idx + 1}`}
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-1 border-t border-[var(--ig-border)] pt-2 text-xs font-medium">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setIsEditingCaption(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--ig-text)] hover:bg-[var(--ig-subtle)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Caption
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--ig-text)] hover:bg-[var(--ig-subtle)] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {isCarousel ? 'Download Semua Slide (ZIP)' : 'Download Gambar'}
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePost();
                          onClose();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Postingan
                      </button>
                    )}
                  </div>
                </div>
              )}

              <input
                ref={addSlideInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleAddSlides(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Caption & Comments Thread */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[var(--ig-subtle)]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-neutral-700 text-[10px] font-bold text-white">
                    {initials}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 text-sm leading-relaxed">
                {isEditingCaption ? (
                  <div className="space-y-2">
                    <textarea
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      rows={6}
                      placeholder="Tulis caption postingan..."
                      className="w-full resize-none rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] p-2.5 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCaptionDraft(post.caption);
                          setIsEditingCaption(false);
                        }}
                        className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCaption}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--ig-blue)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--ig-blue-hover)] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => !readOnly && setIsEditingCaption(true)}
                    className={readOnly ? '' : 'cursor-text group'}
                    title={readOnly ? undefined : 'Klik untuk edit caption'}
                  >
                    <span className="mr-1.5 inline-flex items-center gap-1 font-semibold text-[var(--ig-text)] align-baseline">
                      {profile.username}
                      {profile.isVerified && (
                        <BadgeCheck className="inline h-3.5 w-3.5 fill-[#0095f6] text-white dark:text-black" />
                      )}
                    </span>
                    <span className="whitespace-pre-line text-[var(--ig-text)]">
                      {post.caption || (
                        <span className="text-[var(--ig-text-muted)] group-hover:underline">
                          {readOnly ? 'Tidak ada caption.' : 'Klik di sini untuk tulis caption...'}
                        </span>
                      )}
                    </span>
                    <div className="mt-2 text-xs text-[var(--ig-text-muted)]">
                      Baru saja
                      {post.uploadOrder ? ` • Urutan upload #${post.uploadOrder}` : ''}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {(post.comments ?? []).map((comment) => {
              const cInitials = comment.author.trim().slice(0, 2).toUpperCase() || 'VW';
              return (
                <div key={comment.id} className="group flex items-start gap-3 text-sm">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ig-subtle)] text-[10px] font-bold text-[var(--ig-text)]">
                    {cInitials}
                  </div>
                  <div className="min-w-0 flex-1 leading-snug">
                    <span className="mr-1.5 font-semibold text-[var(--ig-text)]">
                      {comment.author}
                    </span>
                    <span className="whitespace-pre-line break-words text-[var(--ig-text)]">
                      {comment.text}
                    </span>
                    <div className="mt-1 text-[11px] text-[var(--ig-text-muted)]">
                      {new Date(comment.createdAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  {canDeleteComments && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(comment.id)}
                      className="shrink-0 rounded p-1 text-[var(--ig-text-muted)] opacity-70 transition-colors hover:bg-red-500/10 hover:text-red-500 hover:opacity-100 cursor-pointer"
                      title="Hapus komentar"
                      aria-label="Hapus komentar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action Bar + Likes + Date */}
          <div className="border-t border-[var(--ig-border)] px-4 pt-3 pb-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onToggleLike}
                  className="transition-transform active:scale-90 cursor-pointer"
                  aria-label="Suka"
                >
                  <Heart
                    className={`h-6 w-6 ${
                      post.isLiked
                        ? 'fill-[var(--ig-red)] text-[var(--ig-red)]'
                        : 'text-[var(--ig-text)] hover:text-[var(--ig-text-muted)]'
                    }`}
                  />
                </button>
                <MessageCircle className="h-6 w-6 text-[var(--ig-text)] hover:text-[var(--ig-text-muted)]" />
                <Repeat2 className="h-6 w-6 text-[var(--ig-text)] hover:text-[var(--ig-text-muted)]" />
                <Send className="h-6 w-6 text-[var(--ig-text)] hover:text-[var(--ig-text-muted)]" />
              </div>

              <button
                type="button"
                onClick={onToggleSave}
                className="transition-transform active:scale-90 cursor-pointer"
                aria-label="Simpan"
              >
                <Bookmark
                  className={`h-6 w-6 ${
                    post.isSaved
                      ? 'fill-[var(--ig-text)] text-[var(--ig-text)]'
                      : 'text-[var(--ig-text)] hover:text-[var(--ig-text-muted)]'
                  }`}
                />
              </button>
            </div>

            <p className="mt-2.5 text-sm font-semibold text-[var(--ig-text)]">
              {post.likesCount.toLocaleString('id-ID')} likes
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ig-text-muted)]">{dateLabel}</p>
          </div>

          {/* Add a comment bar */}
          <form
            onSubmit={(e) => void handlePostComment(e)}
            className="border-t border-[var(--ig-border)] px-4 py-2.5 space-y-2"
          >
            {commentError && (
              <p className="text-[11px] text-red-500">{commentError}</p>
            )}
            {readOnly && (
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="Nama kamu (opsional, misal: Dosen / Reviewer)"
                maxLength={40}
                className="w-full rounded-md border border-[var(--ig-border)] bg-[var(--ig-bg)] px-2.5 py-1 text-xs text-[var(--ig-text)] placeholder:text-[var(--ig-text-muted)] focus:border-[var(--ig-blue)] focus:outline-none"
              />
            )}
            <div className="flex items-center gap-3">
              <Smile className="h-6 w-6 shrink-0 text-[var(--ig-text-muted)]" />
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-transparent text-sm text-[var(--ig-text)] placeholder:text-[var(--ig-text-muted)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() || isSendingComment}
                className="text-sm font-semibold text-[var(--ig-blue)] transition-opacity disabled:opacity-35 cursor-pointer"
              >
                {isSendingComment ? '...' : 'Post'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
