import type { FeedPost, PostAspectRatio, SlideItem } from '../types/instagram';

export const ASPECT_RATIO_VALUES: Record<PostAspectRatio, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '1.91:1': 1.91,
};

export function getExportDimensions(ratio: PostAspectRatio): {
  width: number;
  height: number;
} {
  switch (ratio) {
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '3:4':
      return { width: 1080, height: 1440 };
    case '1.91:1':
      return { width: 1080, height: 566 };
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function createThumbnailBlob(
  img: HTMLImageElement,
  maxSide = 480
): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(img, 0, 0, w, h);
  return canvasToBlob(canvas, 'image/jpeg', 0.84);
}

export async function fileToSlideItem(file: File): Promise<SlideItem> {
  const img = await loadImageFromBlob(file);
  const thumbBlob = await createThumbnailBlob(img, 480);
  const needsDisplayCopy =
    Math.max(img.naturalWidth, img.naturalHeight) > 1440 || file.size > 600_000;
  const displayBlob = needsDisplayCopy
    ? await createThumbnailBlob(img, 1440)
    : undefined;
  return {
    id: generateId('slide'),
    blob: file,
    displayBlob,
    thumbBlob,
    width: img.naturalWidth,
    height: img.naturalHeight,
    filename: file.name,
  };
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality = 0.94
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal mengekspor gambar dari canvas'));
      },
      type,
      quality
    );
  });
}

export async function createPlaceholderPost(numberLabel: number): Promise<FeedPost> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    ['#18181b', '#27272a', '#a1a1aa'],
    ['#0f172a', '#1e293b', '#94a3b8'],
    ['#1c1917', '#292524', '#a8a29e'],
    ['#172554', '#1e3a8a', '#93c5fd'],
  ];
  const [c1, c2, accent] = palettes[(numberLabel - 1) % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle dashed border
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.setLineDash([20, 16]);
  ctx.strokeRect(64, 64, width - 128, height - 128);
  ctx.setLineDash([]);

  // Badge label
  ctx.fillStyle = accent;
  ctx.font = '600 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SIMULASI POST BARU', width / 2, height / 2 - 60);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 132px Inter, system-ui, sans-serif';
  ctx.fillText(`+${numberLabel}`, width / 2, height / 2 + 80);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '400 34px Inter, system-ui, sans-serif';
  ctx.fillText('Geser grid puzzle untuk cek posisi', width / 2, height / 2 + 165);

  const blob = await canvasToBlob(canvas, 'image/png');
  return {
    id: generateId('post'),
    slides: [
      {
        id: generateId('slide'),
        blob,
        width,
        height,
        filename: `simulasi-post-${numberLabel}.png`,
      },
    ],
    aspectRatio: '4:5',
    caption: `Simulasi post baru #${numberLabel} untuk mengecek pergeseran feed puzzle.`,
    likesCount: 0,
    isLiked: false,
    isSaved: false,
    createdAt: Date.now(),
    isPlaceholder: true,
  };
}

/**
 * Generates a realistic demo feed:
 * - Top 6 posts: A cohesive 3x2 editorial puzzle banner
 * - Next 1 post: A 4-slide seamless carousel
 * - Next 2 posts: Crisp individual editorial posts
 */
