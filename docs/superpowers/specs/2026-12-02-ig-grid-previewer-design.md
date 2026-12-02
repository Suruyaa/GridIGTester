# Instagram Feed & Puzzle Previewer — Design Spec

**Date:** 2026-12-02
**Project Directory:** `d:\Format Instagram`
**Target Deployment:** `cloud.uym.ac.id` (Node.js runtime serving built Vite static bundle)

---

## 1. Overview & Goals

A 100% client-side web application for creators and social media managers to preview, arrange, split, and export Instagram posts—supporting single images, seamless multi-slide carousels, and multi-row puzzle grids (`3×1`, `3×2`, `3×3`, `3×4`, `3×5`, `3×6`, and custom `3×N`).

### Core Goals
1. **Accurate Instagram Web Simulation:** Replicate Instagram Web's profile grid (with live toggle between the new `3:4` portrait grid and classic `1:1` square grid), dark/light themes, editable mock profile, and Instagram Web post detail modal when clicking any tile.
2. **Dual Workflow (Upload Individual + Auto-Split & Export):** Support both uploading pre-sliced files (from Figma/Canva/Photoshop) and uploading a single large/panoramic image to auto-split into puzzle tiles or seamless carousel slides, preview them immediately in the feed, and export as an ordered ZIP.
3. **Shift & Reorder Testing:** Support drag-and-drop reordering and "+ Simulasi Post Baru" (inserting a post at index 0) to verify how a puzzle shifts when new content is posted.
4. **Local Persistence:** Store images as `Blob`s and state in browser `IndexedDB` so drafts survive page reloads without needing a backend or login.

---

## 2. Tech Stack & Architecture

- **Framework:** Vite + React 19 + TypeScript
- **Styling:** Tailwind CSS v4 (with CSS custom properties for crisp Instagram Light/Dark palettes)
- **Icons:** `lucide-react`
- **Drag & Drop:** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- **Export ZIP:** `jszip`
- **Local Persistence:** `idb` (lightweight IndexedDB wrapper)
- **Production Serving (for `cloud.uym.ac.id` Node.js):** Lightweight zero-config Node static server (`server.mjs` using built-in `http` + `fs`, reading `process.env.PORT || 3000` and binding `0.0.0.0`, serving `dist/` with SPA fallback) invoked by `npm start`.

### Module Boundaries
Each module has a single, clear responsibility:

```
src/
├── types/
│   └── instagram.ts          # Data models (ProfileData, FeedPost, SlideImage, SplitConfig, AppSettings)
├── lib/
│   ├── db.ts                 # IndexedDB persistence (save/load profile, settings, posts with Blob images)
│   ├── imageSplitter.ts      # Pure HTML5 Canvas slicing for Puzzle (3×N) and Seamless Carousel (N slides)
│   ├── zipExporter.ts        # JSZip bundling with Instagram upload-order naming (bottom-right → top-left)
│   └── imageUtils.ts         # File reading, object URL management, aspect ratio math, placeholder generator
├── hooks/
│   ├── useInstagramStore.ts  # Central state + IndexedDB sync + object URL lifecycle cleanup
│   └── useTheme.ts           # Light / Dark mode toggle synced with document class & IndexedDB
├── components/
│   ├── TopControlBar.tsx     # Grid ratio toggle (3:4 / 1:1), primary actions, upload-order overlay toggle, theme toggle
│   ├── ProfileHeader.tsx     # Instagram Web profile header (avatar, username, verified, stats, bio, Edit Profile trigger)
│   ├── EditProfileModal.tsx  # Modal to edit mock avatar, username, display name, bio, followers/following, verified badge
│   ├── FeedGrid.tsx          # 3-column sortable grid (@dnd-kit) with 3:4 / 1:1 ratio, carousel badge, upload-order badge
│   ├── PostDetailModal.tsx   # Instagram Web post viewer modal (left: full image/carousel with swipe/arrows; right: header, editable caption, interactive actions, slide manager, download/delete; outer prev/next post arrows)
│   ├── UploadPostModal.tsx   # Upload single photo or multi-slide carousel (with slide reordering & ratio selector)
│   └── AutoSplitModal.tsx    # Interactive Puzzle (3×1..3×6, custom 3×N) & Seamless Carousel (2..10 slides) splitter with pan/zoom crop, live grid lines, "Masukkan ke Feed", and "Download ZIP"
├── App.tsx                   # Top-level layout & modal orchestration
├── main.tsx                  # Entry point
└── index.css                 # Tailwind + Instagram Web design tokens (light & dark)
```

