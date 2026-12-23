import * as THREE from 'three';

export interface JadeSightTextures {
  flagstoneColor: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  flagstoneRough: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  bronzeColor: THREE.CanvasTexture;
  bronzeRough: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofTileColor: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  lanternColor: THREE.CanvasTexture;
  emberSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createJadeSightTextures(maxAnisotropy: number): JadeSightTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. Mossy courtyard flagstones (Color + Bump + Roughness)
  const randFlag = seededRand(101);
  const [fColC, fCol] = createCanvas(512, 512);
  const [fBmpC, fBmp] = createCanvas(512, 512);
  const [fRghC, fRgh] = createCanvas(512, 512);

  fCol.fillStyle = '#25241e';
  fCol.fillRect(0, 0, 512, 512);
  fBmp.fillStyle = '#282828';
  fBmp.fillRect(0, 0, 512, 512);
  fRgh.fillStyle = '#e5e5e5';
  fRgh.fillRect(0, 0, 512, 512);

  const rows = 4;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = r % 2 === 0 ? 0 : 64;
    for (let c = -1; c <= cols; c++) {
      const x = c * (512 / cols) + offset + 5;
      const y = r * rowH + 5;
      const w = 512 / cols - 10;
      const h = rowH - 10;

      const base = 66 + Math.floor(randFlag() * 34);
      const warm = Math.floor(randFlag() * 14);
      const cr = Math.min(255, base + warm);
      const cg = Math.min(255, base + Math.floor(warm * 0.72));
      const cb = Math.min(255, base - 4 + Math.floor(randFlag() * 10));
      fCol.fillStyle = `rgb(${cr},${cg},${cb})`;
      fCol.fillRect(x, y, w, h);

      // Subtle bevel edge highlight
      fCol.strokeStyle = `rgba(170,158,132,0.22)`;
      fCol.lineWidth = 3;
      fCol.strokeRect(x + 2, y + 2, w - 4, h - 4);

      const bv = 175 + Math.floor(randFlag() * 55);
      fBmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      fBmp.fillRect(x, y, w, h);

      const rv = 165 + Math.floor(randFlag() * 50);
      fRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
      fRgh.fillRect(x, y, w, h);

      // Fine granite grain speckles
      for (let i = 0; i < 65; i++) {
        const sx = x + randFlag() * w;
        const sy = y + randFlag() * h;
        const sr = 1 + randFlag() * 3.5;
        const dark = randFlag() > 0.45;
        fCol.fillStyle = dark ? 'rgba(28,25,20,0.25)' : 'rgba(155,145,120,0.18)';
        fCol.fillRect(sx, sy, sr, sr);
        fBmp.fillStyle = dark ? 'rgba(90,90,90,0.35)' : 'rgba(240,240,240,0.25)';
        fBmp.fillRect(sx, sy, sr, sr);
      }

      // Moss crevices near stone edges
      if (randFlag() > 0.32) {
        const mx = x + randFlag() * w;
        const my = randFlag() > 0.5 ? y + 2 : y + h - 4;
        const mr = 10 + randFlag() * 18;
        const grad = fCol.createRadialGradient(mx, my, 1, mx, my, mr);
        grad.addColorStop(0, 'rgba(62,84,48,0.68)');
        grad.addColorStop(1, 'rgba(62,84,48,0)');
        fCol.fillStyle = grad;
        fCol.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      }

      // Occasional hairline crack
      if (randFlag() > 0.55) {
        fCol.strokeStyle = 'rgba(24,22,18,0.55)';
        fCol.lineWidth = 1.5;
        fCol.beginPath();
        fCol.moveTo(x + randFlag() * w, y);
        fCol.lineTo(x + randFlag() * w, y + h * 0.55);
        fCol.lineTo(x + randFlag() * w, y + h);
        fCol.stroke();

        fBmp.strokeStyle = 'rgba(30,30,30,0.85)';
        fBmp.lineWidth = 2;
        fBmp.beginPath();
        fBmp.moveTo(x + randFlag() * w, y);
        fBmp.lineTo(x + randFlag() * w, y + h);
        fBmp.stroke();
      }
    }
  }

  // Soft mossy patches in mortar lines
  for (let i = 0; i < 40; i++) {
    const mx = randFlag() * 512;
    const my = Math.floor(randFlag() * 4) * rowH;
    const grad = fCol.createRadialGradient(mx, my, 2, mx, my, 18);
    grad.addColorStop(0, 'rgba(72,96,52,0.55)');
    grad.addColorStop(1, 'rgba(72,96,52,0)');
    fCol.fillStyle = grad;
    fCol.fillRect(mx - 18, my - 18, 36, 36);
  }

  const flagstoneColor = track(finalizeTexture(fColC, aniso, true, 12, 12));
  const flagstoneBump = track(finalizeTexture(fBmpC, aniso, false, 12, 12));
  const flagstoneRough = track(finalizeTexture(fRghC, aniso, false, 12, 12));

  // 2. Carved temple pillar / arch stone
  const randStn = seededRand(202);
  const [sColC, sCol] = createCanvas(256, 256);
  const [sBmpC, sBmp] = createCanvas(256, 256);
  sCol.fillStyle = '#5c584e';
  sCol.fillRect(0, 0, 256, 256);
  sBmp.fillStyle = '#909090';
  sBmp.fillRect(0, 0, 256, 256);

  // Subtle strata + carved Greek-key / cloud scroll bands
  for (let y = 0; y < 256; y += 8) {
    const shade = 78 + Math.floor(randStn() * 26);
    sCol.fillStyle = `rgb(${shade + 6},${shade + 2},${shade - 6})`;
    sCol.fillRect(0, y, 256, 8);
  }
  sCol.strokeStyle = 'rgba(38,34,26,0.55)';
  sCol.lineWidth = 3;
  sBmp.strokeStyle = '#383838';
  sBmp.lineWidth = 4;
  for (const bandY of [40, 128, 216]) {
    sCol.strokeRect(0, bandY - 12, 256, 24);
    sBmp.strokeRect(0, bandY - 12, 256, 24);
    for (let x = 0; x < 256; x += 32) {
      sCol.strokeRect(x + 5, bandY - 7, 22, 14);
      sBmp.strokeRect(x + 5, bandY - 7, 22, 14);
    }
  }
  // Weathering specks & faint moss streaks
  for (let i = 0; i < 420; i++) {
    const x = randStn() * 256;
    const y = randStn() * 256;
    const moss = randStn() > 0.88;
    sCol.fillStyle = moss
      ? 'rgba(66,86,52,0.34)'
      : randStn() > 0.5
        ? 'rgba(28,26,20,0.2)'
        : 'rgba(182,170,145,0.16)';
    sCol.fillRect(x, y, moss ? 6 : 2.5, moss ? 10 : 2.5);
  }
  const stoneColor = track(finalizeTexture(sColC, aniso, true, 1, 2));
  const stoneBump = track(finalizeTexture(sBmpC, aniso, false, 1, 2));

  // 3. Aged temple bronze & patina
  const randBrz = seededRand(303);
  const [bColC, bCol] = createCanvas(256, 256);
  const [bRghC, bRgh] = createCanvas(256, 256);
  bCol.fillStyle = '#4e3c28';
  bCol.fillRect(0, 0, 256, 256);
  bRgh.fillStyle = '#626262';
  bRgh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 360; i++) {
    const x = randBrz() * 256;
    const y = randBrz() * 256;
    const w = 10 + randBrz() * 44;
    const patina = randBrz() > 0.82;
    bCol.fillStyle = patina
      ? 'rgba(60,118,98,0.22)'
      : randBrz() > 0.45
        ? 'rgba(146,112,62,0.18)'
        : 'rgba(32,22,12,0.26)';
    bCol.fillRect(x, y, w, 2 + randBrz() * 4);
    bRgh.fillStyle = patina ? 'rgba(205,205,205,0.35)' : 'rgba(72,72,72,0.25)';
    bRgh.fillRect(x, y, w, 3);
  }
  const bronzeColor = track(finalizeTexture(bColC, aniso, true, 1, 1));
  const bronzeRough = track(finalizeTexture(bRghC, aniso, false, 1, 1));

  // 4. Dark carved walnut wood grain (gun stock)
  const randWd = seededRand(404);
  const [wColC, wCol] = createCanvas(256, 256);
  const [wBmpC, wBmp] = createCanvas(256, 256);
  wCol.fillStyle = '#3a2214';
  wCol.fillRect(0, 0, 256, 256);
  wBmp.fillStyle = '#808080';
  wBmp.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 10 + Math.cos(y * 0.04) * 6;
    wCol.fillStyle = randWd() > 0.45 ? 'rgba(92,54,28,0.32)' : 'rgba(24,12,6,0.34)';
    wCol.fillRect(0, y, 256, 1 + (wave > 0 ? 1 : 0));
    wBmp.fillStyle = randWd() > 0.5 ? 'rgba(180,180,180,0.25)' : 'rgba(70,70,70,0.25)';
    wBmp.fillRect(0, y, 256, 1.5);
  }
  // Subtle diamond grip checkering band
  wCol.strokeStyle = 'rgba(186,142,68,0.24)';
  wCol.lineWidth = 1;
  for (let i = -256; i < 512; i += 14) {
    wCol.beginPath();
    wCol.moveTo(i, 160);
    wCol.lineTo(i + 96, 256);
    wCol.stroke();
    wCol.beginPath();
    wCol.moveTo(i + 96, 160);
    wCol.lineTo(i, 256);
    wCol.stroke();
  }
  const woodColor = track(finalizeTexture(wColC, aniso, true, 1, 1));
  const woodBump = track(finalizeTexture(wBmpC, aniso, false, 1, 1));

  // 5. Curved glazed temple roof tiles (dark slate-jade)
  const [rColC, rCol] = createCanvas(256, 256);
  const [rBmpC, rBmp] = createCanvas(256, 256);
  rCol.fillStyle = '#252e29';
  rCol.fillRect(0, 0, 256, 256);
  rBmp.fillStyle = '#555555';
  rBmp.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    const grad = rCol.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, '#181f1b');
    grad.addColorStop(0.45, '#3b4a42');
    grad.addColorStop(0.75, '#2b3630');
    grad.addColorStop(1, '#121815');
    rCol.fillStyle = grad;
    rCol.fillRect(x, 0, 24, 256);

    const bGrad = rBmp.createLinearGradient(x, 0, x + 24, 0);
    bGrad.addColorStop(0, '#303030');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1, '#303030');
    rBmp.fillStyle = bGrad;
    rBmp.fillRect(x, 0, 24, 256);
  }
  for (let y = 0; y < 256; y += 36) {
    rCol.fillStyle = 'rgba(10,12,10,0.45)';
    rCol.fillRect(0, y, 256, 4);
    rBmp.fillStyle = '#202020';
    rBmp.fillRect(0, y, 256, 5);
  }
  const roofTileColor = track(finalizeTexture(rColC, aniso, true, 3, 1.5));
  const roofTileBump = track(finalizeTexture(rBmpC, aniso, false, 3, 1.5));

  // 6. Paper lantern texture with bamboo ribs
  const [lColC, lCol] = createCanvas(128, 128);
  const lGrad = lCol.createLinearGradient(0, 0, 0, 128);
  lGrad.addColorStop(0, '#d95f18');
  lGrad.addColorStop(0.35, '#ffaa3b');
  lGrad.addColorStop(0.55, '#ffd470');
  lGrad.addColorStop(0.8, '#e87320');
  lGrad.addColorStop(1, '#a93a10');
  lCol.fillStyle = lGrad;
  lCol.fillRect(0, 0, 128, 128);
  lCol.strokeStyle = 'rgba(72,26,8,0.45)';
  lCol.lineWidth = 2;
  for (let y = 16; y < 128; y += 18) {
    lCol.beginPath();
    lCol.moveTo(0, y);
    lCol.lineTo(128, y);
    lCol.stroke();
  }
  for (let x = 0; x < 128; x += 24) {
    lCol.strokeStyle = 'rgba(92,38,12,0.22)';
    lCol.beginPath();
    lCol.moveTo(x, 0);
    lCol.lineTo(x, 128);
    lCol.stroke();
  }
  const lanternColor = track(finalizeTexture(lColC, aniso, true, 1, 1));

  // 7. Radial amber ember sprite
  const [eC, eCtx] = createCanvas(64, 64);
  const eg = eCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  eg.addColorStop(0, 'rgba(255,248,200,1)');
  eg.addColorStop(0.28, 'rgba(255,168,54,0.9)');
  eg.addColorStop(0.65, 'rgba(210,82,18,0.35)');
  eg.addColorStop(1, 'rgba(210,82,18,0)');
  eCtx.fillStyle = eg;
  eCtx.fillRect(0, 0, 64, 64);
  const emberSprite = track(new THREE.CanvasTexture(eC));
  emberSprite.colorSpace = THREE.SRGBColorSpace;
  emberSprite.needsUpdate = true;

  // 8. Soft radial contact shadow
  const [shC, shCtx] = createCanvas(64, 64);
  const shg = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  shg.addColorStop(0, 'rgba(8,8,6,0.68)');
  shg.addColorStop(0.6, 'rgba(8,8,6,0.32)');
  shg.addColorStop(1, 'rgba(8,8,6,0)');
  shCtx.fillStyle = shg;
  shCtx.fillRect(0, 0, 64, 64);
  const contactShadow = track(new THREE.CanvasTexture(shC));
  contactShadow.colorSpace = THREE.NoColorSpace;
  contactShadow.needsUpdate = true;

  // 9. Golden-dusk misty mountain sky dome gradient
  const [skC, sk] = createCanvas(512, 256);
  const skGrad = sk.createLinearGradient(0, 0, 0, 256);
  skGrad.addColorStop(0.0, '#1e242c');
  skGrad.addColorStop(0.25, '#3b352d');
  skGrad.addColorStop(0.46, '#845d36');
  skGrad.addColorStop(0.56, '#c8924d');
  skGrad.addColorStop(0.64, '#dfb46a');
  skGrad.addColorStop(0.76, '#9b7444');
  skGrad.addColorStop(1.0, '#3a2f22');
  sk.fillStyle = skGrad;
  sk.fillRect(0, 0, 512, 256);

  // Subtle sun haze behind the northern paifang arch
  const sun = sk.createRadialGradient(256, 150, 8, 256, 150, 120);
  sun.addColorStop(0, 'rgba(255,242,196,0.88)');
  sun.addColorStop(0.32, 'rgba(244,186,92,0.45)');
  sun.addColorStop(1, 'rgba(244,186,92,0)');
  sk.fillStyle = sun;
  sk.fillRect(100, 30, 312, 226);

  // Soft misty cloud wisps
  const randSk = seededRand(707);
  for (let i = 0; i < 18; i++) {
    const cx = randSk() * 512;
    const cy = 65 + randSk() * 75;
    const rx = 38 + randSk() * 72;
    const ry = 8 + randSk() * 14;
    const cg = sk.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(245,204,132,0.16)');
    cg.addColorStop(1, 'rgba(245,204,132,0)');
    sk.fillStyle = cg;
    sk.save();
    sk.translate(cx, cy);
    sk.scale(1, ry / rx);
    sk.beginPath();
    sk.arc(0, 0, rx, 0, Math.PI * 2);
    sk.fill();
    sk.restore();
  }
  const skyDome = track(new THREE.CanvasTexture(skC));
  skyDome.colorSpace = THREE.SRGBColorSpace;
  skyDome.wrapS = THREE.RepeatWrapping;
  skyDome.wrapT = THREE.ClampToEdgeWrapping;
  skyDome.needsUpdate = true;

  return {
    flagstoneColor,
    flagstoneBump,
    flagstoneRough,
    stoneColor,
    stoneBump,
    bronzeColor,
    bronzeRough,
    woodColor,
    woodBump,
    roofTileColor,
    roofTileBump,
    lanternColor,
    emberSprite,
    contactShadow,
    skyDome,
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}
