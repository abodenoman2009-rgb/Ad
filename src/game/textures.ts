import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface SharedTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  flagMap: THREE.CanvasTexture;
  highwaySignMap: THREE.CanvasTexture;
  anisotropy: number;
  dispose: () => void;
}

export function createSharedTextures(renderer: THREE.WebGLRenderer): SharedTextures {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // 1. Weathered Asphalt Map & Bump
  const [aCan, aCtx] = createCanvas(256, 256);
  const [abCan, abCtx] = createCanvas(256, 256);
  aCtx.fillStyle = '#333638';
  aCtx.fillRect(0, 0, 256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);

  // Aggregate mineral speckles
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 38 + Math.floor(rand() * 34);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    const s = rand() < 0.85 ? 1 : 2;
    aCtx.fillRect(x, y, s, s);
    const bv = 90 + Math.floor(rand() * 75);
    abCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abCtx.fillRect(x, y, s, s);
  }
  // Subtle tire wear & dusty Yemeni road edge patina
  const wearGrad = aCtx.createLinearGradient(0, 0, 256, 0);
  wearGrad.addColorStop(0, 'rgba(135,120,98,0.16)');
  wearGrad.addColorStop(0.25, 'rgba(20,22,24,0.18)');
  wearGrad.addColorStop(0.5, 'rgba(110,104,95,0.08)');
  wearGrad.addColorStop(0.75, 'rgba(20,22,24,0.18)');
  wearGrad.addColorStop(1, 'rgba(135,120,98,0.16)');
  aCtx.fillStyle = wearGrad;
  aCtx.fillRect(0, 0, 256, 256);

  const asphaltMap = track(configureTexture(aCan, true, aniso, 1, 6));
  const asphaltBump = track(configureTexture(abCan, false, aniso, 1, 6));

  // 2. Concrete Sidewalk Tiles
  const [swCan, swCtx] = createCanvas(256, 256);
  swCtx.fillStyle = '#aba394';
  swCtx.fillRect(0, 0, 256, 256);
  swCtx.strokeStyle = '#857d6f';
  swCtx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const shade = 160 + Math.floor((rand() - 0.5) * 18);
      swCtx.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 10})`;
      swCtx.fillRect(x + 2, y + 2, 60, 60);
      swCtx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }
  const sidewalkMap = track(configureTexture(swCan, true, aniso, 1, 6));

  // 3. Red & White Curb Stripes (classic Yemen arterial roads)
  const [cCan, cCtx] = createCanvas(128, 32);
  cCtx.fillStyle = '#c43b30';
  cCtx.fillRect(0, 0, 64, 32);
  cCtx.fillStyle = '#ebe6da';
  cCtx.fillRect(64, 0, 64, 32);
  // Subtle dust grime along bottom
  const cg = cCtx.createLinearGradient(0, 0, 0, 32);
  cg.addColorStop(0, 'rgba(0,0,0,0)');
  cg.addColorStop(1, 'rgba(50,42,32,0.35)');
  cCtx.fillStyle = cg;
  cCtx.fillRect(0, 0, 128, 32);
  const curbMap = track(configureTexture(cCan, true, aniso, 6, 1));

  // 4. Ibb Lush Highland Grass & Soil
  const [gCan, gCtx] = createCanvas(256, 256);
  gCtx.fillStyle = '#476535';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const g = 88 + Math.floor(rand() * 44);
    const r = 56 + Math.floor(rand() * 34);
    const b = 40 + Math.floor(rand() * 24);
    gCtx.fillStyle = `rgb(${r},${g},${b})`;
    gCtx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  const grassMap = track(configureTexture(gCan, true, aniso, 24, 24));

  // 5. Yemeni Basalt Ashlar Stone Base
  const [stCan, stCtx] = createCanvas(256, 128);
  stCtx.fillStyle = '#4a453e';
  stCtx.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 28;
    for (let x = -offset; x < 256; x += 64) {
      const shade = 74 + Math.floor((rand() - 0.5) * 26);
      stCtx.fillStyle = `rgb(${shade + 5},${shade + 2},${shade - 4})`;
      stCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  const stoneMap = track(configureTexture(stCan, true, aniso, 2, 1));

  // 6. Soft Contact Shadow Blob
  const [shCan, shCtx] = createCanvas(128, 128);
  const rad = shCtx.createRadialGradient(64, 64, 14, 64, 64, 60);
  rad.addColorStop(0, 'rgba(8,10,12,0.72)');
  rad.addColorStop(0.55, 'rgba(8,10,12,0.34)');
  rad.addColorStop(1, 'rgba(8,10,12,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTexture(shCan, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Yemeni Flag (Red, White, Black)
  const [fCan, fCtx] = createCanvas(192, 128);
  fCtx.fillStyle = '#ce1126';
  fCtx.fillRect(0, 0, 192, 43);
  fCtx.fillStyle = '#f5f5f5';
  fCtx.fillRect(0, 43, 192, 42);
  fCtx.fillStyle = '#111111';
  fCtx.fillRect(0, 85, 192, 43);
  const flagMap = track(configureTexture(fCan, true, aniso, 1, 1));
  flagMap.wrapS = THREE.ClampToEdgeWrapping;
  flagMap.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Directional Highway Gantry Sign (مثلث المواصلات – إب)
  const [hsCan, hsCtx] = createCanvas(1024, 256);
  hsCtx.fillStyle = '#0d5e3a';
  hsCtx.fillRect(0, 0, 1024, 256);
  hsCtx.strokeStyle = '#f4f0e6';
  hsCtx.lineWidth = 10;
  hsCtx.strokeRect(12, 12, 1000, 232);
  hsCtx.fillStyle = '#f7efe0';
  hsCtx.textAlign = 'center';
  hsCtx.textBaseline = 'middle';
  hsCtx.font = 'bold 46px Cairo, Tajawal, Arial, sans-serif';
  hsCtx.fillText('مثلث المواصلات — محافظة إب', 512, 74);

  hsCtx.fillStyle = '#ffd666';
  hsCtx.font = 'bold 34px Cairo, Tajawal, Arial, sans-serif';
  hsCtx.fillText('← الخط الدائري (العدين)      ↑ وسط المدينة / صنعاء      طريق ميتم →', 512, 168);

  const highwaySignMap = track(configureTexture(hsCan, true, aniso, 1, 1));
  highwaySignMap.wrapS = THREE.ClampToEdgeWrapping;
  highwaySignMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    curbMap,
    grassMap,
    stoneMap,
    contactShadow,
    flagMap,
    highwaySignMap,
    anisotropy: aniso,
    dispose: () => disposables.forEach((t) => t.dispose()),
  };
}

/** Procedural Yemeni building facade with arched qamariya stained-glass windows & night lights */
export function createYemeniFacadeTexture(
  wallColor: string,
  stoneColor: string,
  floors: number,
  anisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 512;
  const h = Math.max(256, floors * 110);
  const [can, ctx] = createCanvas(w, h);
  const [eCan, eCtx] = createCanvas(w, h);

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const floorPx = h / floors;

  // Ground floor stone arcade + rolled metal shutters
  ctx.fillStyle = stoneColor;
  ctx.fillRect(0, h - floorPx, w, floorPx);
  // Subtle masonry joints
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let y = h - floorPx; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  const bays = 4;
  const bayW = w / bays;
  for (let i = 0; i < bays; i++) {
    const bx = i * bayW + 16;
    const bw = bayW - 32;
    const by = h - floorPx + 24;
    const bh = floorPx - 24;
    ctx.fillStyle = i % 2 === 0 ? '#2b3135' : '#3d3935';
    ctx.fillRect(bx, by, bw, bh);
    // Warm shop interior glow on some bays at night
    if (i === 1 || i === 2) {
      eCtx.fillStyle = '#ffcb74';
      eCtx.fillRect(bx + 6, by + 10, bw - 12, bh - 12);
    }
    // Horizontal rolling shutter lines
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    for (let sy = by + 8; sy < h; sy += 8) {
      ctx.beginPath();
      ctx.moveTo(bx, sy);
      ctx.lineTo(bx + bw, sy);
      ctx.stroke();
    }
  }

  // Upper stories with classic white Yemeni gypsum friezes & qamariya arched windows
  const winCols = 4;
  for (let f = 1; f < floors; f++) {
    const fy = h - (f + 1) * floorPx;
    // White gypsum horizontal decorative belt (حزام الجص اليمني)
    ctx.fillStyle = '#efe9dc';
    ctx.fillRect(0, fy, w, 10);
    ctx.fillStyle = 'rgba(80,68,54,0.2)';
    for (let dx = 0; dx < w; dx += 20) {
      ctx.beginPath();
      ctx.moveTo(dx, fy + 10);
      ctx.lineTo(dx + 10, fy + 18);
      ctx.lineTo(dx + 20, fy + 10);
      ctx.fill();
    }

    for (let c = 0; c < winCols; c++) {
      const cx = (c + 0.5) * (w / winCols);
      const ww = 54;
      const wh = Math.min(58, floorPx * 0.52);
      const wy = fy + floorPx * 0.36;

      // White gypsum surround frame
      ctx.fillStyle = '#f2ece0';
      ctx.fillRect(cx - ww / 2 - 6, wy - 6, ww + 12, wh + 10);

      // Arched qamariya fanlight above window
      ctx.beginPath();
      ctx.arc(cx, wy - 6, ww / 2 + 6, Math.PI, 0);
      ctx.fillStyle = '#f2ece0';
      ctx.fill();

      // Colored stained glass qamariya arc
      ctx.beginPath();
      ctx.arc(cx, wy - 6, ww / 2, Math.PI, 0);
      ctx.fillStyle = (f + c) % 2 === 0 ? '#2b5f7a' : '#7b332f';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, wy - 6, ww / 3, Math.PI, 0);
      ctx.fillStyle = '#e0a938';
      ctx.fill();

      // Dark glass panes
      ctx.fillStyle = '#1f2b32';
      ctx.fillRect(cx - ww / 2, wy, ww, wh);
      ctx.strokeStyle = '#d8d0c0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, wy);
      ctx.lineTo(cx, wy + wh);
      ctx.moveTo(cx - ww / 2, wy + wh * 0.5);
      ctx.lineTo(cx + ww / 2, wy + wh * 0.5);
      ctx.stroke();

      // Deterministic lit windows at night
      const lit = (f * 7 + c * 3 + Math.round(wallColor.charCodeAt(1))) % 5 < 2;
      if (lit) {
        eCtx.fillStyle = (f + c) % 2 === 0 ? '#ffcf7d' : '#ffdf9e';
        eCtx.fillRect(cx - ww / 2 + 3, wy + 3, ww - 6, wh - 6);
        eCtx.beginPath();
        eCtx.arc(cx, wy - 6, ww / 2 - 2, Math.PI, 0);
        eCtx.fillStyle = '#e89d3e';
        eCtx.fill();
      }
    }
  }

  const map = configureTexture(can, true, anisotropy, 1, 1);
  const emissiveMap = configureTexture(eCan, true, anisotropy, 1, 1);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapS = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap };
}

/** Crisp Arabic storefront signboard texture */
export function createShopSignTexture(
  titleAr: string,
  subAr: string | undefined,
  bgColor: string,
  textColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [can, ctx] = createCanvas(512, 128);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Clean gold/cream inner frame
  ctx.strokeStyle = 'rgba(255,244,214,0.6)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px Cairo, Tajawal, Arial, sans-serif';
  ctx.fillText(titleAr, 256, subAr ? 48 : 66, 468);

  if (subAr) {
    ctx.fillStyle = 'rgba(255,248,230,0.88)';
    ctx.font = '500 22px Tajawal, Arial, sans-serif';
    ctx.fillText(subAr, 256, 92, 468);
  }

  const tex = configureTexture(can, true, anisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Authentic Yemeni license plate texture */
export function createLicensePlateTexture(plateText: string, isTaxi: boolean): THREE.CanvasTexture {
  const [can, ctx] = createCanvas(256, 96);
  ctx.fillStyle = isTaxi ? '#f3c13a' : '#f2efe8';
  ctx.fillRect(0, 0, 256, 96);
  // Yemeni flag stripe on the left side
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(0, 0, 28, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 32, 28, 32);
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 64, 28, 32);
  ctx.strokeStyle = '#1c1e20';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  ctx.fillStyle = '#16181a';
  ctx.font = 'bold 44px Cairo, Tajawal, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 142, 50, 200);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