---

## 3. Data Model

```ts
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
}

export interface SlideItem {
  id: string;
  blob: Blob;
  width: number;
  height: number;
  filename: string;
}

export interface FeedPost {
  id: string;
  slides: SlideItem[];          // 1 slide = single post; 2..10 slides = carousel
  aspectRatio: PostAspectRatio; // Displayed ratio inside PostDetailModal
  caption: string;
  likesCount: number;
  isLiked: boolean;
  isSaved: boolean;
  createdAt: number;
  puzzleGroupId?: string;       // Optional group tag for auto-split puzzles
  uploadOrder?: number;         // 1 = first to upload (bottom-right), N = last to upload (top-left)
  isPlaceholder?: boolean;      // True for "+ Simulasi Post Baru" dummy tiles
}

export interface AppSettings {
  gridRatio: GridRatio;
  theme: ThemeMode;
  showUploadOrder: boolean;     // Overlay upload sequence badges on grid tiles
}
```

### Object URL Memory Management
- `FeedPost.slides[i].blob` is stored in IndexedDB (`blobs` or directly inside structured-clone `posts` store).
- In memory, a lightweight `Map<string, string>` caches `URL.createObjectURL(blob)` per `slide.id` and revokes URLs when posts/slides are deleted or cleared, preventing memory leaks.

---

## 4. Key Feature Specifications

### 4.1 Profile Grid (`FeedGrid`)
- Strict 3-column grid (`grid-cols-3`, `gap-[3px]` matching Instagram Web).
- Tile container aspect ratio switches seamlessly between `aspect-[3/4]` (new IG grid) and `aspect-square` (`1:1` classic IG grid) using `object-cover`.
- **Drag-and-Drop:** `@dnd-kit/sortable` with `rectSortingStrategy`. Dragging a tile reorders `posts` array and persists immediately.
- **Overlays & Indicators:**
  - Top-right: Carousel stack icon if `slides.length > 1`.
  - Top-left (optional, toggled via TopControlBar): Upload order badge (e.g., `#1`, `#2`, ... where `#1` is the bottom-right post of a puzzle, or overall upload sequence from bottom-right to top-left).
  - Hover state (desktop): Semi-transparent dark scrim showing heart + likes count and quick-delete button (matching Instagram Web hover).
- **"+ Simulasi Post Baru":** Inserts a crisp numbered placeholder post (generated on-the-fly via canvas as a clean PNG blob) at index `0` so the user immediately sees every puzzle row shift right by 1 column.

### 4.2 Auto-Split & Export (`AutoSplitModal`)
Two tabs inside the modal:
1. **Puzzle Grid (`3 × Rows`)**:
   - Presets: `3×1`, `3×2`, `3×3`, `3×4`, `3×5`, `3×6`, plus custom rows (`1–10`).
   - Tile aspect ratio selector: `1:1 (1080×1080)`, `4:5 (1080×1350)`, `3:4 (1080×1440)`.
   - Optional **Grid Gap Compensation** toggle (accounts for the small visual gap between Instagram grid cells so diagonal lines align smoothly across tiles).
   - Interactive preview canvas with drag-to-pan and zoom slider (`100%–300%`) plus crisp cut-line overlay and upload-order numbers (`#1` bottom-right → `#N` top-left).
   - **Action 1 — Masukkan ke Feed:** Slices image on `<canvas>` into `3 * rows` PNG/JPEG blobs, creates `FeedPost` entries with `uploadOrder` (`1` = bottom-right, `3*rows` = top-left), and prepends them to the feed in exact visual order (top-left at index `0`).
   - **Action 2 — Download ZIP:** Generates `puzzle-3x3.zip` with files named in **Instagram upload order** (`01_upload-pertama_baris3-kolom3.png` ... `09_upload-terakhir_baris1-kolom1.png`) plus a `README-urutan-upload.txt`.
