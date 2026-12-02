import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Copy,
  GripVertical,
  Heart,
  PlusSquare,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { FeedPost, GridRatio } from '../types/instagram';

interface FeedGridProps {
  posts: FeedPost[];
  gridRatio: GridRatio;
  showUploadOrder: boolean;
  readOnly?: boolean;
  getBlobUrl: (blob: Blob | null) => string | null;
  onSelectPost: (postId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onDeletePost: (postId: string) => void;
  onOpenUpload: () => void;
  onOpenSplitter: () => void;
  onLoadDemo: () => void;
}

interface SortableTileProps {
  post: FeedPost;
  index: number;
  total: number;
  gridRatio: GridRatio;
  showUploadOrder: boolean;
  readOnly: boolean;
  thumbUrl: string | null;
  onSelect: () => void;
  onDelete: () => void;
}

function SortableTile({
  post,
  index,
  total,
  gridRatio,
  showUploadOrder,
  readOnly,
  thumbUrl,
  onSelect,
  onDelete,
}: SortableTileProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: post.id, disabled: readOnly });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  const isCarousel = post.slides.length > 1;
  const orderNumber = post.uploadOrder ?? total - index;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onSelect}
      className={`group relative overflow-hidden bg-[var(--ig-subtle)] select-none cursor-pointer ${
        gridRatio === '3:4' ? 'aspect-[3/4]' : 'aspect-square'
      } ${isDragging ? 'opacity-80 ring-2 ring-[var(--ig-blue)] shadow-xl' : ''}`}
    >
      {thumbUrl && (
        <img
          src={thumbUrl}
          alt={post.caption || `Post ${index + 1}`}
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.015]"
        />
      )}

      {/* Carousel Multi-Slide Indicator (Top-Right) */}
      {isCarousel && (
        <div
          className="pointer-events-none absolute top-2 right-2 flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs"
          title={`Carousel ${post.slides.length} slide`}
        >
          <Copy className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{post.slides.length}</span>
        </div>
      )}

      {/* Upload Order Badge (Top-Left, toggled) */}
      {showUploadOrder && (
        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-[var(--ig-blue)] px-1.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
          #{orderNumber}
        </div>
      )}

      {/* Placeholder Tag */}
      {post.isPlaceholder && !showUploadOrder && (
        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-bold uppercase text-black">
          Simulasi
        </div>
      )}

      {/* Hover Scrim (Instagram Web style) */}
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <div className="flex items-center gap-4 text-sm font-bold text-white">
          <span className="flex items-center gap-1.5">
            <Heart className="h-4 w-4 fill-white text-white" />
            {post.likesCount}
          </span>
        </div>

        {/* Drag Hint & Quick Delete (hidden in View-Only mode) */}
        {!readOnly && (
          <>
            <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white/90">
              <GripVertical className="h-3 w-3" />
              <span className="hidden sm:inline">Drag geser</span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-red-600 cursor-pointer"
              title="Hapus postingan ini"
              aria-label="Hapus postingan"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function FeedGrid({
  posts,
  gridRatio,
  showUploadOrder,
  readOnly = false,
  getBlobUrl,
  onSelectPost,
  onReorder,
  onDeletePost,
  onOpenUpload,
  onOpenSplitter,
  onLoadDemo,
}: FeedGridProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = posts.findIndex((p) => p.id === active.id);
    const newIndex = posts.findIndex((p) => p.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onReorder(oldIndex, newIndex);
    }
  };

  if (posts.length === 0) {
    return (
      <section className="mx-auto w-full max-w-[935px] px-4 pb-16">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ig-border)] bg-[var(--ig-surface)] px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ig-subtle)]">
            <Scissors className="h-6 w-6 text-[var(--ig-text)]" />
          </div>
          <h2 className="text-lg font-bold text-[var(--ig-text)]">
            Feed Preview Masih Kosong
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--ig-text-muted)]">
            Upload foto satuan / carousel, atau potong 1 gambar besar jadi puzzle 3×3, 3×6, dan
            seamless carousel lalu cek tampilannya di grid Instagram.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSplitter}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--ig-blue)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] cursor-pointer"
            >
              <Scissors className="h-4 w-4" />
              Buat Puzzle / Seamless Carousel
            </button>

            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--ig-subtle)] px-4 py-2 text-sm font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] cursor-pointer"
            >
              <PlusSquare className="h-4 w-4" />
              Upload Post / Carousel
            </button>

            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--ig-border)] px-4 py-2 text-sm font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle)] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Muat Demo Feed
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[935px] px-0 pb-16 sm:px-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={posts.map((p) => p.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-3 gap-[3px]">
            {posts.map((post, index) => {
              const firstSlide = post.slides[0];
              const thumbUrl =
                firstSlide?.remoteThumbUrl ||
                firstSlide?.remoteUrl ||
                getBlobUrl(firstSlide?.thumbBlob ?? firstSlide?.blob ?? null);
              return (
                <SortableTile
                  key={post.id}
                  post={post}
                  index={index}
                  total={posts.length}
                  gridRatio={gridRatio}
                  showUploadOrder={showUploadOrder}
                  readOnly={readOnly}
                  thumbUrl={thumbUrl}
                  onSelect={() => onSelectPost(post.id)}
                  onDelete={() => onDeletePost(post.id)}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {/* Subtle footer helper */}
      <p className="mt-6 px-4 text-center text-xs text-[var(--ig-text-muted)]">
        {readOnly
          ? 'Klik foto untuk melihat tampilan post & swipe carousel ala Instagram Web'
          : 'Klik foto untuk melihat tampilan post ala Instagram Web • Drag & drop foto untuk mengatur ulang urutan grid • Tersimpan otomatis di browser'}
      </p>
    </section>
  );
}
