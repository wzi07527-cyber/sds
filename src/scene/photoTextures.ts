import * as THREE from 'three';
import { PhotoMemoryItem } from '../types/christmas';

export const DEFAULT_MEMORIES: PhotoMemoryItem[] = [
  { id: 'mem-01', title: '雪夜林间木屋', dateLabel: '2025.12.24', location: '阿尔卑斯北麓' },
  { id: 'mem-02', title: '壁炉旁的肉桂热可可', dateLabel: '2025.12.25', location: '冬日书房' },
  { id: 'mem-03', title: '翡翠极光与冰湖', dateLabel: '2025.12.18', location: '特罗姆瑟' },
  { id: 'mem-04', title: '煤气灯下的初雪石阶', dateLabel: '2025.12.12', location: '布拉格老城' },
  { id: 'mem-05', title: '穿过松林的冬夜列车', dateLabel: '2025.12.20', location: '伯尔尼纳高地' },
  { id: 'mem-06', title: '金色烛台与冷杉花环', dateLabel: '2025.12.24', location: '温暖长桌' },
  { id: 'mem-07', title: '天文台屋顶的流星雨', dateLabel: '2025.12.14', location: '双子座极大夜' },
  { id: 'mem-08', title: '结霜的红浆果松枝', dateLabel: '2025.12.08', location: '植物温室' },
  { id: 'mem-09', title: '街角烘焙坊的暖黄橱窗', dateLabel: '2025.12.21', location: '旧街第十二号' },
  { id: 'mem-10', title: '雾凇与晨曦金光', dateLabel: '2025.12.19', location: '长白雪岭' },
  { id: 'mem-11', title: '爵士黑胶与冬夜微醺', dateLabel: '2025.12.26', location: '唱片角' },
  { id: 'mem-12', title: '冰封港湾的灯塔微光', dateLabel: '2025.12.22', location: '北海岸线' },
  { id: 'mem-13', title: '玻璃雪球里的微型村落', dateLabel: '2025.12.25', location: '礼物盒中' },
  { id: 'mem-14', title: '雪橇铃铛与月色原野', dateLabel: '2025.12.23', location: '北境森林' },
  { id: 'mem-15', title: '落地窗外的城市灯海', dateLabel: '2025.12.31', location: '跨年零点' },
  { id: 'mem-16', title: '冬至清晨的松果茶席', dateLabel: '2025.12.21', location: '静谧茶室' },
];

type PainterFn = (ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) => void;

