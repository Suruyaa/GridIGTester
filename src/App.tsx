import { useState } from 'react';
import { AutoSplitModal } from './components/AutoSplitModal';
import { EditProfileModal } from './components/EditProfileModal';
import { FeedGrid } from './components/FeedGrid';
import { PostDetailModal } from './components/PostDetailModal';
import { ProfileHeader } from './components/ProfileHeader';
import { TopControlBar } from './components/TopControlBar';
import { UploadPostModal } from './components/UploadPostModal';
import { useInstagramStore } from './hooks/useInstagramStore';

export default function App() {
  const {
    profile,
    avatarUrl,
    settings,
    posts,
    isLoaded,
    storageAvailable,
    getBlobUrl,
    updateProfile,
    updateSettings,
    prependPosts,
    reorderPosts,
    updatePost,
    deletePost,
    toggleLike,
    toggleSave,
    addSimulatedPost,
    loadDemo,
    clearFeed,
  } = useInstagramStore();

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSplitterOpen, setIsSplitterOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const selectedIndex = selectedPostId
    ? posts.findIndex((p) => p.id === selectedPostId)
    : -1;
  const selectedPost = selectedIndex >= 0 ? posts[selectedIndex] : null;

  const handleClearFeed = () => {
    if (window.confirm('Kosongkan semua postingan dari grid preview?')) {
      setSelectedPostId(null);
      clearFeed();
    }
  };

  if (!isLoaded) {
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
        onChangeGridRatio={(gridRatio) => updateSettings({ gridRatio })}
        onToggleUploadOrder={() =>
          updateSettings({ showUploadOrder: !settings.showUploadOrder })
        }
        onToggleTheme={() =>
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenSplitter={() => setIsSplitterOpen(true)}
        onSimulateNewPost={() => void addSimulatedPost()}
        onClearFeed={handleClearFeed}
      />

      {!storageAvailable && (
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
          onEditProfile={() => setIsEditProfileOpen(true)}
        />

        <FeedGrid
          posts={posts}
          gridRatio={settings.gridRatio}
          showUploadOrder={settings.showUploadOrder}
          getBlobUrl={getBlobUrl}
          onSelectPost={setSelectedPostId}
          onReorder={reorderPosts}
          onDeletePost={deletePost}
          onOpenUpload={() => setIsUploadOpen(true)}
          onOpenSplitter={() => setIsSplitterOpen(true)}
          onLoadDemo={() => void loadDemo()}
        />
      </main>

      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          profile={profile}
          avatarUrl={avatarUrl}
          hasPrevPost={selectedIndex > 0}
          hasNextPost={selectedIndex < posts.length - 1}
          getBlobUrl={getBlobUrl}
          onClose={() => setSelectedPostId(null)}
          onPrevPost={() => {
            if (selectedIndex > 0) setSelectedPostId(posts[selectedIndex - 1].id);
          }}
          onNextPost={() => {
            if (selectedIndex < posts.length - 1) {
              setSelectedPostId(posts[selectedIndex + 1].id);
            }
          }}
          onToggleLike={() => toggleLike(selectedPost.id)}
          onToggleSave={() => toggleSave(selectedPost.id)}
          onUpdatePost={(updater) => updatePost(selectedPost.id, updater)}
          onDeletePost={() => deletePost(selectedPost.id)}
        />
      )}

      {isUploadOpen && (
        <UploadPostModal
          onAddPosts={prependPosts}
          onClose={() => setIsUploadOpen(false)}
        />
      )}

      {isSplitterOpen && (
        <AutoSplitModal
          onAddPosts={prependPosts}
          onClose={() => setIsSplitterOpen(false)}
        />
      )}

      {isEditProfileOpen && (
        <EditProfileModal
          profile={profile}
          avatarUrl={avatarUrl}
          onSave={updateProfile}
          onClose={() => setIsEditProfileOpen(false)}
        />
      )}
    </div>
  );
}
