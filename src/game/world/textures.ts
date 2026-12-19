import * as THREE from 'three';

export interface MaterialLibrary {
  floorTile: THREE.MeshStandardMaterial;
  floorConcrete: THREE.MeshStandardMaterial;
  floorGrass: THREE.MeshStandardMaterial;
  floorWood: THREE.MeshStandardMaterial;
  wallPlaster: THREE.MeshStandardMaterial;
  wallBrick: THREE.MeshStandardMaterial;
  wallBathroomTile: THREE.MeshStandardMaterial;
  ceilingAcoustic: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodDesk: THREE.MeshStandardMaterial;
  metalLocker: THREE.MeshStandardMaterial;
  metalChrome: THREE.MeshStandardMaterial;
  metalRust: THREE.MeshStandardMaterial;
  doorWood: THREE.MeshStandardMaterial;
  doorSteel: THREE.MeshStandardMaterial;
  chalkboard: THREE.MeshStandardMaterial;
  glassWindow: THREE.MeshPhysicalMaterial;
  mirror: THREE.MeshStandardMaterial;
  fabricSeat: THREE.MeshStandardMaterial;
  bloodDecal: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

function createLinoleumTileMaps(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const tiles = 4;
  const step = 512 / tiles;

  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = alt ? '#b8b3a6' : '#9c9689';
      ctx.fillRect(x * step, y * step, step, step);
      bctx.fillStyle = '#dcdcdc';
      bctx.fillRect(x * step, y * step, step, step);

      // Subtle speckles
      for (let i = 0; i < 65; i++) {
        const sx = x * step + Math.random() * step;
        const sy = y * step + Math.random() * step;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,55,48,0.14)' : 'rgba(255,250,240,0.12)';
        ctx.fillRect(sx, sy, 2 + Math.random() * 2, 2 + Math.random() * 2);
      }
      // Grout lines
      ctx.strokeStyle = '#5a564f';
      ctx.lineWidth = 3;
      ctx.strokeRect(x * step, y * step, step, step);
      bctx.strokeStyle = '#404040';
      bctx.lineWidth = 4;
      bctx.strokeRect(x * step, y * step, step, step);
    }
  }

  return {
    map: configureTex(c, 8, 8, true, maxAniso),
    bump: configureTex(bc, 8, 8, false, maxAniso),
  };
}

function createPlasterWallMaps(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Two-tone institutional school wall (upper cream/sage, lower wainscot)
  ctx.fillStyle = '#c8c3b5';
  ctx.fillRect(0, 0, 512, 330);
  ctx.fillStyle = '#6c756d';
  ctx.fillRect(0, 330, 512, 182);
  // Chair rail stripe
  ctx.fillStyle = '#494e4a';
  ctx.fillRect(0, 322, 512, 12);

  bctx.fillStyle = '#a0a0a0';
  bctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#ffffff';
  bctx.fillRect(0, 322, 512, 12);

  // Weathering & grime noise
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(30,30,28,0.045)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, y, 4 + Math.random() * 10, 2 + Math.random() * 6);
    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,120,120,0.2)' : 'rgba(190,190,190,0.2)';
    bctx.fillRect(x, y, 3, 3);
  }

  return {
    map: configureTex(c, 2, 1, true, maxAniso),
    bump: configureTex(bc, 2, 1, false, maxAniso),
  };
}

