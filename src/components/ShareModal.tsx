import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import { publishSharedFeed } from '../lib/shareApi';
import type { AppSettings, FeedPost, ProfileData } from '../types/instagram';

interface ShareModalProps {
  profile: ProfileData;
  settings: AppSettings;
  posts: FeedPost[];
  existingShareId: string | null;
  onShared: (shareId: string) => void;
  onClose: () => void;
}

export function ShareModal({
  profile,
  settings,
  posts,
  existingShareId,
  onShared,
  onClose,
}: ShareModalProps) {
  const [shareId, setShareId] = useState<string | null>(existingShareId);
  const [isPublishing, setIsPublishing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const shareUrl = shareId
    ? `${window.location.origin}/?share=${shareId}`
    : null;

  const handlePublish = async (createNew = false) => {
    if (posts.length === 0) {
      setError('Feed masih kosong. Tambahkan minimal 1 postingan dulu sebelum dibagikan.');
      return;
    }
    setIsPublishing(true);
    setError(null);
    setProgress({ done: 0, total: posts.reduce((acc, p) => acc + p.slides.length, 0) });

    try {
      const result = await publishSharedFeed(
        profile,
        settings,
        posts,
        createNew ? null : shareId,
        (done, total) => setProgress({ done, total })
      );
      setShareId(result.id);
      onShared(result.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal membagikan feed. Pastikan server Node.js aktif.'
      );
    } finally {
      setIsPublishing(false);
      setProgress(null);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback select
    }
  };

  return (
    <div
      className="ig-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Bagikan Preview Feed"
    >
      <div
        className="ig-pop-in w-full max-w-md overflow-hidden rounded-2xl border border-[var(--ig-border)] bg-[var(--ig-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--ig-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[var(--ig-blue)]" />
            <h2 className="text-base font-bold text-[var(--ig-text)]">
              Bagikan ke Dosen / Viewer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3 rounded-xl bg-[var(--ig-subtle)]/70 p-3.5 text-xs leading-relaxed text-[var(--ig-text-muted)]">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ig-blue)]" />
            <div>
              <span className="font-semibold text-[var(--ig-text)]">
                Mode Pratinjau View-Only:
              </span>{' '}
              Siapa pun yang membuka link bisa melihat profil, grid 3:4 / 1:1, dan klik
              foto untuk swipe carousel ala Instagram Web — tanpa bisa mengubah atau
              menghapus postinganmu.
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
              {error}
            </div>
          )}

          {shareUrl && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--ig-text-muted)]">
                Link Pratinjau Aktif
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-xs font-medium text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ig-blue)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Tersalin!' : 'Salin'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ig-blue)] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka tampilan viewer di tab baru
                </a>
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => void handlePublish(true)}
                  className="text-xs font-medium text-[var(--ig-text-muted)] hover:text-[var(--ig-text)] cursor-pointer"
                >
                  Buat link baru
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isPublishing || posts.length === 0}
            onClick={() => void handlePublish(false)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ig-blue)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] disabled:opacity-45 cursor-pointer"
          >
            {isPublishing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  Mengupload ke server
                  {progress && progress.total > 0
                    ? ` (${progress.done}/${progress.total})`
                    : '...'}
                </span>
              </>
            ) : shareUrl ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Update Link dengan Perubahan Terbaru</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Publish &amp; Buat Link Pratinjau ({posts.length} post)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
