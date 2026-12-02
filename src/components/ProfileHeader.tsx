import { BadgeCheck, Grid3X3, Link2, Pencil } from 'lucide-react';
import type { ProfileData } from '../types/instagram';

interface ProfileHeaderProps {
  profile: ProfileData;
  avatarUrl: string | null;
  postCount: number;
  readOnly?: boolean;
  onEditProfile: () => void;
}

export function ProfileHeader({
  profile,
  avatarUrl,
  postCount,
  readOnly = false,
  onEditProfile,
}: ProfileHeaderProps) {
  const initials = (profile.displayName || profile.username || 'IG')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="mx-auto w-full max-w-[935px] px-4 pt-6 sm:pt-8">
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-12 md:gap-20">
        {/* Avatar */}
        <div className="flex shrink-0 items-center justify-center sm:pl-6 md:pl-10">
          <button
            type="button"
            disabled={readOnly}
            onClick={() => !readOnly && onEditProfile()}
            className={`group relative rounded-full p-[3px] ig-avatar-ring focus:outline-none ${
              readOnly ? 'cursor-default' : 'cursor-pointer'
            }`}
            title={readOnly ? profile.username : 'Klik untuk edit foto profil'}
          >
            <div className="rounded-full bg-[var(--ig-bg)] p-[3px]">
              <div className="relative h-20 w-20 overflow-hidden rounded-full bg-[var(--ig-subtle)] sm:h-36 sm:w-36">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-600 text-2xl font-bold text-white sm:text-4xl">
                    {initials}
                  </div>
                )}
                {!readOnly && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                    <Pencil className="h-5 w-5 text-white" />
                  </div>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Profile Info */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Username + Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-normal tracking-tight text-[var(--ig-text)]">
                {profile.username || 'username'}
              </h1>
              {profile.isVerified && (
                <BadgeCheck className="h-5 w-5 fill-[#0095f6] text-white dark:text-black" />
              )}
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={onEditProfile}
                className="rounded-lg bg-[var(--ig-subtle)] px-4 py-1.5 text-sm font-semibold text-[var(--ig-text)] transition-colors hover:bg-[var(--ig-subtle-hover)] cursor-pointer"
              >
                Edit profil
              </button>
            )}
          </div>

          {/* Stats */}
          <div className="flex items-center gap-6 text-sm sm:gap-10 sm:text-base">
            <div>
              <span className="font-semibold text-[var(--ig-text)]">{postCount}</span>{' '}
              <span className="text-[var(--ig-text)]">kiriman</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ig-text)]">
                {profile.followersCount}
              </span>{' '}
              <span className="text-[var(--ig-text)]">pengikut</span>
            </div>
            <div>
              <span className="font-semibold text-[var(--ig-text)]">
                {profile.followingCount}
              </span>{' '}
              <span className="text-[var(--ig-text)]">diikuti</span>
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-0.5 text-sm leading-snug">
            {profile.displayName && (
              <p className="font-semibold text-[var(--ig-text)]">{profile.displayName}</p>
            )}
            {profile.bio && (
              <p className="whitespace-pre-line text-[var(--ig-text)]">{profile.bio}</p>
            )}
            {profile.website && (
              <div className="inline-flex items-center gap-1 pt-0.5 font-semibold text-[#00376b] dark:text-[#e0f1ff]">
                <Link2 className="h-3.5 w-3.5 -rotate-45" />
                <span>{profile.website}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Instagram Profile Tabs */}
      <div className="mt-8 border-t border-[var(--ig-border)]">
        <div className="flex items-center justify-center gap-12">
          <div className="-mt-px flex items-center gap-1.5 border-t border-[var(--ig-text)] py-3 text-xs font-semibold tracking-widest uppercase text-[var(--ig-text)]">
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>Postingan</span>
          </div>
        </div>
      </div>
    </section>
  );
}