function createBrickMaps(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#5c5852';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#333333';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const bh = 512 / rows;
  const bw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 80 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${shade + 35}, ${Math.floor(shade * 0.65)}, ${Math.floor(shade * 0.52)})`;
      ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      bctx.fillStyle = '#cfcfcf';
      bctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }

  return {
    map: configureTex(c, 3, 2, true, maxAniso),
    bump: configureTex(bc, 3, 2, false, maxAniso),
  };
}

function createWoodMap(baseHex: string, grainHex: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 42; i++) {
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    const y = Math.random() * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 14, 170, y + (Math.random() - 0.5) * 14, 256, y);
    ctx.stroke();
  }
  return configureTex(c, 1, 1, true, maxAniso);
}

function createAcousticCeilingMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d4d0c5';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9e9b92';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = 'rgba(70,68,62,0.22)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return configureTex(c, 8, 8, true, maxAniso);
}

function createBathroomTileMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#aab9b8';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  ctx.strokeStyle = '#607070';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = Math.random() > 0.2 ? '#b4c2c0' : '#9eb0ae';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      ctx.strokeRect(x, y, step, step);
    }
  }
  return configureTex(c, 4, 2, true, maxAniso);
}

function createGrassMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2d3b27';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#3a4b31' : '#222e1d';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
  }
  return configureTex(c, 22, 22, true, maxAniso);
}

function createChalkboardMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#1b3126';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle chalk dust
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = 'rgba(230,240,235,0.035)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 18, 4);
  }
  ctx.fillStyle = 'rgba(240,245,240,0.78)';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('OAKRIDGE HIGH — SENIOR STUDY', 32, 48);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(230,235,230,0.65)';
  ctx.fillText('Detention & Yearbook Cleanup: 2:45 PM - 5:00 PM', 32, 84);
  ctx.fillText('West Wing Exit Locked After 6:00 PM (Security)', 32, 112);
  ctx.fillStyle = 'rgba(255,190,190,0.6)';
  ctx.fillText('DO NOT ENTER SUB-STORAGE / BOILER ALONE', 32, 165);
  return configureTex(c, 1, 1, true, maxAniso);
}

function createBloodMessageMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(130, 12, 16, 0.85)';
  ctx.font = 'bold 34px serif';
  ctx.fillText("IT HEARS YOU RUN", 68, 95);
  ctx.font = '24px serif';
  ctx.fillText("HIDE IN THE DARK", 115, 148);
  for (let i = 0; i < 18; i++) {
    const x = 70 + Math.random() * 340;
    const y = 95 + Math.random() * 60;
    ctx.fillRect(x, y, 3, 18 + Math.random() * 40);
  }
  return configureTex(c, 1, 1, true, maxAniso);
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): MaterialLibrary {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const linoleum = createLinoleumTileMaps(maxAniso);
  const plaster = createPlasterWallMaps(maxAniso);
  const brick = createBrickMaps(maxAniso);
  const woodOak = createWoodMap('#6d4c34', 'rgba(42,26,14,0.45)', maxAniso);
  const woodDesk = createWoodMap('#a57c52', 'rgba(65,42,22,0.35)', maxAniso);
  const ceilingTex = createAcousticCeilingMap(maxAniso);
  const bathTex = createBathroomTileMap(maxAniso);
  const grassTex = createGrassMap(maxAniso);
  const chalkTex = createChalkboardMap(maxAniso);
  const bloodTex = createBloodMessageMap(maxAniso);

  const floorTile = new THREE.MeshStandardMaterial({
    map: linoleum.map,
    bumpMap: linoleum.bump,
    bumpScale: 0.015,
    roughness: 0.35,
    metalness: 0.05,
  });

  const floorConcrete = new THREE.MeshStandardMaterial({
    color: 0x5c5e60,
    roughness: 0.88,
    metalness: 0.05,
  });

  const floorGrass = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.94,
    metalness: 0.0,
  });

  const floorWood = new THREE.MeshStandardMaterial({
    map: woodOak,
    roughness: 0.55,
    metalness: 0.04,
  });

  const wallPlaster = new THREE.MeshStandardMaterial({
    map: plaster.map,
    bumpMap: plaster.bump,
    bumpScale: 0.02,
    roughness: 0.78,
    metalness: 0.02,
  });

  const wallBrick = new THREE.MeshStandardMaterial({
    map: brick.map,
    bumpMap: brick.bump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });

  const wallBathroomTile = new THREE.MeshStandardMaterial({
    map: bathTex,
    roughness: 0.28,
    metalness: 0.08,
  });

  const ceilingAcoustic = new THREE.MeshStandardMaterial({
    map: ceilingTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    map: woodOak,
    color: 0x8b6e56,
    roughness: 0.62,
    metalness: 0.05,
  });

  const woodDeskMat = new THREE.MeshStandardMaterial({
    map: woodDesk,
    roughness: 0.48,
    metalness: 0.05,
  });

  const metalLocker = new THREE.MeshStandardMaterial({
    color: 0x3b4f62,
    roughness: 0.42,
    metalness: 0.68,
  });

  const metalChrome = new THREE.MeshStandardMaterial({
    color: 0xd0d6dc,
    roughness: 0.18,
    metalness: 0.92,
  });

  const metalRust = new THREE.MeshStandardMaterial({
    color: 0x4b3d35,
    roughness: 0.72,
    metalness: 0.65,
  });

  const doorWood = new THREE.MeshStandardMaterial({
    map: woodOak,
    color: 0x9b704c,
    roughness: 0.52,
    metalness: 0.06,
  });

  const doorSteel = new THREE.MeshStandardMaterial({
    color: 0x4a5058,
    roughness: 0.45,
    metalness: 0.75,
  });

  const chalkboard = new THREE.MeshStandardMaterial({
    map: chalkTex,
    roughness: 0.85,
    metalness: 0.02,
  });

  const glassWindow = new THREE.MeshPhysicalMaterial({
    color: 0xcbe4f5,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.38,
    depthWrite: false,
  });

  const mirror = new THREE.MeshStandardMaterial({
    color: 0xcad6df,
    roughness: 0.05,
    metalness: 0.96,
    envMapIntensity: 1.4,
  });

  const fabricSeat = new THREE.MeshStandardMaterial({
    color: 0x354354,
    roughness: 0.86,
    metalness: 0.02,
  });

  const bloodDecal = new THREE.MeshStandardMaterial({
    map: bloodTex,
    transparent: true,
    roughness: 0.2,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const allMaterials = [
    floorTile,
    floorConcrete,
    floorGrass,
    floorWood,
    wallPlaster,
    wallBrick,
    wallBathroomTile,
    ceilingAcoustic,
    woodDark,
    woodDeskMat,
    metalLocker,
    metalChrome,
    metalRust,
    doorWood,
    doorSteel,
    chalkboard,
    glassWindow,
    mirror,
    fabricSeat,
    bloodDecal,
  ];

  const allTextures = [
    linoleum.map,
    linoleum.bump,
    plaster.map,
    plaster.bump,
    brick.map,
    brick.bump,
    woodOak,
    woodDesk,
    ceilingTex,
    bathTex,
    grassTex,
    chalkTex,
    bloodTex,
  ];

  return {
    floorTile,
    floorConcrete,
    floorGrass,
    floorWood,
    wallPlaster,
    wallBrick,
    wallBathroomTile,
    ceilingAcoustic,
    woodDark,
    woodDesk: woodDeskMat,
    metalLocker,
    metalChrome,
    metalRust,
    doorWood,
    doorSteel,
    chalkboard,
    glassWindow,
    mirror,
    fabricSeat,
    bloodDecal,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