export async function createDemoFeed(): Promise<FeedPost[]> {
  const now = Date.now();
  const posts: FeedPost[] = [];

  // 1) Create a 3x2 puzzle master artwork (1620 x 1350 -> 3 cols x 2 rows of 540x675, scaled crisp)
  const puzzleW = 1620;
  const puzzleH = 1350;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = puzzleW;
  pCanvas.height = puzzleH;
  const pCtx = pCanvas.getContext('2d')!;

  const bgGrad = pCtx.createLinearGradient(0, 0, puzzleW, puzzleH);
  bgGrad.addColorStop(0, '#0f172a');
  bgGrad.addColorStop(0.5, '#1e1b4b');
  bgGrad.addColorStop(1, '#3b0764');
  pCtx.fillStyle = bgGrad;
  pCtx.fillRect(0, 0, puzzleW, puzzleH);

  // Decorative glowing orbs across tile boundaries
  const drawOrb = (x: number, y: number, r: number, color: string) => {
    const g = pCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.fillStyle = g;
    pCtx.beginPath();
    pCtx.arc(x, y, r, 0, Math.PI * 2);
    pCtx.fill();
  };
  drawOrb(420, 420, 460, 'rgba(236, 72, 153, 0.45)');
  drawOrb(1180, 920, 520, 'rgba(56, 189, 248, 0.42)');
  drawOrb(860, 580, 380, 'rgba(168, 85, 247, 0.38)');

  // Diagonal architectural lines crossing tiles
  pCtx.strokeStyle = 'rgba(255,255,255,0.16)';
  pCtx.lineWidth = 3;
  for (let i = -2; i < 8; i++) {
    pCtx.beginPath();
    pCtx.moveTo(i * 280, 0);
    pCtx.lineTo(i * 280 + 500, puzzleH);
    pCtx.stroke();
  }

  // Center editorial typography spanning the 3x2 grid
  pCtx.fillStyle = 'rgba(255,255,255,0.75)';
  pCtx.font = '600 36px Inter, system-ui, sans-serif';
  pCtx.textAlign = 'center';
  pCtx.fillText('CAMPAIGN 2026  •  PUZZLE FEED 3×2', puzzleW / 2, puzzleH / 2 - 120);

  pCtx.fillStyle = '#ffffff';
  pCtx.font = '700 144px Inter, system-ui, sans-serif';
  pCtx.fillText('VISUAL STORY', puzzleW / 2, puzzleH / 2 + 28);

  pCtx.fillStyle = 'rgba(255,255,255,0.8)';
  pCtx.font = '500 40px Inter, system-ui, sans-serif';
  pCtx.fillText('Coba toggle Grid 3:4 vs 1:1 atau klik "+ Simulasi Post Baru"', puzzleW / 2, puzzleH / 2 + 120);

  // Slice 3x2
  const groupId = generateId('puzzle');
  const tileW = puzzleW / 3;
  const tileH = puzzleH / 2;
  const totalTiles = 6;
  let idx = 0;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = tileW;
      tileCanvas.height = tileH;
      tileCanvas
        .getContext('2d')!
        .drawImage(pCanvas, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
      const blob = await canvasToBlob(tileCanvas, 'image/jpeg', 0.92);
      const uploadOrder = totalTiles - idx;
      posts.push({
        id: generateId('post'),
        slides: [
          {
            id: generateId('slide'),
            blob,
            width: tileW,
            height: tileH,
            filename: `demo-puzzle-r${r + 1}c${c + 1}.jpg`,
          },
        ],
        aspectRatio: '4:5',
        caption: `Bagian puzzle 3×2 (Baris ${r + 1}, Kolom ${c + 1}) — urutan upload #${uploadOrder} dari ${totalTiles}. #gridlayout #instagramdesign`,
        likesCount: 128 + idx * 19,
        isLiked: false,
        isSaved: false,
        createdAt: now - idx * 60_000,
        puzzleGroupId: groupId,
        uploadOrder,
      });
      idx++;
    }
  }

  // 2) Create a 4-slide seamless carousel
  const slideW = 640;
  const slideH = 800;
  const slideCount = 4;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = slideW * slideCount;
  cCanvas.height = slideH;
  const cCtx = cCanvas.getContext('2d')!;

  const cGrad = cCtx.createLinearGradient(0, 0, cCanvas.width, slideH);
  cGrad.addColorStop(0, '#fff7ed');
  cGrad.addColorStop(0.35, '#ffedd5');
  cGrad.addColorStop(0.7, '#fed7aa');
  cGrad.addColorStop(1, '#fdba74');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, cCanvas.width, slideH);

  // Continuous wave across all 4 slides
  cCtx.beginPath();
  cCtx.moveTo(0, 560);
  for (let x = 0; x <= cCanvas.width; x += 20) {
    const y = 520 + Math.sin(x / 180) * 90;
    cCtx.lineTo(x, y);
  }
  cCtx.lineTo(cCanvas.width, slideH);
  cCtx.lineTo(0, slideH);
  cCtx.closePath();
  cCtx.fillStyle = '#ea580c';
  cCtx.fill();

  const slideTitles = [
    ['SEAMLESS', 'CAROUSEL', 'Geser ke kiri →'],
    ['01 / GRID', 'RATIO 3:4', 'Cek area crop otomatis'],
    ['02 / SPLIT', 'PUZZLE 3×3', 'Download urutan upload'],
    ['03 / READY', 'TO POST', 'Simpan & bagikan ✨'],
  ];

  const carouselSlides: SlideItem[] = [];
  for (let s = 0; s < slideCount; s++) {
    const cx = s * slideW + slideW / 2;
    cCtx.fillStyle = '#9a3412';
    cCtx.font = '600 26px Inter, system-ui, sans-serif';
    cCtx.textAlign = 'center';
    cCtx.fillText(slideTitles[s][0], cx, 230);

    cCtx.fillStyle = '#431407';
    cCtx.font = '700 64px Inter, system-ui, sans-serif';
    cCtx.fillText(slideTitles[s][1], cx, 310);

    cCtx.fillStyle = '#ffffff';
    cCtx.font = '500 28px Inter, system-ui, sans-serif';
    cCtx.fillText(slideTitles[s][2], cx, 675);

    const sCanvas = document.createElement('canvas');
    sCanvas.width = slideW;
    sCanvas.height = slideH;
    sCanvas
      .getContext('2d')!
      .drawImage(cCanvas, s * slideW, 0, slideW, slideH, 0, 0, slideW, slideH);
    const blob = await canvasToBlob(sCanvas, 'image/jpeg', 0.92);
    carouselSlides.push({
      id: generateId('slide'),
      blob,
      width: slideW,
      height: slideH,
      filename: `demo-carousel-slide-0${s + 1}.jpg`,
    });
  }

  posts.push({
    id: generateId('post'),
    slides: carouselSlides,
    aspectRatio: '4:5',
    caption:
      'Contoh Seamless Carousel 4 slide! Klik panah kanan/kiri atau tekan tombol arrow keyboard untuk cek sambungan antar slide secara penuh.',
    likesCount: 412,
    isLiked: true,
    isSaved: false,
    createdAt: now - 7 * 60_000,
  });

  // 3) Two individual aesthetic posts to round out a 3x3 grid
  const singles = [
    { title: 'MINIMAL', sub: 'Typography Study 01', bg1: '#052e16', bg2: '#14532d', accent: '#86efac' },
    { title: 'MONOCHROME', sub: 'Editorial Frame 02', bg1: '#18181b', bg2: '#3f3f46', accent: '#e4e4e7' },
  ];

  for (let i = 0; i < singles.length; i++) {
    const item = singles[i];
    const sc = document.createElement('canvas');
    sc.width = 640;
    sc.height = 800;
    const sCtx = sc.getContext('2d')!;
    const g = sCtx.createLinearGradient(0, 0, 640, 800);
    g.addColorStop(0, item.bg1);
    g.addColorStop(1, item.bg2);
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 640, 800);

    sCtx.strokeStyle = 'rgba(255,255,255,0.2)';
    sCtx.lineWidth = 2;
    sCtx.strokeRect(48, 48, 544, 704);

    sCtx.fillStyle = item.accent;
    sCtx.font = '600 24px Inter, system-ui, sans-serif';
    sCtx.textAlign = 'center';
    sCtx.fillText(item.sub, 320, 355);

    sCtx.fillStyle = '#ffffff';
    sCtx.font = '700 58px Inter, system-ui, sans-serif';
    sCtx.fillText(item.title, 320, 430);

    const blob = await canvasToBlob(sc, 'image/jpeg', 0.92);
    posts.push({
      id: generateId('post'),
      slides: [
        {
          id: generateId('slide'),
          blob,
          width: 640,
          height: 800,
          filename: `demo-single-${i + 1}.jpg`,
        },
      ],
      aspectRatio: '4:5',
      caption: `${item.title} — ${item.sub}. Drag & drop tile di grid untuk mengatur urutan feed.`,
      likesCount: 256 + i * 73,
      isLiked: false,
      isSaved: i === 0,
      createdAt: now - (8 + i) * 60_000,
    });
  }

  return posts;
}