function seededRandom(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count = 48) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.65;
    const r = 0.6 + rand() * 1.6;
    const alpha = 0.25 + rand() * 0.7;
    ctx.fillStyle = `rgba(255, 248, 230, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPineSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  width: number,
  color: string
) {
  ctx.fillStyle = color;
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const ty = baseY - (t / tiers) * height * 0.72;
    const th = height * (0.45 - t * 0.05);
    const tw = width * (1 - t * 0.2);
    ctx.beginPath();
    ctx.moveTo(cx, ty - th);
    ctx.lineTo(cx - tw * 0.5, ty);
    ctx.lineTo(cx + tw * 0.5, ty);
    ctx.closePath();
    ctx.fill();
  }
}

const PAINTERS: PainterFn[] = [
  // 0: Alpine cabin in snowy forest
  (ctx, w, h, seed) => {
    const rand = seededRandom(seed);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1829');
    sky.addColorStop(0.65, '#1c3654');
    sky.addColorStop(1, '#314f6e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, w, h, rand, 65);

    // Moon
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.22, 22, 0, Math.PI * 2);
    ctx.fill();

    // Distant pines
    for (let i = 0; i < 9; i++) {
      drawPineSilhouette(ctx, (i / 8) * w, h * 0.76, 95 + rand() * 60, 58, '#102235');
    }

    // Snow hill
    ctx.fillStyle = '#dce6f2';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.75);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Cabin
    const cx = w * 0.5;
    const cy = h * 0.72;
    ctx.fillStyle = '#3b2418';
    ctx.fillRect(cx - 58, cy - 48, 116, 52);
    // Snowy roof
    ctx.fillStyle = '#eef4fa';
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 46);
    ctx.lineTo(cx, cy - 95);
    ctx.lineTo(cx + 72, cy - 46);
    ctx.closePath();
    ctx.fill();
    // Warm glowing windows
    const glow = ctx.createRadialGradient(cx, cy - 22, 4, cx, cy - 22, 75);
    glow.addColorStop(0, 'rgba(255, 200, 100, 0.55)');
    glow.addColorStop(1, 'rgba(255, 180, 70, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 90, cy - 80, 180, 120);
    ctx.fillStyle = '#ffcf70';
    ctx.fillRect(cx - 34, cy - 34, 22, 20);
    ctx.fillRect(cx + 12, cy - 34, 22, 20);
  },

  // 1: Warm hearth & cocoa glow
  (ctx, w, h, seed) => {
    const rand = seededRandom(seed);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.55, w * 0.7);
    bg.addColorStop(0, '#78321c');
    bg.addColorStop(0.55, '#3b1812');
    bg.addColorStop(1, '#180b0b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fireplace arch
    ctx.fillStyle = '#1d0d0b';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.62, 110, Math.PI, 0);
    ctx.lineTo(w * 0.5 + 110, h * 0.85);
    ctx.lineTo(w * 0.5 - 110, h * 0.85);
    ctx.closePath();
    ctx.fill();

    // Embers & flames
    for (let i = 0; i < 18; i++) {
      const fx = w * 0.5 + (rand() - 0.5) * 110;
      const fy = h * 0.72 - rand() * 65;
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(rand() * 90)}, 50, ${(0.45 + rand() * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 8 + rand() * 14, 18 + rand() * 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden table + ceramic mug
    ctx.fillStyle = '#29150f';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#e8dfd1';
    ctx.fillRect(w * 0.64, h * 0.68, 46, 52);
    ctx.strokeStyle = '#e8dfd1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w * 0.64 + 46, h * 0.68 + 26, 13, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    // Steam wisps
    ctx.strokeStyle = 'rgba(255, 244, 230, 0.35)';
    ctx.lineWidth = 3;
    for (let s = 0; s < 3; s++) {
      ctx.beginPath();
      const sx = w * 0.66 + s * 11;
      ctx.moveTo(sx, h * 0.65);
      ctx.bezierCurveTo(sx - 10, h * 0.58, sx + 12, h * 0.52, sx, h * 0.44);
      ctx.stroke();
    }
  },

  // 2: Emerald aurora over frozen lake
  (ctx, w, h, seed) => {
    const rand = seededRandom(seed);
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#040a12');
    sky.addColorStop(1, '#0d2233');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, w, h, rand, 70);

    // Aurora curtains
    for (let i = 0; i < 6; i++) {
      const grad = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.58);
      grad.addColorStop(0, 'rgba(72, 224, 165, 0)');
      grad.addColorStop(0.45, i % 2 === 0 ? 'rgba(79, 214, 155, 0.42)' : 'rgba(130, 230, 200, 0.28)');
      grad.addColorStop(1, 'rgba(30, 90, 110, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.48);
      ctx.bezierCurveTo(w * 0.28, h * (0.1 + i * 0.04), w * 0.68, h * (0.52 - i * 0.03), w, h * 0.24);
      ctx.lineTo(w, h * 0.62);
      ctx.lineTo(0, h * 0.62);
      ctx.closePath();
      ctx.fill();
    }

    // Frozen lake reflection
    const lake = ctx.createLinearGradient(0, h * 0.62, 0, h);
    lake.addColorStop(0, '#102b3a');
    lake.addColorStop(1, '#081521');
    ctx.fillStyle = lake;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // Mountain ridge
    ctx.fillStyle = '#091520';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w * 0.25, h * 0.48);
    ctx.lineTo(w * 0.52, h * 0.58);
    ctx.lineTo(w * 0.8, h * 0.44);
    ctx.lineTo(w, h * 0.62);
    ctx.closePath();
    ctx.fill();
  },

  // 3: Golden bokeh garlands & pine branches
  (ctx, w, h, seed) => {
    const rand = seededRandom(seed);
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0c231c');
    bg.addColorStop(1, '#1a382e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Bokeh circles
    for (let i = 0; i < 42; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 10 + rand() * 34;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const warm = rand() > 0.25;
      g.addColorStop(0, warm ? 'rgba(255, 224, 150, 0.72)' : 'rgba(220, 90, 95, 0.55)');
      g.addColorStop(0.6, warm ? 'rgba(229, 193, 123, 0.22)' : 'rgba(180, 50, 60, 0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp pine needles foreground
    ctx.strokeStyle = '#091a14';
    ctx.lineWidth = 4;
    for (let b = 0; b < 5; b++) {
      const y0 = b * 80 + 20;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.quadraticCurveTo(w * 0.4, y0 + 35, w * 0.85, y0 - 15);
      ctx.stroke();
    }
  },
];

function createGalleryCardCanvas(
  drawContent: (ctx: CanvasRenderingContext2D, ix: number, iy: number, iw: number, ih: number) => void,
  title: string,
  dateLabel: string,
  location: string
): HTMLCanvasElement {
  const cw = 512;
  const ch = 640;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  // Archival museum ivory mat paper
  const paper = ctx.createLinearGradient(0, 0, cw, ch);
  paper.addColorStop(0, '#f7f2e8');
  paper.addColorStop(1, '#ebe2d1');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, cw, ch);

  // Subtle inner gold hairline around photo window
  const pad = 34;
  const iw = cw - pad * 2;
  const ih = 456;
  ctx.strokeStyle = 'rgba(175, 140, 82, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad - 4, pad - 4, iw + 8, ih + 8);

  // Clip photo region & paint scene
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, iw, ih);
  ctx.clip();
  ctx.translate(pad, pad);
  drawContent(ctx, 0, 0, iw, ih);
  ctx.restore();

  // Subtle vignette over photo
  const vig = ctx.createRadialGradient(cw / 2, pad + ih / 2, iw * 0.25, cw / 2, pad + ih / 2, iw * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,10,14,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(pad, pad, iw, ih);

  // Typography footer on mat board
  ctx.fillStyle = '#221f1a';
  ctx.font = '600 24px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText(title, pad, pad + ih + 26, iw);

  ctx.fillStyle = '#6f6556';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(`${dateLabel}  ·  ${location}`, pad, pad + ih + 64, iw);

  return canvas;
}

export function createProceduralPhotoTexture(
  memory: PhotoMemoryItem,
  index: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const painter = PAINTERS[index % PAINTERS.length];
  const canvas = createGalleryCardCanvas(
    (ctx, _x, _y, iw, ih) => {
      painter(ctx, iw, ih, (index + 1) * 137);
      // Add gentle falling snow specks on every painting
      const rand = seededRandom((index + 3) * 29);
      for (let s = 0; s < 35; s++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.25 + rand() * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(rand() * iw, rand() * ih, 1 + rand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    memory.title,
    memory.dateLabel,
    memory.location
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export async function createUploadedPhotoTexture(
  file: File,
  maxAnisotropy: number
): Promise<{ texture: THREE.CanvasTexture; memory: PhotoMemoryItem }> {
  const bitmap = await createImageBitmap(file);
  const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 18) || '冬日记忆';
  const today = new Date();
  const dateLabel = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;

  const canvas = createGalleryCardCanvas(
    (ctx, _x, _y, iw, ih) => {
      // Center-crop cover fit
      const imgAspect = bitmap.width / bitmap.height;
      const boxAspect = iw / ih;
      let sx = 0;
      let sy = 0;
      let sw = bitmap.width;
      let sh = bitmap.height;
      if (imgAspect > boxAspect) {
        sw = bitmap.height * boxAspect;
        sx = (bitmap.width - sw) * 0.5;
      } else {
        sh = bitmap.width / boxAspect;
        sy = (bitmap.height - sh) * 0.5;
      }
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, iw, ih);
    },
    cleanName,
    dateLabel,
    '个人珍藏'
  );
  bitmap.close();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  return {
    texture,
    memory: {
      id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanName,
      dateLabel,
      location: '个人珍藏',
      isUserUpload: true,
    },
  };
}
