import { useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import type { ProfileData } from '../types/instagram';

interface EditProfileModalProps {
  profile: ProfileData;
  avatarUrl: string | null;
  onSave: (next: ProfileData) => void;
  onClose: () => void;
}

export function EditProfileModal({
  profile,
  avatarUrl,
  onSave,
  onClose,
}: EditProfileModalProps) {
  const [form, setForm] = useState<ProfileData>(profile);
  const [previewUrl, setPreviewUrl] = useState<string | null>(avatarUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarChange = (file: File | undefined) => {
    if (!file) return;
    setForm((prev) => ({ ...prev, avatarBlob: file }));
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profil Mockup"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--ig-border)] bg-[var(--ig-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--ig-border)] px-5 py-3.5">
          <h2 className="text-base font-bold text-[var(--ig-text)]">Edit Profil Instagram</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Avatar picker */}
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--ig-subtle)]">
              {previewUrl ? (
                <img src={previewUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-neutral-700 text-lg font-bold text-white">
                  {(form.displayName || form.username || 'IG').slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ig-blue)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ig-blue-hover)] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                Ganti Foto
              </button>
              {form.avatarBlob && (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, avatarBlob: null }));
                    setPreviewUrl(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--ig-subtle)] px-2.5 py-1.5 text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleAvatarChange(e.target.files?.[0])}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
              <span>Username</span>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
                required
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
              <span>Nama Tampilan</span>
              <input
                type="text"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                className="w-full rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
            <span>Bio</span>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="w-full resize-none rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
            <span>Website / Link</span>
            <input
              type="text"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="contoh: linktr.ee/akunmu"
              className="w-full rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
              <span>Pengikut (Followers)</span>
              <input
                type="text"
                value={form.followersCount}
                onChange={(e) => setForm({ ...form, followersCount: e.target.value })}
                className="w-full rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--ig-text-muted)]">
              <span>Diikuti (Following)</span>
              <input
                type="text"
                value={form.followingCount}
                onChange={(e) => setForm({ ...form, followingCount: e.target.value })}
                className="w-full rounded-lg border border-[var(--ig-border)] bg-[var(--ig-bg)] px-3 py-2 text-sm text-[var(--ig-text)] focus:border-[var(--ig-blue)] focus:outline-none"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-sm text-[var(--ig-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isVerified}
              onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--ig-blue)]"
            />
            <span>Tampilkan lencana centang biru (Verified)</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--ig-text-muted)] hover:bg-[var(--ig-subtle)] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--ig-blue)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--ig-blue-hover)] cursor-pointer"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
