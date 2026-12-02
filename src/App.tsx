import { useEffect, useMemo, useState } from 'react';
import { AutoSplitModal } from './components/AutoSplitModal';
import { EditProfileModal } from './components/EditProfileModal';
import { FeedGrid } from './components/FeedGrid';
import { PostDetailModal } from './components/PostDetailModal';
import { ProfileHeader } from './components/ProfileHeader';
import { ShareModal } from './components/ShareModal';
import { TopControlBar } from './components/TopControlBar';
import { UploadPostModal } from './components/UploadPostModal';
import { useInstagramStore } from './hooks/useInstagramStore';
import {
  fetchSharedFeed,
  getOwnerToken,
  type SharedFeedPayload,
} from './lib/shareApi';
import { DEFAULT_SETTINGS, type AppSettings, type FeedPost } from './types/instagram';

const LAST_SHARE_KEY = 'ig-gridlab-last-share-id';

export default function App() {
  const shareParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  }, []);

  const isViewerMode = Boolean(shareParam);

  // Local editor store
  const localStore = useInstagramStore();

  // Remote viewer state (only active when ?share=<id> is in URL)
  const [sharedData, setSharedData] = useState<SharedFeedPayload | null>(null);
  const [viewerSettings, setViewerSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [viewerPosts, setViewerPosts] = useState<FeedPost[]>([]);
  const [viewerLoading, setViewerLoading] = useState(isViewerMode);
  const [viewerError, setViewerError] = useState<string | null>(null);

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSplitterOpen, setIsSplitterOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [lastShareId, setLastShareId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_SHARE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!shareParam) return;
    let cancelled = false;
    setViewerLoading(true);
    setViewerError(null);
    fetchSharedFeed(shareParam)
      .then((payload) => {
        if (cancelled) return;
        setSharedData(payload);
        setViewerSettings(payload.settings ?? DEFAULT_SETTINGS);
        setViewerPosts(payload.posts);
        setViewerLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setViewerError(
          err instanceof Error ? err.message : 'Gagal memuat pratinjau feed.'
        );
        setViewerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shareParam]);

  // Sync dark mode class in viewer mode too
  useEffect(() => {
    if (!isViewerMode) return;
    const root = document.documentElement;
    if (viewerSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isViewerMode, viewerSettings.theme]);

  const profile = isViewerMode && sharedData ? sharedData.profile : localStore.profile;
  const avatarUrl =
    isViewerMode && sharedData
      ? sharedData.profile.remoteAvatarUrl ?? null
      : localStore.avatarUrl;
  const settings = isViewerMode ? viewerSettings : localStore.settings;
  const posts = isViewerMode ? viewerPosts : localStore.posts;

  const updateActiveSettings = (patch: Partial<AppSettings>) => {
    if (isViewerMode) {
      setViewerSettings((prev) => ({ ...prev, ...patch }));
    } else {
      localStore.updateSettings(patch);
    }
  };

  const updateActivePost = (postId: string, updater: (post: FeedPost) => FeedPost) => {
    if (isViewerMode) {
      setViewerPosts((prev) => prev.map((p) => (p.id === postId ? updater(p) : p)));
    } else {
      localStore.updatePost(postId, updater);
    }
  };

  const toggleActiveLike = (postId: string) => {
    if (isViewerMode) {
      updateActivePost(postId, (p) => ({
        ...p,
        isLiked: !p.isLiked,
        likesCount: p.isLiked ? Math.max(0, p.likesCount - 1) : p.likesCount + 1,
      }));
    } else {
      localStore.toggleLike(postId);
    }
  };

  const toggleActiveSave = (postId: string) => {
    if (isViewerMode) {
      updateActivePost(postId, (p) => ({ ...p, isSaved: !p.isSaved }));
    } else {
      localStore.toggleSave(postId);
    }
  };

  // In Editor Mode, sync latest viewer comments from server when user opens a shared post
  useEffect(() => {
    if (isViewerMode || !lastShareId || !selectedPostId) return;
    let cancelled = false;
    fetchSharedFeed(lastShareId)
      .then((payload) => {
        if (cancelled) return;
        const remotePost = payload.posts.find((p) => p.id === selectedPostId);
        if (remotePost && Array.isArray(remotePost.comments)) {
          localStore.updatePost(selectedPostId, (prev) => ({
            ...prev,
            comments: remotePost.comments,
          }));
        }
      })
      .catch(() => {
        // Ignore if share does not exist on server
      });
    return () => {
      cancelled = true;
    };
  }, [isViewerMode, lastShareId, selectedPostId]);

  const activeShareId = isViewerMode ? shareParam : lastShareId;
  const canDeleteComments = !isViewerMode || Boolean(getOwnerToken(shareParam));

  const selectedIndex = selectedPostId
    ? posts.findIndex((p) => p.id === selectedPostId)
    : -1;
  const selectedPost = selectedIndex >= 0 ? posts[selectedIndex] : null;

  const handleClearFeed = () => {
    if (window.confirm('Kosongkan semua postingan dari grid preview?')) {
      setSelectedPostId(null);
      localStore.clearFeed();
    }
  };

  const handleShared = (id: string) => {
    setLastShareId(id);
    try {
      localStorage.setItem(LAST_SHARE_KEY, id);
    } catch {
      // Ignore storage error
    }
  };

  if (isViewerMode && viewerLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ig-bg)] text-sm text-[var(--ig-text-muted)]">
        Memuat pratinjau feed Instagram...
      </div>
    );
  }

  if (isViewerMode && viewerError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--ig-bg)] px-4 text-center">
        <p className="text-base font-bold text-[var(--ig-text)]">{viewerError}</p>
        <p className="max-w-sm text-xs text-[var(--ig-text-muted)]">
          Pastikan link pratinjau benar atau minta pembuat feed untuk membagikan ulang.
        </p>
        <a
          href="/"
          className="rounded-lg bg-[var(--ig-blue)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--ig-blue-hover)]"
        >
          Buka Halaman Utama
        </a>
      </div>
    );
  }

  if (!isViewerMode && !localStore.isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ig-bg)] text-sm text-[var(--ig-text-muted)]">
        Memuat draft feed...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--ig-bg)] text-[var(--ig-text)] transition-colors duration-200">
      <TopControlBar
        settings={settings}
        postCount={posts.length}
        readOnly={isViewerMode}
        onChangeGridRatio={(gridRatio) => updateActiveSettings({ gridRatio })}
        onToggleUploadOrder={() =>
          updateActiveSettings({ showUploadOrder: !settings.showUploadOrder })
        }
        onToggleTheme={() =>
          updateActiveSettings({
            theme: settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenSplitter={() => setIsSplitterOpen(true)}
        onOpenShare={() => setIsShareOpen(true)}
        onSimulateNewPost={() => void localStore.addSimulatedPost()}
        onClearFeed={handleClearFeed}
      />

      {!isViewerMode && !localStore.storageAvailable && (
        <div className="mx-auto mt-3 max-w-[935px] px-4">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">
            Penyimpanan browser (IndexedDB) tidak tersedia di mode ini. Draft tetap bisa
            dipakai tapi tidak tersimpan setelah halaman di-refresh.
          </div>
        </div>
      )}

      <main>
        <ProfileHeader
          profile={profile}
          avatarUrl={avatarUrl}
          postCount={posts.length}
          readOnly={isViewerMode}
          onEditProfile={() => setIsEditProfileOpen(true)}
        />

        <FeedGrid
          posts={posts}
          gridRatio={settings.gridRatio}
          showUploadOrder={settings.showUploadOrder}
          readOnly={isViewerMode}
          getBlobUrl={localStore.getBlobUrl}
          onSelectPost={setSelectedPostId}
          onReorder={localStore.reorderPosts}
          onDeletePost={localStore.deletePost}
          onOpenUpload={() => setIsUploadOpen(true)}
          onOpenSplitter={() => setIsSplitterOpen(true)}
          onLoadDemo={() => void localStore.loadDemo()}
        />
      </main>

      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          profile={profile}
          avatarUrl={avatarUrl}
          hasPrevPost={selectedIndex > 0}
          hasNextPost={selectedIndex < posts.length - 1}
          readOnly={isViewerMode}
          shareId={activeShareId}
          canDeleteComments={canDeleteComments}
          getBlobUrl={localStore.getBlobUrl}
          onClose={() => setSelectedPostId(null)}
          onPrevPost={() => {
            if (selectedIndex > 0) setSelectedPostId(posts[selectedIndex - 1].id);
          }}
          onNextPost={() => {
            if (selectedIndex < posts.length - 1) {
              setSelectedPostId(posts[selectedIndex + 1].id);
            }
          }}
          onToggleLike={() => toggleActiveLike(selectedPost.id)}
          onToggleSave={() => toggleActiveSave(selectedPost.id)}
          onUpdatePost={(updater) => updateActivePost(selectedPost.id, updater)}
          onDeletePost={() => localStore.deletePost(selectedPost.id)}
        />
      )}

      {!isViewerMode && isUploadOpen && (
        <UploadPostModal
          onAddPosts={localStore.prependPosts}
          onClose={() => setIsUploadOpen(false)}
        />
      )}

      {!isViewerMode && isSplitterOpen && (
        <AutoSplitModal
          onAddPosts={localStore.prependPosts}
          onClose={() => setIsSplitterOpen(false)}
        />
      )}

      {!isViewerMode && isEditProfileOpen && (
        <EditProfileModal
          profile={profile}
          avatarUrl={avatarUrl}
          onSave={localStore.updateProfile}
          onClose={() => setIsEditProfileOpen(false)}
        />
      )}

      {!isViewerMode && isShareOpen && (
        <ShareModal
          profile={profile}
          settings={settings}
          posts={posts}
          existingShareId={lastShareId}
          onShared={handleShared}
          onClose={() => setIsShareOpen(false)}
        />
      )}
    </div>
  );
}