2. **Seamless Carousel (`2–10 Slides`)**:
   - Slide count selector (`2` to `10`).
   - Slide aspect ratio selector: `1:1 (1080×1080)`, `4:5 (1080×1350)`, `3:4 (1080×1440)`.
   - Interactive preview with pan/zoom and vertical cut-line guides between slides.
   - **Action 1 — Masukkan ke Feed:** Creates a single Carousel `FeedPost` containing all sliced slides in left-to-right order and prepends it to the feed.
   - **Action 2 — Download ZIP:** Generates `carousel-N-slides.zip` (`slide-01.png` ... `slide-NN.png`).

### 4.3 Individual Post / Carousel Upload (`UploadPostModal`)
- Drag-and-drop or file picker accepting 1 to 10 images (JPG, PNG, WebP).
- Preview selected images as thumbnails with ability to reorder slides, remove a slide, add more slides, choose display aspect ratio (`1:1`, `4:5`, `3:4`, `1.91:1`), and write an optional caption.
- Option to insert as **1 Carousel Post** (if >1 image) or **Multiple Separate Posts** (e.g., if user already exported 9 pre-sliced puzzle tiles from Figma/Canva and wants to drop them straight into the grid in one go!).

### 4.4 Instagram Web Post Detail Modal (`PostDetailModal`)
Triggered when clicking any tile in the grid:
- Centered desktop split-pane modal (`max-w-[1000px]`), responsive stacked layout on mobile.
- **Left Pane (Media Viewer):**
  - Renders current slide in its chosen `aspectRatio` (or natural aspect fit) on a clean black/dark media backdrop.
  - For carousels: Left/Right chevron buttons, dot pagination indicators at bottom, smooth horizontal transition, touch swipe support, and `ArrowLeft` / `ArrowRight` keyboard navigation.
  - Slide counter pill (`1 / 5`) in top-right corner.
- **Right Pane (Instagram Web Sidebar):**
  - Header: Avatar, username, verified badge, and `...` menu (Download current post/slides, Delete post).
  - Caption area: Profile avatar + username + editable caption (click to edit inline, auto-saves).
  - Carousel slide strip (if multi-slide): Quick thumbnail jumper & ability to add/remove/reorder slides.
  - Action bar: Interactive Like (heart toggles & increments likes), Comment icon, Share icon, Save (bookmark toggles).
  - Likes count & relative timestamp ("Baru saja").
- **Outer Modal Navigation:** Left/Right arrows outside the modal (and `Escape` to close) to browse between posts in the feed seamlessly.

### 4.5 Error Handling & Edge Cases
- **Large images:** Downscale or cap canvas export resolution cleanly (e.g., `1080px` width per tile/slide—Instagram's native max width) so browser canvas memory never crashes even with 4K/8K uploads.
- **Empty state:** Clean onboarding empty state in the grid with quick buttons ("Upload Post / Carousel" and "Buat Puzzle 3×3") and a "Load Demo Feed" button so the user can test immediately.
- **IndexedDB failure fallback:** If IndexedDB is unavailable (e.g., strict private browsing), gracefully fall back to in-memory state with a subtle non-blocking banner.

---

## 5. Verification Plan

1. **Build & Typecheck:** `npm run build` and `npx tsc --noEmit` succeed with zero errors.
2. **Node.js Server Smoke Test:** Run `npm start` (`node server.mjs`) and verify the built app serves properly on `http://localhost:3000`.
3. **Interactive Browser Verification:**
   - Test empty state & Load Demo Feed.
   - Test Grid Ratio toggle (`3:4` vs `1:1`) and Dark/Light mode toggle.
   - Test Auto-Split Puzzle (`3×3`) → Masukkan ke Feed + Download ZIP.
   - Test Auto-Split Seamless Carousel (`4 slides`) → Masukkan ke Feed.
   - Test clicking a grid post → Instagram Web Post Detail Modal (carousel arrows, caption edit, like/save, prev/next post).
   - Test "+ Simulasi Post Baru" to verify puzzle shift behavior.
   - Test page reload to verify IndexedDB persistence.
