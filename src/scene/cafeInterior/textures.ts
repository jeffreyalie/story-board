import * as THREE from 'three';

export interface CafeTextureSet {
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  subwayTileMap: THREE.CanvasTexture;
  subwayTileBump: THREE.CanvasTexture;
  plasterWallMap: THREE.CanvasTexture;
  menuBoardMap: THREE.CanvasTexture;
  posterMaps: THREE.CanvasTexture[];
  welcomeMatMap: THREE.CanvasTexture;
  clockFaceMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D context for café texture');
  return [canvas, ctx];
}

export function createCafeTextures(renderer: THREE.WebGLRenderer): CafeTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.CanvasTexture[] = [];

  const finalize = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = repeatX === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = repeatY === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.repeat.set(repeatX, repeatY);
    }
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // 1. Warm Oak Herringbone Parquet Floor
  const [fCanvas, fCtx] = makeCanvas(512, 512);
  const [fbCanvas, fbCtx] = makeCanvas(512, 512);
  fCtx.fillStyle = '#6f4c2f';
  fCtx.fillRect(0, 0, 512, 512);
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 512, 512);

  const plankColors = ['#8a613d', '#7c5534', '#946a44', '#724d2e', '#845c39', '#6e492c'];
  const rows = 8;
  const cols = 4;
  const ph = 512 / rows;
  const pw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (pw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const px = c * pw + offset;
      const py = r * ph;
      const col = plankColors[(r * 7 + c * 3 + 12) % plankColors.length];
      fCtx.fillStyle = col;
      fCtx.fillRect(px + 2, py + 2, pw - 4, ph - 4);

      // Subtle wood grain lines
      fCtx.fillStyle = 'rgba(42, 24, 10, 0.14)';
      for (let g = 0; g < 6; g++) {
        const gy = py + 6 + g * ((ph - 12) / 6);
        fCtx.fillRect(px + 2, gy, pw - 4, 2);
      }
      fCtx.strokeStyle = 'rgba(35, 20, 8, 0.55)';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

      fbCtx.fillStyle = '#b0b0b0';
      fbCtx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      fbCtx.strokeStyle = '#383838';
      fbCtx.lineWidth = 2;
      fbCtx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    }
  }
  const woodFloorMap = finalize(fCanvas, true, 4, 5);
  const woodFloorBump = finalize(fbCanvas, false, 4, 5);

  // 2. Classic Cream Subway Ceramic Backsplash Tile
  const [tCanvas, tCtx] = makeCanvas(512, 256);
  const [tbCanvas, tbCtx] = makeCanvas(512, 256);
  tCtx.fillStyle = '#b8b0a3';
  tCtx.fillRect(0, 0, 512, 256);
  tbCtx.fillStyle = '#404040';
  tbCtx.fillRect(0, 0, 512, 256);

  const tRows = 8;
  const tCols = 6;
  const th = 256 / tRows;
  const tw = 512 / tCols;
  for (let r = 0; r < tRows; r++) {
    const off = (r % 2) * (tw * 0.5);
    for (let c = -1; c <= tCols; c++) {
      const tx = c * tw + off;
      const ty = r * th;
      const shade = 236 + ((r * 13 + c * 7) % 14);
      tCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      tCtx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
      tCtx.fillStyle = 'rgba(255,255,255,0.28)';
      tCtx.fillRect(tx + 3, ty + 3, tw - 6, 4);

      tbCtx.fillStyle = '#dcdcdc';
      tbCtx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
    }
  }
  const subwayTileMap = finalize(tCanvas, true, 4, 2);
  const subwayTileBump = finalize(tbCanvas, false, 4, 2);

  // 3. Warm Cream Plaster Interior Wall
  const [wCanvas, wCtx] = makeCanvas(512, 512);
  const grad = wCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#eadfd0');
  grad.addColorStop(0.7, '#dfd1be');
  grad.addColorStop(1, '#c9b7a1');
  wCtx.fillStyle = grad;
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(255,250,242,0.06)' : 'rgba(90,70,50,0.04)';
    wCtx.fillRect(x, y, 4 + (i % 5), 4 + (i % 3));
  }
  const plasterWallMap = finalize(wCanvas, true, 2, 1);

  // 4. Café Lumière Hanging Chalkboard Menu
  const [mCanvas, mCtx] = makeCanvas(1024, 512);
  mCtx.fillStyle = '#1b2421';
  mCtx.fillRect(0, 0, 1024, 512);
  mCtx.strokeStyle = '#c59f5c';
  mCtx.lineWidth = 8;
  mCtx.strokeRect(18, 18, 988, 476);
  mCtx.strokeStyle = 'rgba(197, 159, 92, 0.45)';
  mCtx.lineWidth = 2;
  mCtx.strokeRect(30, 30, 964, 452);

  mCtx.fillStyle = '#f3e7d0';
  mCtx.textAlign = 'center';
  mCtx.font = 'bold 54px Georgia, serif';
  mCtx.fillText('CAFÉ LUMIÈRE', 512, 92);

  mCtx.fillStyle = '#d5b26e';
  mCtx.font = '600 24px sans-serif';
  mCtx.fillText('ESPRESSO BAR  ·  ARTISAN BOULANGERIE', 512, 128);

  mCtx.fillStyle = 'rgba(243, 231, 208, 0.25)';
  mCtx.fillRect(80, 148, 864, 2);

  const leftItems = [
    ['Espresso', '€3.50'],
    ['Double Espresso', '€4.20'],
    ['Americano', '€4.00'],
    ['Flat White', '€4.80'],
    ['Cappuccino', '€5.00'],
  ];
  const rightItems = [
    ['Café Latte', '€5.20'],
    ['Mocha Noir', '€5.60'],
    ['Butter Croissant', '€3.80'],
    ['Pain au Chocolat', '€4.20'],
    ['Almond Tartlet', '€5.40'],
  ];

  mCtx.font = 'bold 24px sans-serif';
  mCtx.fillStyle = '#d5b26e';
  mCtx.textAlign = 'left';
  mCtx.fillText('COFFEE', 90, 192);
  mCtx.fillText('PASTRIES & SPECIALS', 550, 192);

  mCtx.font = '500 28px Georgia, serif';
  leftItems.forEach(([name, price], i) => {
    const y = 242 + i * 48;
    mCtx.fillStyle = '#f4eee2';
    mCtx.textAlign = 'left';
    mCtx.fillText(name, 90, y);
    mCtx.fillStyle = '#d5b26e';
    mCtx.textAlign = 'right';
    mCtx.fillText(price, 470, y);
  });
  rightItems.forEach(([name, price], i) => {
    const y = 242 + i * 48;
    mCtx.fillStyle = '#f4eee2';
    mCtx.textAlign = 'left';
    mCtx.fillText(name, 550, y);
    mCtx.fillStyle = '#d5b26e';
    mCtx.textAlign = 'right';
    mCtx.fillText(price, 930, y);
  });
  const menuBoardMap = finalize(mCanvas, true, 1, 1);

  // 5. Framed Café Wall Art Posters
  const posterSpecs = [
    { bg: '#20382e', accent: '#c9a66b', title: 'CAFÉ', sub: 'PARIS · 1924', circle: '#e8dcc8' },
    { bg: '#f0e6d6', accent: '#8e3d2d', title: 'ESPRESSO', sub: 'TORRÉFACTION', circle: '#2d4739' },
    { bg: '#2c2520', accent: '#d9a45c', title: 'CROISSANT', sub: 'BOULANGERIE', circle: '#e9d2b0' },
  ];
  const posterMaps = posterSpecs.map((spec) => {
    const [pCanvas, pCtx] = makeCanvas(256, 340);
    pCtx.fillStyle = spec.bg;
    pCtx.fillRect(0, 0, 256, 340);
    pCtx.strokeStyle = spec.accent;
    pCtx.lineWidth = 6;
    pCtx.strokeRect(14, 14, 228, 312);

    pCtx.fillStyle = spec.circle;
    pCtx.beginPath();
    pCtx.arc(128, 148, 66, 0, Math.PI * 2);
    pCtx.fill();

    // Stylized coffee cup silhouette
    pCtx.fillStyle = spec.bg;
    pCtx.fillRect(96, 128, 64, 48);
    pCtx.fillStyle = spec.accent;
    pCtx.fillRect(88, 176, 80, 10);

    pCtx.fillStyle = spec.accent;
    pCtx.textAlign = 'center';
    pCtx.font = 'bold 28px Georgia, serif';
    pCtx.fillText(spec.title, 128, 258);
    pCtx.font = '500 14px sans-serif';
    pCtx.fillText(spec.sub, 128, 286);
    return finalize(pCanvas, true, 1, 1);
  });

  // 6. Welcome Mat
  const [wmCanvas, wmCtx] = makeCanvas(512, 256);
  wmCtx.fillStyle = '#3b2b1f';
  wmCtx.fillRect(0, 0, 512, 256);
  wmCtx.strokeStyle = '#c59f5c';
  wmCtx.lineWidth = 8;
  wmCtx.strokeRect(16, 16, 480, 224);
  wmCtx.fillStyle = '#e8dcc8';
  wmCtx.textAlign = 'center';
  wmCtx.font = 'bold 48px Georgia, serif';
  wmCtx.fillText('BIENVENUE', 256, 125);
  wmCtx.fillStyle = '#c59f5c';
  wmCtx.font = '600 22px sans-serif';
  wmCtx.fillText('CAFÉ LUMIÈRE', 256, 170);
  const welcomeMatMap = finalize(wmCanvas, true, 1, 1);

  // 7. Vintage Wall Clock Face
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#f2ead9';
  cCtx.beginPath();
  cCtx.arc(128, 128, 122, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.strokeStyle = '#241e18';
  cCtx.lineWidth = 8;
  cCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cCtx.strokeStyle = '#1e1915';
    cCtx.lineWidth = i % 3 === 0 ? 6 : 3;
    cCtx.beginPath();
    cCtx.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92);
    cCtx.lineTo(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108);
    cCtx.stroke();
  }
  cCtx.strokeStyle = '#1e1915';
  cCtx.lineWidth = 7;
  cCtx.beginPath();
  cCtx.moveTo(128, 128);
  cCtx.lineTo(128 + 42, 128 - 32);
  cCtx.stroke();
  cCtx.lineWidth = 5;
  cCtx.beginPath();
  cCtx.moveTo(128, 128);
  cCtx.lineTo(128 - 10, 128 - 72);
  cCtx.stroke();
  cCtx.fillStyle = '#c59f5c';
  cCtx.beginPath();
  cCtx.arc(128, 128, 9, 0, Math.PI * 2);
  cCtx.fill();
  const clockFaceMap = finalize(cCanvas, true, 1, 1);

  return {
    woodFloorMap,
    woodFloorBump,
    subwayTileMap,
    subwayTileBump,
    plasterWallMap,
    menuBoardMap,
    posterMaps,
    welcomeMatMap,
    clockFaceMap,
    dispose: () => {
      for (const t of textures) t.dispose();
    },
  };
}
