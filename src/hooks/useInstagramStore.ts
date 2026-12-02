import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAllStorage,
  loadPersistedState,
  savePosts,
  saveProfile,
  saveSettings,
} from '../lib/db';
import { createDemoFeed, createPlaceholderPost } from '../lib/imageUtils';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  type AppSettings,
  type FeedPost,
  type ProfileData,
} from '../types/instagram';

export function useInstagramStore() {
  const [profile, setProfileState] = useState<ProfileData>(DEFAULT_PROFILE);
  const [settings, setSettingsState] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [posts, setPostsState] = useState<FeedPost[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  // Cache object URLs for Blobs to avoid re-creating on every render and prevent leaks
  const urlCacheRef = useRef<Map<Blob, string>>(new Map());

  const getBlobUrl = useCallback((blob: Blob | null): string | null => {
    if (!blob) return null;
    const existing = urlCacheRef.current.get(blob);
    if (existing) return existing;
    const created = URL.createObjectURL(blob);
    urlCacheRef.current.set(blob, created);
    return created;
  }, []);

  // Revoke all object URLs on unmount
  useEffect(() => {
    const cache = urlCacheRef.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  // Load initial state from IndexedDB
  useEffect(() => {
    let cancelled = false;
    loadPersistedState().then(({ state, storageAvailable: ok }) => {
      if (cancelled) return;
      setProfileState(state.profile);
      setSettingsState(state.settings);
      setPostsState(state.posts);
      setStorageAvailable(ok);
      setIsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const updateProfile = useCallback((next: ProfileData) => {
    setProfileState(next);
    void saveProfile(next);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const setPosts = useCallback((updater: FeedPost[] | ((prev: FeedPost[]) => FeedPost[])) => {
    setPostsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      void savePosts(next);
      return next;
    });
  }, []);

  const prependPosts = useCallback(
    (newPosts: FeedPost[]) => {
      setPosts((prev) => [...newPosts, ...prev]);
    },
    [setPosts]
  );

  const reorderPosts = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      setPosts((prev) => {
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
    },
    [setPosts]
  );

  const updatePost = useCallback(
    (postId: string, updater: (post: FeedPost) => FeedPost) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? updater(p) : p)));
    },
    [setPosts]
  );

  const deletePost = useCallback(
    (postId: string) => {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    },
    [setPosts]
  );

  const toggleLike = useCallback(
    (postId: string) => {
      updatePost(postId, (p) => ({
        ...p,
        isLiked: !p.isLiked,
        likesCount: p.isLiked ? Math.max(0, p.likesCount - 1) : p.likesCount + 1,
      }));
    },
    [updatePost]
  );

  const toggleSave = useCallback(
    (postId: string) => {
      updatePost(postId, (p) => ({ ...p, isSaved: !p.isSaved }));
    },
    [updatePost]
  );

  const addSimulatedPost = useCallback(async () => {
    const placeholderCount = posts.filter((p) => p.isPlaceholder).length + 1;
    const placeholder = await createPlaceholderPost(placeholderCount);
    prependPosts([placeholder]);
  }, [posts, prependPosts]);

  const loadDemo = useCallback(async () => {
    const demoPosts = await createDemoFeed();
    setPosts(demoPosts);
  }, [setPosts]);

  const clearFeed = useCallback(() => {
    setPosts([]);
  }, [setPosts]);

  const resetAll = useCallback(async () => {
    await clearAllStorage();
    setProfileState(DEFAULT_PROFILE);
    setSettingsState(DEFAULT_SETTINGS);
    setPostsState([]);
  }, []);

  const avatarUrl = useMemo(
    () => profile.remoteAvatarUrl || getBlobUrl(profile.avatarBlob),
    [profile.remoteAvatarUrl, profile.avatarBlob, getBlobUrl]
  );

  return {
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
    resetAll,
  };
}
