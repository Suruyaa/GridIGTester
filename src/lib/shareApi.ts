import type {
  AppSettings,
  FeedPost,
  PostComment,
  ProfileData,
  SlideItem,
} from '../types/instagram';

const OWNER_TOKENS_KEY = 'ig-gridlab-owner-tokens';

export function getOwnerToken(shareId: string | null | undefined): string | null {
  if (!shareId) return null;
  try {
    const raw = localStorage.getItem(OWNER_TOKENS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[shareId] || null;
  } catch {
    return null;
  }
}

export function saveOwnerToken(shareId: string, token: string): void {
  try {
    const raw = localStorage.getItem(OWNER_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[shareId] = token;
    localStorage.setItem(OWNER_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage error
  }
}

export interface SharedFeedPayload {
  id: string;
  updatedAt: number;
  profile: ProfileData;
  settings: AppSettings;
  posts: FeedPost[];
}

function getExtFromBlob(blob: Blob, fallbackName = ''): string {
  if (blob.type === 'image/png') return '.png';
  if (blob.type === 'image/webp') return '.webp';
  if (blob.type === 'image/jpeg') return '.jpg';
  const match = fallbackName.toLowerCase().match(/\.(png|jpe?g|webp)$/);
  return match ? `.${match[1] === 'jpeg' ? 'jpg' : match[1]}` : '.jpg';
}

async function uploadBlobToServer(blob: Blob, fallbackName = ''): Promise<string> {
  const ext = getExtFromBlob(blob, fallbackName);
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': blob.type || 'application/octet-stream',
      'x-file-ext': ext,
    },
    body: blob,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal mengupload gambar ke server');
  }
  const data = (await res.json()) as { url: string };
  return data.url;
}

export async function publishSharedFeed(
  profile: ProfileData,
  settings: AppSettings,
  posts: FeedPost[],
  existingShareId?: string | null,
  onProgress?: (done: number, total: number) => void
): Promise<{ id: string; updatedAt: number }> {
  const totalSlides = posts.reduce((acc, p) => acc + p.slides.length, 0);
  const totalUploads = totalSlides + (profile.avatarBlob ? 1 : 0);
  let completed = 0;

  let avatarUrl: string | null = profile.remoteAvatarUrl ?? null;
  if (profile.avatarBlob) {
    avatarUrl = await uploadBlobToServer(profile.avatarBlob, 'avatar.jpg');
    completed++;
    onProgress?.(completed, totalUploads);
  }

  const serializedPosts = [];
  for (const post of posts) {
    const serializedSlides = [];
    for (const slide of post.slides) {
      // Upload display-sized image (fast, crisp 1440px max) + tiny thumbnail (480px)
      const mainBlob = slide.displayBlob ?? slide.blob;
      let remoteUrl = slide.remoteUrl;
      if (!remoteUrl && mainBlob) {
        remoteUrl = await uploadBlobToServer(mainBlob, slide.filename);
      }

      let remoteThumbUrl = slide.remoteThumbUrl;
      if (!remoteThumbUrl && slide.thumbBlob) {
        remoteThumbUrl = await uploadBlobToServer(slide.thumbBlob, 'thumb.jpg');
      }

      serializedSlides.push({
        id: slide.id,
        width: slide.width,
        height: slide.height,
        filename: slide.filename,
        remoteUrl: remoteUrl ?? '',
        remoteThumbUrl: remoteThumbUrl ?? remoteUrl ?? '',
      });

      completed++;
      onProgress?.(completed, totalUploads);
    }

    serializedPosts.push({
      id: post.id,
      slides: serializedSlides,
      aspectRatio: post.aspectRatio,
      caption: post.caption,
      likesCount: post.likesCount,
      isLiked: post.isLiked,
      isSaved: post.isSaved,
      createdAt: post.createdAt,
      puzzleGroupId: post.puzzleGroupId,
      uploadOrder: post.uploadOrder,
      isPlaceholder: post.isPlaceholder,
    });
  }

  const res = await fetch('/api/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: existingShareId || undefined,
      ownerToken: getOwnerToken(existingShareId) || undefined,
      profile: {
        username: profile.username,
        displayName: profile.displayName,
        bio: profile.bio,
        website: profile.website,
        followersCount: profile.followersCount,
        followingCount: profile.followingCount,
        isVerified: profile.isVerified,
        remoteAvatarUrl: avatarUrl,
      },
      settings,
      posts: serializedPosts,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal membuat link share');
  }

  const data = (await res.json()) as {
    id: string;
    ownerToken?: string;
    updatedAt: number;
  };
  if (data.ownerToken) {
    saveOwnerToken(data.id, data.ownerToken);
  }
  return { id: data.id, updatedAt: data.updatedAt };
}

export async function addSharedComment(
  shareId: string,
  postId: string,
  author: string,
  text: string
): Promise<PostComment> {
  const res = await fetch(`/api/shares/${encodeURIComponent(shareId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postId, author, text }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal mengirim komentar');
  }
  const data = (await res.json()) as { comment: PostComment };
  return data.comment;
}

export async function deleteSharedComment(
  shareId: string,
  commentId: string,
  ownerToken: string
): Promise<void> {
  const res = await fetch(
    `/api/shares/${encodeURIComponent(shareId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: 'DELETE',
      headers: { 'x-owner-token': ownerToken },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal menghapus komentar');
  }
}

export async function fetchSharedFeed(shareId: string): Promise<SharedFeedPayload> {
  const res = await fetch(`/api/shares/${encodeURIComponent(shareId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Link pratinjau tidak ditemukan');
  }
  const raw = await res.json();
  const profile: ProfileData = {
    username: raw.profile?.username ?? 'studio.kreatif',
    displayName: raw.profile?.displayName ?? '',
    bio: raw.profile?.bio ?? '',
    website: raw.profile?.website ?? '',
    followersCount: raw.profile?.followersCount ?? '0',
    followingCount: raw.profile?.followingCount ?? '0',
    isVerified: Boolean(raw.profile?.isVerified),
    avatarBlob: null,
    remoteAvatarUrl: raw.profile?.remoteAvatarUrl ?? null,
  };

  const posts: FeedPost[] = (raw.posts || []).map((p: FeedPost) => ({
    ...p,
    slides: (p.slides || []).map(
      (s: SlideItem): SlideItem => ({
        ...s,
        blob: null,
      })
    ),
  }));

  return {
    id: raw.id,
    updatedAt: raw.updatedAt,
    profile,
    settings: raw.settings,
    posts,
  };
}
