import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    clamp?: boolean;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (options.srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (options.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper so street looks consistently crafted
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  snowFlake: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  cafeAwningMap: THREE.CanvasTexture;
  bookAwningMap: THREE.CanvasTexture;
  gelatoAwningMap: THREE.CanvasTexture;
  cafeMenuMap: THREE.CanvasTexture;
  busMapTexture: THREE.CanvasTexture;
  plateMap: THREE.CanvasTexture;
  buildingFacades: {
    limestone: { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture };
    brick: { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture };
    curtain: { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture };
    deco: { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture };
    slate: { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  };
  signs: Record<string, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeAsphaltTextures(anisotropy: number) {
  const size = 512;
  const rand = seededRand(42);
  const [cMap, ctxM] = createCanvas(size, size);
  const [cBump, ctxB] = createCanvas(size, size);
  const [cRough, ctxR] = createCanvas(size, size);

  ctxM.fillStyle = '#26292e';
  ctxM.fillRect(0, 0, size, size);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, size, size);

  // Subtle tire wear bands
  for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * (size / 4);
    const g = ctxM.createLinearGradient(cx - 45, 0, cx + 45, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(18,20,24,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctxM.fillStyle = g;
    ctxM.fillRect(0, 0, size, size);

    const gr = ctxR.createLinearGradient(cx - 42, 0, cx + 42, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(95,95,95,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctxR.fillStyle = gr;
    ctxR.fillRect(0, 0, size, size);
  }

  // Fine mineral aggregate noise
  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 28 + Math.floor(rand() * 34);
    const s = 1 + rand() * 2;
    ctxM.fillStyle = `rgba(${v},${v + 1},${v + 3},0.36)`;
    ctxM.fillRect(x, y, s, s);

    const bv = 95 + Math.floor(rand() * 75);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, y, s, s);
  }

  // Organic puddle masks in roughness map (dark = smoother/mirror-like when wet)
  for (let i = 0; i < 9; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 40 + rand() * 85;
    const ry = 55 + rand() * 110;
    ctxR.save();
    ctxR.translate(px, py);
    ctxR.scale(1, ry / rx);
    const pg = ctxR.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    pg.addColorStop(0, 'rgba(22,22,22,0.85)');
    pg.addColorStop(0.65, 'rgba(42,42,42,0.45)');
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    ctxR.fillStyle = pg;
    ctxR.beginPath();
    ctxR.arc(0, 0, rx, 0, Math.PI * 2);
    ctxR.fill();
    ctxR.restore();
  }

  // Subtle hair cracks
  ctxM.strokeStyle = 'rgba(12,13,15,0.45)';
  ctxM.lineWidth = 1.2;
  ctxB.strokeStyle = 'rgba(30,30,30,0.7)';
  ctxB.lineWidth = 1.5;
  for (let c = 0; c < 4; c++) {
    let x = rand() * size;
    let y = rand() * size;
    ctxM.beginPath();
    ctxB.beginPath();
    ctxM.moveTo(x, y);
    ctxB.moveTo(x, y);
    for (let step = 0; step < 12; step++) {
      x += (rand() - 0.5) * 32;
      y += rand() * 24;
      ctxM.lineTo(x, y);
      ctxB.lineTo(x, y);
    }
    ctxM.stroke();
    ctxB.stroke();
  }

  return {
    asphaltMap: finalizeTexture(cMap, anisotropy, { srgb: true, repeatX: 2, repeatY: 18 }),
    asphaltBump: finalizeTexture(cBump, anisotropy, { repeatX: 2, repeatY: 18 }),
    asphaltRoughness: finalizeTexture(cRough, anisotropy, { repeatX: 2, repeatY: 18 }),
  };
}

function makeSidewalkTextures(anisotropy: number) {
  const size = 512;
  const rand = seededRand(99);
  const [cMap, ctxM] = createCanvas(size, size);
  const [cBump, ctxB] = createCanvas(size, size);

  ctxM.fillStyle = '#9b968e';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#c8c8c8';
  ctxB.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = 148 + Math.floor((rand() - 0.5) * 18);
      const warm = Math.floor((rand() - 0.4) * 8);
      ctxM.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.6)},${shade - Math.floor(warm * 0.3)})`;
      ctxM.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);

      const bv = 195 + Math.floor((rand() - 0.5) * 16);
      ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxB.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }

  // Fine grain speckle
  for (let i = 0; i < 8000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = 0.06 + rand() * 0.08;
    ctxM.fillStyle = rand() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(40,38,34,${a})`;
    ctxM.fillRect(x, y, 2, 2);
  }

  // Joint grooves
  ctxM.strokeStyle = 'rgba(55,52,48,0.65)';
  ctxM.lineWidth = 4;
  ctxB.strokeStyle = '#383838';
  ctxB.lineWidth = 5;
  for (let i = 0; i <= cols; i++) {
    ctxM.beginPath();
    ctxM.moveTo(i * cw, 0);
    ctxM.lineTo(i * cw, size);
    ctxM.stroke();
    ctxB.beginPath();
    ctxB.moveTo(i * cw, 0);
    ctxB.lineTo(i * cw, size);
    ctxB.stroke();
  }
  for (let i = 0; i <= rows; i++) {
    ctxM.beginPath();
    ctxM.moveTo(0, i * rh);
    ctxM.lineTo(size, i * rh);
    ctxM.stroke();
    ctxB.beginPath();
    ctxB.moveTo(0, i * rh);
    ctxB.lineTo(size, i * rh);
    ctxB.stroke();
  }

  return {
    sidewalkMap: finalizeTexture(cMap, anisotropy, { srgb: true, repeatX: 3, repeatY: 42 }),
    sidewalkBump: finalizeTexture(cBump, anisotropy, { repeatX: 3, repeatY: 42 }),
  };
}

