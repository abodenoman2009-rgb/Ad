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
  wearGrad.addColorStop(0, 'rgba(135,120,98,0.22)');
  wearGrad.addColorStop(0.22, 'rgba(18,20,22,0.24)');
  wearGrad.addColorStop(0.5, 'rgba(98,92,84,0.1)');
  wearGrad.addColorStop(0.78, 'rgba(18,20,22,0.24)');
  wearGrad.addColorStop(1, 'rgba(135,120,98,0.22)');
  aCtx.fillStyle = wearGrad;
  aCtx.fillRect(0, 0, 256, 256);

  // Subtle asphalt repair patches & hairline tar cracks
  aCtx.fillStyle = 'rgba(22, 24, 26, 0.25)';
  aCtx.fillRect(36, 48, 52, 74);
  aCtx.fillRect(168, 152, 44, 58);
  aCtx.strokeStyle = 'rgba(18, 19, 20, 0.45)';
  aCtx.lineWidth = 1.2;
  for (let c = 0; c < 5; c++) {
    let cx = rand() * 256;
    let cy = rand() * 256;
    aCtx.beginPath();
    aCtx.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      cx += (rand() - 0.5) * 28;
      cy += rand() * 18;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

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

  // Realistic weathered plaster mottling & vertical rainwater streaks (classic Ibb highland climate)
  let fSeed = wallColor.charCodeAt(1) * 131 + floors * 17;
  const fRand = () => {
    fSeed = (fSeed * 1664525 + 1013904223) >>> 0;
    return fSeed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const px = fRand() * w;
    const py = fRand() * h;
    ctx.fillStyle = fRand() > 0.5 ? 'rgba(65,54,42,0.045)' : 'rgba(240,234,220,0.04)';
    ctx.fillRect(px, py, 6 + fRand() * 18, 4 + fRand() * 12);
  }
  for (let s = 0; s < 14; s++) {
    const sx = fRand() * w;
    const sg = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    sg.addColorStop(0, 'rgba(42,38,32,0.14)');
    sg.addColorStop(1, 'rgba(42,38,32,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 0, 4 + fRand() * 10, h * 0.45);
  }

  const floorPx = h / floors;

  // Ground floor cut Yemeni basalt stone arcade + weathered rolling shutters
  ctx.fillStyle = stoneColor;
  ctx.fillRect(0, h - floorPx, w, floorPx);
  for (let rowY = h - floorPx; rowY < h; rowY += 20) {
    for (let sx = 0; sx < w; sx += 44) {
      const off = (Math.floor(rowY / 20) % 2) * 22;
      const shade = 62 + Math.floor((fRand() - 0.5) * 22);
      ctx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade - 3})`;
      ctx.fillRect(sx - off + 1, rowY + 1, 42, 18);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 2;
  const bays = 4;
  const bayW = w / bays;
  for (let i = 0; i < bays; i++) {
    const bx = i * bayW + 14;
    const bw = bayW - 28;
    const by = h - floorPx + 22;
    const bh = floorPx - 22;
    ctx.fillStyle = i % 2 === 0 ? '#23272a' : '#2f2d29';
    ctx.fillRect(bx, by, bw, bh);
    // Subtle dark recessed top header lintel
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(bx - 2, by, bw + 4, 8);
    if (i === 1 || i === 2) {
      eCtx.fillStyle = '#ffcb74';
      eCtx.fillRect(bx + 6, by + 10, bw - 12, bh - 12);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.2;
    for (let sy = by + 10; sy < h; sy += 7) {
      ctx.beginPath();
      ctx.moveTo(bx, sy);
      ctx.lineTo(bx + bw, sy);
      ctx.stroke();
    }
  }

  // Upper stories with restrained Yemeni stone/gypsum lintels & authentic muted qamariya glass
  const winCols = 4;
  for (let f = 1; f < floors; f++) {
    const fy = h - (f + 1) * floorPx;
    // Weathered concrete floor slab belt course
    ctx.fillStyle = '#d6cfc2';
    ctx.fillRect(0, fy, w, 9);
    ctx.fillStyle = 'rgba(40,34,28,0.18)';
    ctx.fillRect(0, fy + 9, w, 3);

    for (let c = 0; c < winCols; c++) {
      const cx = (c + 0.5) * (w / winCols);
      const ww = 52;
      const wh = Math.min(58, floorPx * 0.52);
      const wy = fy + floorPx * 0.36;

      // Recessed muted limestone surround frame
      ctx.fillStyle = '#dcd5c6';
      ctx.fillRect(cx - ww / 2 - 5, wy - 5, ww + 10, wh + 9);

      // Subtle muted arched qamariya transom (non-cartoon authentic tones!)
      ctx.beginPath();
      ctx.arc(cx, wy - 5, ww / 2 + 5, Math.PI, 0);
      ctx.fillStyle = '#dcd5c6';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, wy - 5, ww / 2 - 1, Math.PI, 0);
      ctx.fillStyle = '#2c353a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, wy - 5, ww / 2 - 5, Math.PI, 0);
      ctx.fillStyle = (f + c) % 2 === 0 ? '#3e5359' : '#57433c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, wy - 5, ww / 4, Math.PI, 0);
      ctx.fillStyle = '#8b744c';
      ctx.fill();

      // Deep dark reflective architectural glass + thin aluminum mullions
      ctx.fillStyle = '#192227';
      ctx.fillRect(cx - ww / 2, wy, ww, wh);
      // Faint diagonal sky reflection sheen
      ctx.fillStyle = 'rgba(130,155,170,0.09)';
      ctx.beginPath();
      ctx.moveTo(cx - ww / 2, wy);
      ctx.lineTo(cx, wy);
      ctx.lineTo(cx - ww / 2, wy + wh * 0.7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#6c7072';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, wy);
      ctx.lineTo(cx, wy + wh);
      ctx.moveTo(cx - ww / 2, wy + wh * 0.55);
      ctx.lineTo(cx + ww / 2, wy + wh * 0.55);
      ctx.stroke();

      // Window sill shadow ledge
      ctx.fillStyle = '#b4ab9c';
      ctx.fillRect(cx - ww / 2 - 6, wy + wh, ww + 12, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(cx - ww / 2 - 5, wy + wh + 5, ww + 10, 4);

      const lit = (f * 7 + c * 3 + Math.round(wallColor.charCodeAt(1))) % 5 < 2;
      if (lit) {
        eCtx.fillStyle = (f + c) % 2 === 0 ? '#ffcf7d' : '#ffdf9e';
        eCtx.fillRect(cx - ww / 2 + 3, wy + 3, ww - 6, wh - 6);
        eCtx.beginPath();
        eCtx.arc(cx, wy - 5, ww / 2 - 3, Math.PI, 0);
        eCtx.fillStyle = '#c88c46';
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
