import {
  Eye,
  Grid3X3,
  Hash,
  Moon,
  Plus,
  PlusSquare,
  Scissors,
  Share2,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppSettings, GridRatio } from '../types/instagram';

interface TopControlBarProps {
  settings: AppSettings;
  postCount: number;
  readOnly?: boolean;
  onChangeGridRatio: (ratio: GridRatio) => void;
  onToggleUploadOrder: () => void;
  onToggleTheme: () => void;
  onOpenUpload: () => void;
  onOpenSplitter: () => void;
  onOpenShare: () => void;
  onSimulateNewPost: () => void;
  onClearFeed: () => void;
}

export function TopControlBar({
  settings,
  postCount,
  readOnly = false,
  onChangeGridRatio,
  onToggleUploadOrder,
  onToggleTheme,
  onOpenUpload,
  onOpenSplitter,
  onOpenShare,
  onSimulateNewPost,
  onClearFeed,
}: TopControlBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--ig-border)] bg-[var(--ig-bg)]">
      <div className="mx-auto flex max-w-[975px] flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="ig-avatar-ring flex h-8 w-8 items-center justify-center rounded-lg p-[2px]">
            <div className="flex h-full w-full items-center justify-center rounded-[6px] bg-[var(--ig-bg)]">
              <Grid3X3 className="h-4 w-4 text-[var(--ig-text)]" />
            </div>
          </div>
          <div className="leading-tight">
            <span className="text-sm font-bold tracking-tight">IG GridLab</span>
            <span className="hidden text-[11px] text-[var(--ig-text-muted)] sm:block">
              Feed, Carousel &amp; Puzzle Tester
            </span>
          </div>
        </div>

        {/* Grid Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Grid Ratio Switcher */}
          <div
            className="flex items-center rounded-lg bg-[var(--ig-subtle)] p-0.5 text-xs font-medium"
            role="group"
            aria-label="Rasio Grid Profil"
          >
            <button
              type="button"
              onClick={() => onChangeGridRatio('3:4')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                settings.gridRatio === '3:4'
                  ? 'bg-[var(--ig-surface)] text-[var(--ig-text)] shadow-xs'
                  : 'text-[var(--ig-text-muted)] hover:text-[var(--ig-text)]'
              }`}
              title="Rasio grid Instagram terbaru (3:4 vertikal)"
            >
              3:4 Baru
            </button>
            <button
              type="button"
              onClick={() => onChangeGridRatio('1:1')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                settings.gridRatio === '1:1'
                  ? 'bg-[var(--ig-surface)] text-[var(--ig-text)] shadow-xs'
                  : 'text-[var(--ig-text-muted)] hover:text-[var(--ig-text)]'
              }`}
              title="Rasio grid Instagram klasik (1:1 kotak)"
            >
              1:1 Klasik
            </button>
          </div>

          {/* Toggle Upload Order Badge */}
          <button
            type="button"
            onClick={onToggleUploadOrder}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              settings.showUploadOrder
                ? 'bg-[var(--ig-blue)] text-white'
                : 'bg-[var(--ig-subtle)] text-[var(--ig-text)] hover:bg-[var(--ig-subtle-hover)]'
            }`}
            title="Tampilkan nomor urutan upload (mulai dari kanan-bawah)"
          >
            <Hash className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Urutan</span>
          </button>

          {/* Divider */}
          <div className="hidden h-5 w-px bg-[var(--ig-border)] sm:block" />

          {readOnly ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Eye className="h-3.5 w-3.5" />
                Mode Pratinjau
              </span>
              <a
                href="/"
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--ig-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)]"
              >
                Buat Feed Sendiri
              </a>
            </>
          ) : (
            <>
              {/* Primary Actions */}
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ig-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] cursor-pointer"
              >
                <PlusSquare className="h-3.5 w-3.5" />
                <span>Upload Post</span>
              </button>

              <button
                type="button"
                onClick={onOpenSplitter}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ig-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] cursor-pointer"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Potong Puzzle</span>
                <span className="sm:hidden">Split</span>
              </button>

              <button
                type="button"
                onClick={onSimulateNewPost}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ig-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle)] cursor-pointer"
                title="Tambahkan post dummy di paling atas untuk cek efek geser puzzle"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Simulasi Geser</span>
              </button>

              <button
                type="button"
                onClick={onOpenShare}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ig-blue)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--ig-blue-hover)] cursor-pointer"
                title="Bagikan link pratinjau ke dosen atau viewer lain"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Bagikan</span>
              </button>
            </>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ig-subtle)] text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] cursor-pointer"
            title={settings.theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            aria-label="Toggle tema gelap atau terang"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {/* Clear Feed */}
          {!readOnly && postCount > 0 && (
            <button
              type="button"
              onClick={onClearFeed}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ig-text-muted)] transition-colors hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
              title="Kosongkan semua postingan di grid"
              aria-label="Kosongkan semua postingan"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