function makeContactShadowTexture(anisotropy: number) {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, 'rgba(6,8,12,0.82)');
  g.addColorStop(0.55, 'rgba(6,8,12,0.38)');
  g.addColorStop(1, 'rgba(6,8,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeSoftGlowTexture(anisotropy: number) {
  const size = 128;
  const [c, ctx] = createCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,245,220,1.0)');
  g.addColorStop(0.28, 'rgba(255,224,165,0.55)');
  g.addColorStop(0.65, 'rgba(255,200,120,0.12)');
  g.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeSnowTexture(anisotropy: number) {
  const size = 64;
  const [c, ctx] = createCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(235,244,255,0.65)');
  g.addColorStop(1, 'rgba(220,235,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeMarbleTexture(anisotropy: number) {
  const size = 256;
  const rand = seededRand(123);
  const [c, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = `rgba(130,128,125,${0.08 + rand() * 0.12})`;
    ctx.lineWidth = 1 + rand() * 2.5;
    ctx.beginPath();
    let x = rand() * size;
    let y = 0;
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rand() - 0.5) * 40;
      y += size / 9;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeAwningTexture(colorA: string, colorB: string, anisotropy: number) {
  const [c, ctx] = createCanvas(512, 256);
  const stripes = 12;
  const w = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w, 256);
  }
  // Subtle fabric weave shading & bottom hem
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.03)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(218,185,120,0.8)';
  ctx.fillRect(0, 240, 512, 6);
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  accent: string,
  anisotropy: number
) {
  const [c, ctx] = createCanvas(1024, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Inner brass/accent double frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 1024 - 36, 256 - 36);
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 1024 - 60, 256 - 60);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = '700 84px "Plus Jakarta Sans", Georgia, serif';
  ctx.fillText(title, 512, subtitle ? 112 : 132);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '500 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, 512, 184);
  }
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeMenuBoardTexture(anisotropy: number) {
  const [c, ctx] = createCanvas(256, 384);
  ctx.fillStyle = '#1f2326';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#d4cbb8';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 224, 352);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d08b';
  ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CAFÉ LUMIÈRE', 128, 66);

  ctx.fillStyle = 'rgba(242,208,139,0.5)';
  ctx.fillRect(46, 84, 164, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ece6da';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  const items = [
    ['Espresso', '3.50'],
    ['Flat White', '4.75'],
    ['Cold Brew', '5.00'],
    ['Matcha', '5.25'],
    ['Croissant', '4.00'],
    ['Brioche', '4.50'],
  ];
  items.forEach(([name, price], i) => {
    const y = 132 + i * 38;
    ctx.fillText(name, 34, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d9be83';
    ctx.fillText(price, 222, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ece6da';
  });

  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makeBusMapTexture(anisotropy: number) {
  const [c, ctx] = createCanvas(256, 384);
  ctx.fillStyle = '#f2efe8';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#182436';
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('METRO LINE', 20, 39);

  // Clean route diagram
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(48, 92);
  ctx.lineTo(48, 336);
  ctx.stroke();

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(48, 210);
  ctx.lineTo(190, 210);
  ctx.lineTo(190, 336);
  ctx.stroke();

  const stops = [
    ['Meridian Sq', 110],
    ['Arts Quarter', 160],
    ['Café Row', 210],
    ['Central Park', 260],
    ['Harbor Gate', 310],
  ] as const;

  stops.forEach(([name, y]) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(48, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1f2937';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(name, 70, y + 6);
  });

  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

function makePlateTexture(anisotropy: number) {
  const [c, ctx] = createCanvas(256, 64);
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 26, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('MRD 408', 142, 34);
  return finalizeTexture(c, anisotropy, { srgb: true, clamp: true });
}

interface FacadeStyle {
  seed: number;
  wall: string;
  trim: string;
  brick?: boolean;
  curtain?: boolean;
  cols: number;
  rows: number;
  litChance: number;
  warmColor: string;
  coolColor: string;
  repeatX?: number;
  repeatY?: number;
}

function makeFacadeSet(style: FacadeStyle, anisotropy: number) {
  const w = 512;
  const h = 512;
  const rand = seededRand(style.seed);

  const [cMap, ctxM] = createCanvas(w, h);
  const [cEmis, ctxE] = createCanvas(w, h);
  const [cBump, ctxB] = createCanvas(w, h);

  ctxM.fillStyle = style.wall;
  ctxM.fillRect(0, 0, w, h);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#d4d4d4';
  ctxB.fillRect(0, 0, w, h);

  // Masonry / panel grain
  if (style.brick) {
    const bh = 16;
    const bw = 40;
    for (let y = 0; y < h; y += bh) {
      const offset = ((y / bh) % 2) * (bw / 2);
      for (let x = -bw; x < w + bw; x += bw) {
        const delta = Math.floor((rand() - 0.5) * 20);
        ctxM.fillStyle =
          delta > 0 ? `rgba(255,210,180,${delta / 255})` : `rgba(25,10,8,${-delta / 220})`;
        ctxM.fillRect(x + offset + 1, y + 1, bw - 2, bh - 2);
      }
      ctxM.fillStyle = 'rgba(205,195,180,0.22)';
      ctxM.fillRect(0, y, w, 2);
      ctxB.fillStyle = '#888888';
      ctxB.fillRect(0, y, w, 2);
    }
  } else if (style.curtain) {
    // Sleek brushed metallic mullion grid
    for (let r = 0; r < style.rows; r++) {
      const rh = h / style.rows;
      ctxM.fillStyle = style.trim;
      ctxM.fillRect(0, r * rh, w, 12);
      ctxB.fillStyle = '#f0f0f0';
      ctxB.fillRect(0, r * rh, w, 12);
    }
    for (let c = 0; c < style.cols; c++) {
      const cw = w / style.cols;
      ctxM.fillStyle = style.trim;
      ctxM.fillRect(c * cw, 0, 8, h);
      ctxB.fillStyle = '#f0f0f0';
      ctxB.fillRect(c * cw, 0, 8, h);
    }
  } else {
    // Classical / Deco stone ashlar joints
    for (let y = 0; y < h; y += 32) {
      ctxM.fillStyle = 'rgba(0,0,0,0.08)';
      ctxM.fillRect(0, y, w, 2);
      ctxB.fillStyle = '#999999';
      ctxB.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 4000; i++) {
      ctxM.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctxM.fillRect(rand() * w, rand() * h, 3, 2);
    }
  }

  const cw = w / style.cols;
  const rh = h / style.rows;

  for (let r = 0; r < style.rows; r++) {
    // Horizontal cornice molding band on non-curtain facades
    if (!style.curtain) {
      ctxM.fillStyle = style.trim;
      ctxM.fillRect(0, r * rh + rh - 10, w, 8);
      ctxB.fillStyle = '#f2f2f2';
      ctxB.fillRect(0, r * rh + rh - 10, w, 8);
    }

    for (let c = 0; c < style.cols; c++) {
      const padX = style.curtain ? 5 : cw * 0.22;
      const padY = style.curtain ? 8 : rh * 0.17;
      const wx = c * cw + padX;
      const wy = r * rh + padY;
      const ww = cw - padX * 2;
      const wh = rh - padY * 2;

      // Dark reflective glass base
      const glassGrad = ctxM.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (style.curtain) {
        glassGrad.addColorStop(0, '#304358');
        glassGrad.addColorStop(0.45, '#1e2c3d');
        glassGrad.addColorStop(1, '#121c29');
      } else {
        glassGrad.addColorStop(0, '#2a3746');
        glassGrad.addColorStop(1, '#141c26');
      }
      ctxM.fillStyle = glassGrad;
      ctxM.fillRect(wx, wy, ww, wh);

      // Subtle diagonal sky reflection stripe in glass
      ctxM.fillStyle = 'rgba(180,210,240,0.10)';
      ctxM.beginPath();
      ctxM.moveTo(wx, wy + wh * 0.45);
      ctxM.lineTo(wx + ww * 0.55, wy);
      ctxM.lineTo(wx + ww * 0.8, wy);
      ctxM.lineTo(wx, wy + wh * 0.72);
      ctxM.closePath();
      ctxM.fill();

      // Recessed bump
      ctxB.fillStyle = '#303030';
      ctxB.fillRect(wx, wy, ww, wh);

      // Window frame & mullions
      ctxM.strokeStyle = style.trim;
      ctxM.lineWidth = style.curtain ? 2 : 4;
      ctxM.strokeRect(wx, wy, ww, wh);
      if (!style.curtain) {
        // Vertical & horizontal sash bars
        ctxM.fillStyle = style.trim;
        ctxM.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        ctxM.fillRect(wx, wy + wh * 0.45, ww, 3);
        // Sill & lintel
        ctxM.fillStyle = '#dad4c8';
        ctxM.fillRect(wx - 6, wy - 7, ww + 12, 7);
        ctxM.fillRect(wx - 8, wy + wh, ww + 16, 8);
      }

      // Emissive night interior window lighting
      const isLit = rand() < style.litChance;
      if (isLit) {
        const useWarm = rand() < 0.78;
        const base = useWarm ? style.warmColor : style.coolColor;
        const eg = ctxE.createLinearGradient(wx, wy, wx, wy + wh);
        eg.addColorStop(0, base);
        eg.addColorStop(0.65, base);
        eg.addColorStop(1, 'rgba(35,24,14,0.8)');
        ctxE.fillStyle = eg;
        ctxE.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

        // Occasional curtain/blind silhouette for lived-in realism
        if (rand() < 0.55) {
          ctxE.fillStyle = 'rgba(0,0,0,0.42)';
          ctxE.fillRect(wx + 2, wy + 2, ww - 4, wh * (0.18 + rand() * 0.25));
        }
        // Dark interior furniture/mullion bars over emission
        if (!style.curtain) {
          ctxE.fillStyle = '#000000';
          ctxE.fillRect(wx + ww / 2 - 2, wy, 4, wh);
          ctxE.fillRect(wx, wy + wh * 0.45, ww, 3);
        }
      }
    }
  }

  return {
    map: finalizeTexture(cMap, anisotropy, {
      srgb: true,
      repeatX: style.repeatX ?? 1,
      repeatY: style.repeatY ?? 1,
    }),
    emissive: finalizeTexture(cEmis, anisotropy, {
      srgb: true,
      repeatX: style.repeatX ?? 1,
      repeatY: style.repeatY ?? 1,
    }),
    bump: finalizeTexture(cBump, anisotropy, {
      repeatX: style.repeatX ?? 1,
      repeatY: style.repeatY ?? 1,
    }),
  };
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const { asphaltMap, asphaltBump, asphaltRoughness } = makeAsphaltTextures(anisotropy);
  const { sidewalkMap, sidewalkBump } = makeSidewalkTextures(anisotropy);

  const contactShadow = makeContactShadowTexture(anisotropy);
  const softGlow = makeSoftGlowTexture(anisotropy);
  const snowFlake = makeSnowTexture(anisotropy);
  const marbleMap = makeMarbleTexture(anisotropy);

  const cafeAwningMap = makeAwningTexture('#1d3d31', '#efe8d8', anisotropy);
  const bookAwningMap = makeAwningTexture('#1d2d4a', '#e8e2d5', anisotropy);
  const gelatoAwningMap = makeAwningTexture('#7c2d36', '#f2eadc', anisotropy);
  const cafeMenuMap = makeMenuBoardTexture(anisotropy);
  const busMapTexture = makeBusMapTexture(anisotropy);
  const plateMap = makePlateTexture(anisotropy);

  const buildingFacades = {
    limestone: makeFacadeSet(
      {
        seed: 101,
        wall: '#cfc5b4',
        trim: '#b2a693',
        cols: 4,
        rows: 4,
        litChance: 0.56,
        warmColor: '#ffcb80',
        coolColor: '#c4dbf5',
      },
      anisotropy
    ),
    brick: makeFacadeSet(
      {
        seed: 202,
        wall: '#8c4c3e',
        trim: '#4a433d',
        brick: true,
        cols: 4,
        rows: 4,
        litChance: 0.5,
        warmColor: '#ffbf70',
        coolColor: '#b9d1ee',
      },
      anisotropy
    ),
    curtain: makeFacadeSet(
      {
        seed: 303,
        wall: '#1a2430',
        trim: '#2c3540',
        curtain: true,
        cols: 6,
        rows: 6,
        litChance: 0.62,
        warmColor: '#ffd499',
        coolColor: '#b8dcff',
        repeatX: 1,
        repeatY: 2,
      },
      anisotropy
    ),
    deco: makeFacadeSet(
      {
        seed: 404,
        wall: '#bfb6a5',
        trim: '#8a8275',
        cols: 4,
        rows: 5,
        litChance: 0.54,
        warmColor: '#ffc875',
        coolColor: '#c7ddf2',
        repeatX: 1,
        repeatY: 2,
      },
      anisotropy
    ),
    slate: makeFacadeSet(
      {
        seed: 505,
        wall: '#4e555e',
        trim: '#2f343a',
        cols: 4,
        rows: 4,
        litChance: 0.58,
        warmColor: '#ffcf88',
        coolColor: '#b8d7f5',
      },
      anisotropy
    ),
  };

  const signs: Record<string, THREE.CanvasTexture> = {
    cafe: makeSignTexture('CAFÉ LUMIÈRE', 'ESPRESSO · PASTRIES · BISTRO', '#172e26', '#f4ecd9', '#d2a85f', anisotropy),
    books: makeSignTexture('ALDER & INK', 'BOOKS · VINYL · PRESS', '#162133', '#efe8db', '#c9a66b', anisotropy),
    atelier: makeSignTexture('MAISON VERRE', 'MENSWEAR · ATELIER', '#1b1d22', '#f1f0ec', '#a6adb5', anisotropy),
    gelato: makeSignTexture('DOLCE VITA', 'GELATO · PATISSERIE', '#591e27', '#f7f0e3', '#e2c07a', anisotropy),
    groove: makeSignTexture('GROOVE DEPT.', 'HI-FI · RECORDS', '#18181b', '#fbbf24', '#d97706', anisotropy),
    mercato: makeSignTexture('MERCATO', 'MARKET · APOTHECARY', '#1e352f', '#f4f1ea', '#8fb59f', anisotropy),
    bakery: makeSignTexture('BOULANGERIE SOL', 'SOURDOUGH · TARTS', '#3c2a21', '#f5ebe0', '#d4a373', anisotropy),
    florist: makeSignTexture('BLOOM & STEM', 'FLOWERS · BOTANICALS', '#263829', '#f2efe9', '#a3b899', anisotropy),
  };

  const all: THREE.Texture[] = [
    asphaltMap,
    asphaltBump,
    asphaltRoughness,
    sidewalkMap,
    sidewalkBump,
    contactShadow,
    softGlow,
    snowFlake,
    marbleMap,
    cafeAwningMap,
    bookAwningMap,
    gelatoAwningMap,
    cafeMenuMap,
    busMapTexture,
    plateMap,
    ...Object.values(signs),
    buildingFacades.limestone.map,
    buildingFacades.limestone.emissive,
    buildingFacades.limestone.bump,
    buildingFacades.brick.map,
    buildingFacades.brick.emissive,
    buildingFacades.brick.bump,
    buildingFacades.curtain.map,
    buildingFacades.curtain.emissive,
    buildingFacades.curtain.bump,
    buildingFacades.deco.map,
    buildingFacades.deco.emissive,
    buildingFacades.deco.bump,
    buildingFacades.slate.map,
    buildingFacades.slate.emissive,
    buildingFacades.slate.bump,
  ];

  return {
    asphaltMap,
    asphaltBump,
    asphaltRoughness,
    sidewalkMap,
    sidewalkBump,
    contactShadow,
    softGlow,
    snowFlake,
    marbleMap,
    cafeAwningMap,
    bookAwningMap,
    gelatoAwningMap,
    cafeMenuMap,
    busMapTexture,
    plateMap,
    buildingFacades,
    signs,
    dispose: () => {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}
