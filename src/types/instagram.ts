export type GridRatio = '3:4' | '1:1';
export type PostAspectRatio = '1:1' | '4:5' | '3:4' | '1.91:1';
export type ThemeMode = 'light' | 'dark';

export interface ProfileData {
  username: string;
  displayName: string;
  bio: string;
  website: string;
  followersCount: string;
  followingCount: string;
  isVerified: boolean;
  avatarBlob: Blob | null;
  remoteAvatarUrl?: string | null;
}

export interface SlideItem {
  id: string;
  blob: Blob | null;
  displayBlob?: Blob;
  thumbBlob?: Blob;
  remoteUrl?: string;
  remoteThumbUrl?: string;
  width: number;
  height: number;
  filename: string;
}

export interface PostComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface FeedPost {
  id: string;
  slides: SlideItem[];
  aspectRatio: PostAspectRatio;
  caption: string;
  comments?: PostComment[];
  likesCount: number;
  isLiked: boolean;
  isSaved: boolean;
  createdAt: number;
  puzzleGroupId?: string;
  uploadOrder?: number;
  isPlaceholder?: boolean;
}

export interface AppSettings {
  gridRatio: GridRatio;
  theme: ThemeMode;
  showUploadOrder: boolean;
}

export interface CropTransform {
  zoom: number;    // 1.0 to 3.0
  offsetX: number; // -0.5 to 0.5 (fraction of overflow or canvas)
  offsetY: number; // -0.5 to 0.5
}

export interface PuzzleSliceResult {
  blob: Blob;
  width: number;
  height: number;
  row: number;         // 1-based from top
  col: number;         // 1-based from left
  uploadOrder: number; // 1 = first to upload (bottom-right), N = last to upload (top-left)
  filename: string;
}

export interface CarouselSliceResult {
  blob: Blob;
  width: number;
  height: number;
  slideIndex: number; // 1-based from left
  filename: string;
}

export const DEFAULT_PROFILE: ProfileData = {
  username: 'studio.kreatif',
  displayName: 'Studio Kreatif Digital',
  bio: 'Visual designer & content creator\nTesting Instagram grid, puzzle & seamless carousel layout',
  website: 'studiokreatif.id',
  followersCount: '12,4rb',
  followingCount: '384',
  isVerified: true,
  avatarBlob: null,
};

export const DEFAULT_SETTINGS: AppSettings = {
  gridRatio: '3:4',
  theme: 'light',
  showUploadOrder: false,
};
