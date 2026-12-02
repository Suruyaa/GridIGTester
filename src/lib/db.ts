import { openDB, type IDBPDatabase } from 'idb';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  type AppSettings,
  type FeedPost,
  type ProfileData,
} from '../types/instagram';

const DB_NAME = 'ig-gridlab-db';
const DB_VERSION = 1;
const STORE_NAME = 'state';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

export interface PersistedState {
  profile: ProfileData;
  settings: AppSettings;
  posts: FeedPost[];
}

export async function loadPersistedState(): Promise<{
  state: PersistedState;
  storageAvailable: boolean;
}> {
  try {
    const db = await getDb();
    const [profile, settings, posts] = await Promise.all([
      db.get(STORE_NAME, 'profile') as Promise<ProfileData | undefined>,
      db.get(STORE_NAME, 'settings') as Promise<AppSettings | undefined>,
      db.get(STORE_NAME, 'posts') as Promise<FeedPost[] | undefined>,
    ]);

    return {
      state: {
        profile: profile ?? DEFAULT_PROFILE,
        settings: settings ?? DEFAULT_SETTINGS,
        posts: Array.isArray(posts) ? posts : [],
      },
      storageAvailable: true,
    };
  } catch {
    return {
      state: {
        profile: DEFAULT_PROFILE,
        settings: DEFAULT_SETTINGS,
        posts: [],
      },
      storageAvailable: false,
    };
  }
}

export async function saveProfile(profile: ProfileData): Promise<boolean> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, profile, 'profile');
    return true;
  } catch {
    return false;
  }
}

export async function saveSettings(settings: AppSettings): Promise<boolean> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, settings, 'settings');
    return true;
  } catch {
    return false;
  }
}

export async function savePosts(posts: FeedPost[]): Promise<boolean> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, posts, 'posts');
    return true;
  } catch {
    return false;
  }
}

export async function clearAllStorage(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear(STORE_NAME);
  } catch {
    // Ignore storage errors on clear
  }
}
