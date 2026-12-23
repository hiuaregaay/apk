import * as THREE from 'three';

export interface RobloxTexturePack {
  studs: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  brick: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  carpet: THREE.CanvasTexture;
  wallpaper: THREE.CanvasTexture;
  tarmac: THREE.CanvasTexture;
  container: THREE.CanvasTexture;
  arenaTile: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  faceSmile: THREE.CanvasTexture;
  portraitA: THREE.CanvasTexture;
  portraitB: THREE.CanvasTexture;
  skySunset: THREE.CanvasTexture;
  skyDay: THREE.CanvasTexture;
  skyCosmic: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let cachedPack: RobloxTexturePack | null = null;
let refCount = 0;

function finalize(
  c: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  aniso = 4,
  clamp = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return t;
}

export function acquireRobloxTextures(maxAniso = 4): RobloxTexturePack {
  refCount += 1;
  if (cachedPack) return cachedPack;

  const aniso = Math.max(1, Math.min(4, maxAniso));
  const list: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    list.push(t);
    return t;
  };

  // 1. Classic Roblox Studs tile (neutral white/gray so vertex/material color tints it!)
  const [studC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#dcdcdc';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = 'rgba(0,0,0,0.08)';
  sCtx.lineWidth = 2;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const cx = gx * 64 + 32;
      const cy = gy * 64 + 32;
      sCtx.strokeRect(gx * 64 + 1, gy * 64 + 1, 62, 62);
      // Drop shadow under stud
      sCtx.fillStyle = 'rgba(0,0,0,0.22)';
      sCtx.beginPath();
      sCtx.arc(cx + 2, cy + 3, 17, 0, Math.PI * 2);
      sCtx.fill();
      // Stud body
      const grad = sCtx.createRadialGradient(cx - 5, cy - 5, 3, cx, cy, 17);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#e8e8e8');
      grad.addColorStop(1, '#c8c8c8');
      sCtx.fillStyle = grad;
      sCtx.beginPath();
      sCtx.arc(cx, cy, 17, 0, Math.PI * 2);
      sCtx.fill();
      sCtx.strokeStyle = 'rgba(0,0,0,0.16)';
      sCtx.lineWidth = 2;
      sCtx.stroke();
    }
  }
  const studs = reg(finalize(studC, 1, 1, aniso));

  // 2. Grass Turf
  const [grC, gCtx] = makeCanvas(256, 256);
  const grR = seededRand(202);
  gCtx.fillStyle = '#3cb043';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const x = grR() * 256;
    const y = grR() * 256;
    const w = 2 + grR() * 5;
    const h = 5 + grR() * 10;
    const shade = grR();
    gCtx.fillStyle = shade > 0.66 ? '#54d14d' : shade > 0.33 ? '#329d3a' : '#298332';
    gCtx.fillRect(x, y, w, h);
  }
  // Tiny subtle wildflower speckles
  for (let i = 0; i < 18; i++) {
    gCtx.fillStyle = grR() > 0.5 ? '#fef08a' : '#ffffff';
    gCtx.fillRect(grR() * 256, grR() * 256, 3, 3);
  }
  const grass = reg(finalize(grC, 6, 6, aniso));

  // 3. Sand Beach
  const [saC, saCtx] = makeCanvas(256, 256);
  const saR = seededRand(303);
  saCtx.fillStyle = '#f3d48b';
  saCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    saCtx.fillStyle = 'rgba(217, 174, 92, 0.22)';
    saCtx.fillRect(0, y, 256, 5);
  }
  for (let i = 0; i < 900; i++) {
    saCtx.fillStyle = saR() > 0.5 ? 'rgba(255,250,225,0.45)' : 'rgba(180,136,68,0.32)';
    saCtx.fillRect(saR() * 256, saR() * 256, 2.5, 2.5);
  }
  const sand = reg(finalize(saC, 5, 5, aniso));

  // 4. Running-Bond Brick Wall
  const [brC, bCtx] = makeCanvas(256, 256);
  const brR = seededRand(404);
  bCtx.fillStyle = '#d6cfc4';
  bCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c < 5; c++) {
      const x = c * 64 + off + 3;
      const y = r * bh + 3;
      const tone = 148 + Math.floor(brR() * 44);
      bCtx.fillStyle = `rgb(${tone},${46 + Math.floor(brR() * 22)},${38 + Math.floor(brR() * 18)})`;
      bCtx.fillRect(x, y, 58, bh - 6);
      bCtx.fillStyle = 'rgba(255,255,255,0.1)';
      bCtx.fillRect(x, y, 58, 3);
      bCtx.fillStyle = 'rgba(0,0,0,0.18)';
      bCtx.fillRect(x, y + bh - 10, 58, 4);
    }
  }
  const brick = reg(finalize(brC, 2, 1.5, aniso));

  // 5. Warm Oak Wood Planks
  const [wdC, wCtx] = makeCanvas(256, 256);
  const wdR = seededRand(505);
  wCtx.fillStyle = '#5f371e';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    const base = 98 + Math.floor(wdR() * 24);
    wCtx.fillStyle = `rgb(${base + 18},${Math.floor(base * 0.68)},${Math.floor(base * 0.36)})`;
    wCtx.fillRect(0, y + 1, 256, 30);
    for (let g = 0; g < 10; g++) {
      wCtx.fillStyle = wdR() > 0.5 ? 'rgba(55,28,12,0.16)' : 'rgba(255,220,170,0.08)';
      wCtx.fillRect(0, y + wdR() * 28, 256, 2);
    }
    wCtx.fillStyle = 'rgba(30,15,6,0.45)';
    wCtx.fillRect(0, y, 256, 2);
  }
  const wood = reg(finalize(wdC, 2, 2, aniso));

  // 6. Victorian Hotel Carpet Runner
  const [cpC, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#5c141d';
  cCtx.fillRect(0, 0, 256, 256);
  // Gold border trim left & right
  cCtx.fillStyle = '#c89b3c';
  cCtx.fillRect(14, 0, 10, 256);
  cCtx.fillRect(232, 0, 10, 256);
  cCtx.fillStyle = '#3b0b12';
  cCtx.fillRect(32, 0, 192, 256);
  // Damask diamond motifs
  cCtx.strokeStyle = 'rgba(218, 174, 78, 0.38)';
  cCtx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    cCtx.beginPath();
    cCtx.moveTo(128, y + 8);
    cCtx.lineTo(180, y + 32);
    cCtx.lineTo(128, y + 56);
    cCtx.lineTo(76, y + 32);
    cCtx.closePath();
    cCtx.stroke();
    cCtx.fillStyle = 'rgba(130, 24, 38, 0.8)';
    cCtx.fill();
  }
  const carpet = reg(finalize(cpC, 1, 3, aniso));

  // 7. Striped Hotel Wallpaper
  const [wpC, wpCtx] = makeCanvas(256, 256);
  wpCtx.fillStyle = '#4e2423';
  wpCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    wpCtx.fillStyle = x % 64 === 0 ? 'rgba(96, 44, 42, 0.6)' : 'rgba(42, 16, 16, 0.45)';
    wpCtx.fillRect(x, 0, 16, 256);
    // Tiny fleur dot pattern
    wpCtx.fillStyle = 'rgba(218, 174, 90, 0.14)';
    for (let y = 16; y < 256; y += 48) {
      wpCtx.fillRect(x + 6, y, 4, 8);
    }
  }
  // Upper crown stripe
  wpCtx.fillStyle = '#b38938';
  wpCtx.fillRect(0, 0, 256, 10);
  wpCtx.fillStyle = '#2d1611';
  wpCtx.fillRect(0, 198, 256, 58);
  wpCtx.fillStyle = '#a07830';
  wpCtx.fillRect(0, 196, 256, 6);
  const wallpaper = reg(finalize(wpC, 3, 1, aniso));

  // 8. Asphalt Tarmac Arena (Gun Ladder)
  const [tmC, tCtx] = makeCanvas(256, 256);
  const tmR = seededRand(808);
  tCtx.fillStyle = '#3f4b5a';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const v = 50 + Math.floor(tmR() * 35);
    tCtx.fillStyle = `rgb(${v},${v + 6},${v + 14})`;
    tCtx.fillRect(tmR() * 256, tmR() * 256, 3, 3);
  }
  tCtx.strokeStyle = 'rgba(255,255,255,0.16)';
  tCtx.lineWidth = 4;
  tCtx.strokeRect(4, 4, 248, 248);
  tCtx.fillStyle = 'rgba(250, 204, 21, 0.52)';
  tCtx.fillRect(118, 0, 20, 26);
  tCtx.fillRect(118, 230, 20, 26);
  const tarmac = reg(finalize(tmC, 8, 8, aniso));

  // 9. Corrugated Shipping Container (neutral tintable)
  const [cnC, cnCtx] = makeCanvas(256, 256);
  cnCtx.fillStyle = '#dcdcdc';
  cnCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    cnCtx.fillStyle = 'rgba(255,255,255,0.22)';
    cnCtx.fillRect(x, 0, 8, 256);
    cnCtx.fillStyle = 'rgba(0,0,0,0.22)';
    cnCtx.fillRect(x + 12, 0, 10, 256);
  }
  // Steel frame borders + rivets
  cnCtx.strokeStyle = 'rgba(0,0,0,0.42)';
  cnCtx.lineWidth = 14;
  cnCtx.strokeRect(0, 0, 256, 256);
  cnCtx.fillStyle = 'rgba(255,255,255,0.35)';
  cnCtx.fillRect(36, 42, 68, 12);
  cnCtx.fillRect(36, 60, 44, 8);
  const container = reg(finalize(cnC, 1, 1, aniso));

  // 10. Sci-Fi Arena Checkered Floor (Parry Sphere)
  const [arC, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#181c30';
  aCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      aCtx.fillStyle = (gx + gy) % 2 === 0 ? '#1e2540' : '#15192d';
      aCtx.fillRect(gx * 128 + 3, gy * 128 + 3, 122, 122);
      aCtx.strokeStyle = 'rgba(56,189,248,0.28)';
      aCtx.lineWidth = 2;
      aCtx.strokeRect(gx * 128 + 5, gy * 128 + 5, 118, 118);
    }
  }
  aCtx.fillStyle = 'rgba(56,189,248,0.38)';
  aCtx.beginPath();
  aCtx.arc(128, 128, 6, 0, Math.PI * 2);
  aCtx.fill();
  const arenaTile = reg(finalize(arC, 6, 6, aniso));

  // 11. Soft radial Contact Shadow Disc
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.52)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.24)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalize(csC, 1, 1, 1, true));

  // 12. Roblox-inspired Expressive Face (transparent background)
  const [fcC, fCtx] = makeCanvas(128, 128);
  fCtx.clearRect(0, 0, 128, 128);
  fCtx.fillStyle = '#111518';
  // Left & Right eyes with glint
  fCtx.beginPath();
  fCtx.ellipse(42, 50, 8, 11, 0, 0, Math.PI * 2);
  fCtx.ellipse(86, 50, 8, 11, 0, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.fillStyle = '#ffffff';
  fCtx.beginPath();
  fCtx.arc(39, 46, 3, 0, Math.PI * 2);
  fCtx.arc(83, 46, 3, 0, Math.PI * 2);
  fCtx.fill();
  // Confident grin
  fCtx.strokeStyle = '#111518';
  fCtx.lineWidth = 6;
  fCtx.lineCap = 'round';
  fCtx.beginPath();
  fCtx.arc(64, 68, 22, 0.22 * Math.PI, 0.78 * Math.PI);
  fCtx.stroke();
  const faceSmile = reg(finalize(fcC, 1, 1, 1, true));

  // 13. Hotel Painted Portraits
  const makePortrait = (bg: string, accent: string, frame: string) => {
    const [pC, pCtx] = makeCanvas(128, 160);
    pCtx.fillStyle = frame;
    pCtx.fillRect(0, 0, 128, 160);
    pCtx.fillStyle = bg;
    pCtx.fillRect(10, 10, 108, 140);
    pCtx.fillStyle = accent;
    pCtx.beginPath();
    pCtx.arc(64, 64, 24, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.fillRect(36, 94, 56, 56);
    pCtx.strokeStyle = '#fbbf24';
    pCtx.lineWidth = 4;
    pCtx.strokeRect(12, 12, 104, 136);
    return reg(finalize(pC, 1, 1, 1, true));
  };
  const portraitA = makePortrait('#1c2633', '#94a3b8', '#451a03');
  const portraitB = makePortrait('#35181c', '#e5c17b', '#2e1608');

  // 14. Sky Domes (BackSide spheres)
  const makeSky = (stops: [number, string][], stars = false) => {
    const [skC, skCtx] = makeCanvas(256, 256);
    const grad = skCtx.createLinearGradient(0, 0, 0, 256);
    for (const [pos, col] of stops) grad.addColorStop(pos, col);
    skCtx.fillStyle = grad;
    skCtx.fillRect(0, 0, 256, 256);
    if (stars) {
      const sr = seededRand(909);
      for (let i = 0; i < 140; i++) {
        const y = sr() * 145;
        skCtx.fillStyle = `rgba(255,255,255,${0.35 + sr() * 0.65})`;
        skCtx.fillRect(sr() * 256, y, 2, 2);
      }
    }
    return reg(finalize(skC, 1, 1, 1, true));
  };

  const skySunset = makeSky(
    [
      [0, '#09112b'],
      [0.35, '#1d356b'],
      [0.62, '#9a346d'],
      [0.78, '#f97316'],
      [1, '#fde68a'],
    ],
    true,
  );
  const skyDay = makeSky([
    [0, '#0369a1'],
    [0.45, '#38bdf8'],
    [0.78, '#bae6fd'],
    [1, '#fef9c3'],
  ]);
  const skyCosmic = makeSky(
    [
      [0, '#050816'],
      [0.4, '#13183a'],
      [0.72, '#2e1065'],
      [1, '#0c4a6e'],
    ],
    true,
  );

  cachedPack = {
    studs,
    grass,
    sand,
    brick,
    wood,
    carpet,
    wallpaper,
    tarmac,
    container,
    arenaTile,
    contactShadow,
    faceSmile,
    portraitA,
    portraitB,
    skySunset,
    skyDay,
    skyCosmic,
    dispose: () => {
      refCount = Math.max(0, refCount - 1);
      if (refCount === 0 && cachedPack) {
        list.forEach((t) => t.dispose());
        cachedPack = null;
      }
    },
  };
  return cachedPack;
}
