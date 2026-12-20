import * as THREE from 'three';

// VERTICAL PORTRAIT COURT (GTA 1 Top-Down Orientation)
// X axis: left/right width (-COURT_W/2 .. +COURT_W/2)
// Z axis: top/bottom length (-COURT_L/2 .. +COURT_L/2)
//   TOP hoop  (z = TOP_HOOP_Z, negative Z): P1 Blue ATTACKS, P2 Red DEFENDS
//   BOT hoop  (z = BOT_HOOP_Z, positive Z): P2 Red ATTACKS, P1 Blue DEFENDS
export const COURT_W = 11.6;
export const COURT_L = 17.8;
export const HOOP_Y = 3.5;
export const TOP_HOOP_Z = -7.25;
export const BOT_HOOP_Z = 7.25;
export const BACKBOARD_OFFSET = 0.62;
export const RIM_RADIUS = 0.5;
export const THREE_PT_RADIUS = 5.1;

export interface HooperRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
}

export interface HoopRig {
  root: THREE.Group;
  netPivot: THREE.Group;
  rimPivot: THREE.Group;
  sway: number;
  swayV: number;
  rimDip: number;
}

export interface ArenaRefs {
  crowdMesh: THREE.InstancedMesh;
  crowdBasePositions: { x: number; y: number; z: number; phase: number; speed: number }[];
  scoreCanvas: HTMLCanvasElement;
  scoreCtx: CanvasRenderingContext2D;
  scoreTex: THREE.CanvasTexture;
}

export function createCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1568;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm maple hardwood planks running vertically along the court
  ctx.fillStyle = '#cf8f4a';
  ctx.fillRect(0, 0, w, h);

  const plankW = 32;
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let col = 0; col < w / plankW; col++) {
    const x = col * plankW;
    let y = -rand() * 180;
    while (y < h) {
      const ph = 150 + rand() * 190;
      const shade = Math.floor((rand() - 0.5) * 28);
      const r = Math.min(255, Math.max(0, 206 + shade));
      const g = Math.min(255, Math.max(0, 146 + Math.floor(shade * 0.85)));
      const b = Math.min(255, Math.max(0, 78 + Math.floor(shade * 0.6)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, plankW, ph);
      ctx.fillStyle = `rgba(115, 62, 16, ${0.06 + rand() * 0.08})`;
      ctx.fillRect(x + rand() * (plankW - 5), y, 2 + rand() * 3, ph);
      ctx.strokeStyle = 'rgba(92, 48, 12, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, plankW, ph);
      y += ph;
    }
  }

  const tx = (wx: number) => ((wx + COURT_W / 2) / COURT_W) * w;
  const ty = (wz: number) => ((wz + COURT_L / 2) / COURT_L) * h;
  const sx = w / COURT_W;
  const sy = h / COURT_L;

  // Outer boundary
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(tx(-COURT_W / 2 + 0.3), ty(-COURT_L / 2 + 0.3), (COURT_W - 0.6) * sx, (COURT_L - 0.6) * sy);

  // Top & Bottom Painted Keys
  const keyW = 4.4;
  const keyL = 3.8;
  // Top key (Red defends)
  ctx.fillStyle = 'rgba(220, 38, 38, 0.82)';
  ctx.fillRect(tx(-keyW / 2), ty(-COURT_L / 2 + 0.3), keyW * sx, keyL * sy);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(tx(-keyW / 2), ty(-COURT_L / 2 + 0.3), keyW * sx, keyL * sy);

  // Bottom key (Blue defends)
  ctx.fillStyle = 'rgba(2, 132, 199, 0.82)';
  ctx.fillRect(tx(-keyW / 2), ty(COURT_L / 2 - 0.3 - keyL), keyW * sx, keyL * sy);
  ctx.strokeRect(tx(-keyW / 2), ty(COURT_L / 2 - 0.3 - keyL), keyW * sx, keyL * sy);

  // Free throw circles
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(-COURT_L / 2 + 0.3 + keyL), 1.45 * sx, 1.45 * sy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(COURT_L / 2 - 0.3 - keyL), 1.45 * sx, 1.45 * sy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Half-court line
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(tx(-COURT_W / 2 + 0.3), ty(0));
  ctx.lineTo(tx(COURT_W / 2 - 0.3), ty(0));
  ctx.stroke();

  // Center court emblem
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(0), 1.95 * sx, 1.95 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 76px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1v1', tx(0), ty(0) - 20);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 42px Fredoka, sans-serif';
  ctx.fillText('3D', tx(0), ty(0) + 46);

  // Bold 3-Point Arcs around both hoops
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 12;
  // Top hoop arc (curves downward toward center)
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(TOP_HOOP_Z), THREE_PT_RADIUS * sx, THREE_PT_RADIUS * sy, 0, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.stroke();
  // Bottom hoop arc (curves upward toward center)
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(BOT_HOOP_Z), THREE_PT_RADIUS * sx, THREE_PT_RADIUS * sy, 0, 1.08 * Math.PI, 1.92 * Math.PI);
  ctx.stroke();

  // Subtle direction chevrons in keys
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.font = '900 36px monospace';
  ctx.fillText('3PT', tx(-3.6), ty(TOP_HOOP_Z + 3.2));
  ctx.fillText('3PT', tx(3.6), ty(BOT_HOOP_Z - 3.2));

  // Glossy hardwood reflection vignette
  const sheen = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, h * 0.56);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.2)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createBasketballTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ea6a17';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(110, 38, 6, 0.25)';
  for (let i = 0; i < 2000; i++) ctx.fillRect((i * 73) % w, (i * 137) % h, 2, 2);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
  ctx.moveTo(0, 0); ctx.lineTo(0, h);
  ctx.moveTo(w, 0); ctx.lineTo(w, h);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(w * 0.25, h / 2, h * 0.48, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.75, h / 2, h * 0.48, Math.PI * 0.6, Math.PI * 1.4);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createJerseyTexture(bgHex: string, stripeHex: string, num: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 26, 256);
  ctx.fillRect(230, 0, 26, 256);
  ctx.fillRect(0, 224, 256, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(num, 128, 128);
  ctx.fillText(num, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Chunky GTA-1 top-down readable composite 3D hooper (broad shoulders, bright headband, bold #1/#2 jersey)
 */
export function createHooper(id: 1 | 2, shadowTex: THREE.CanvasTexture): HooperRig {
  const isBlue = id === 1;
  const primary = isBlue ? '#0ea5e9' : '#ef4444';
  const dark = isBlue ? '#0369a1' : '#991b1b';
  const skinColor = isBlue ? 0xf5c89e : 0xe4aa7a;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65, metalness: 0.02 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.72, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: isBlue ? 0x38bdf8 : 0xf87171, roughness: 0.28, metalness: 0.14 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const jerseyTex = createJerseyTexture(primary, '#f8fafc', isBlue ? '1' : '2');
  const torsoMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.55, metalness: 0.05 });

  // Slightly wider shoulders so players read crisply from overhead GTA-1 view!
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.82, 0.52), [
    shortsMat, shortsMat, torsoMat, shortsMat, torsoMat, torsoMat,
  ]);
  torso.position.y = 1.28;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.52), shortsMat);
  shorts.position.y = 0.72;
  shorts.castShadow = true;
  bodyGroup.add(shorts);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  bodyGroup.add(head);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 24), accentMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 2.1;
  bodyGroup.add(band);

  // Facing +X in local rig space
  const eyeGeo = new THREE.SphereGeometry(0.048, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(0.31, 2.02, 0.13);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.31, 2.02, -0.13);
  bodyGroup.add(eyeL, eyeR);

  // Forward arrow badge on headband for super crisp GTA-1 facing read
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), accentMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.42, 2.1, 0);
  bodyGroup.add(nose);

  const makeLeg = (zOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.66, zOff);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.56, 10), skinMat);
    calf.position.y = -0.28;
    calf.castShadow = true;
    legPivot.add(calf);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.22), shoeMat);
    shoe.position.set(0.1, -0.58, 0);
    legPivot.add(shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(0.2);
  const rightLeg = makeLeg(-0.2);
  bodyGroup.add(leftLeg, rightLeg);

  const makeArm = (zOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 1.56, zOff);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.72, 10), skinMat);
    sleeve.position.y = -0.32;
    sleeve.castShadow = true;
    armPivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), skinMat);
    hand.position.y = -0.66;
    armPivot.add(hand);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 10), accentMat);
    wrist.position.y = -0.52;
    armPivot.add(wrist);
    return armPivot;
  };
  const leftArm = makeArm(0.5);
  const rightArm = makeArm(-0.5);
  bodyGroup.add(leftArm, rightArm);

  // Ground shadow + glowing team ring
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 1.85),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 30),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  root.add(ring);

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, shadow, ring };
}

/**
 * Vertical Hoop Assembly positioned along the Z axis (top = -Z, bottom = +Z)
 */
export function createHoopAssembly(isBottom: boolean): HoopRig {
  const root = new THREE.Group();
  const dir = isBottom ? 1 : -1;
  const hoopZ = isBottom ? BOT_HOOP_Z : TOP_HOOP_Z;
  const padColor = isBottom ? 0x0ea5e9 : 0xef4444;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.34 });
  const padMat = new THREE.MeshStandardMaterial({ color: padColor, roughness: 0.5, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.65, roughness: 0.28 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });

  // Stanchion base outside baseline
  const baseZ = hoopZ + dir * 2.05;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.3), padMat);
  base.position.set(0, 0.35, baseZ);
  base.castShadow = true;
  root.add(base);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 0.3), steelMat);
  post.position.set(0, 2.0, baseZ - dir * 0.2);
  post.castShadow = true;
  root.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 1.85), steelMat);
  arm.position.set(0, HOOP_Y + 0.45, hoopZ + dir * 1.25);
  arm.rotation.x = dir * 0.16;
  arm.castShadow = true;
  root.add(arm);

  // Clear tempered glass backboard perpendicular to Z
  const boardZ = hoopZ + dir * BACKBOARD_OFFSET;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.7, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.36,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    }),
  );
  glass.position.set(0, HOOP_Y + 0.58, boardZ);
  root.add(glass);

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.1, 0.12), whiteMat);
  topBar.position.set(0, HOOP_Y + 1.44, boardZ);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.1, 0.12), whiteMat);
  botBar.position.set(0, HOOP_Y - 0.28, boardZ);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.74, 0.12), whiteMat);
  sideL.position.set(-1.4, HOOP_Y + 0.58, boardZ);
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.74, 0.12), whiteMat);
  sideR.position.set(1.4, HOOP_Y + 0.58, boardZ);
  root.add(topBar, botBar, sideL, sideR);

  // Rim & Animated Net
  const rimPivot = new THREE.Group();
  rimPivot.position.set(0, HOOP_Y, hoopZ);
  root.add(rimPivot);

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.24), rimMat);
  bracket.position.set(0, -0.02, dir * (RIM_RADIUS + 0.08));
  rimPivot.add(bracket);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_RADIUS, 0.06, 12, 32), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  rimPivot.add(rim);

  const netPivot = new THREE.Group();
  rimPivot.add(netPivot);
  const netMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(RIM_RADIUS * 0.98, RIM_RADIUS * 0.56, 0.72, 12, 4, true),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    }),
  );
  netMesh.position.y = -0.36;
  netPivot.add(netMesh);

  return { root, netPivot, rimPivot, sway: 0, swayV: 0, rimDip: 0 };
}

export function updateCourtScoreboard(
  arena: ArenaRefs,
  p1Score: number,
  p2Score: number,
  shotClock: number,
  isCpu: boolean,
) {
  const { scoreCtx: ctx, scoreCanvas: c, scoreTex } = arena;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px Fredoka, sans-serif';
  ctx.fillText('P1 BLUE', c.width / 2, 42);
  ctx.font = '900 72px Fredoka, sans-serif';
  ctx.fillText(`${p1Score}`, c.width / 2, 108);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 145, c.width - 36, 90);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('SHOT', c.width / 2, 174);
  ctx.fillStyle = shotClock <= 5 ? '#ef4444' : '#facc15';
  ctx.font = '900 50px monospace';
  ctx.fillText(`${Math.ceil(Math.max(0, shotClock)).toString().padStart(2, '0')}`, c.width / 2, 222);

  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 20px Fredoka, sans-serif';
  ctx.fillText(isCpu ? 'CPU RED' : 'P2 RED', c.width / 2, 276);
  ctx.font = '900 72px Fredoka, sans-serif';
  ctx.fillText(`${p2Score}`, c.width / 2, 342);

  scoreTex.needsUpdate = true;
}

export function createArenaEnvironment(scene: THREE.Scene, maxAnisotropy: number): ArenaRefs {
  // Extended dark stadium apron around the vertical court
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 42),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.88, metalness: 0.08 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.04;
  apron.receiveShadow = true;
  scene.add(apron);

  // Polished maple vertical court floor
  const courtTex = createCourtTexture(maxAnisotropy);
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT_W, COURT_L),
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.3, metalness: 0.05 }),
  );
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  scene.add(court);

  // Glowing side LED perimeter strips flanking the vertical court
  const adRedL = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.55, COURT_L / 2),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4 }),
  );
  adRedL.position.set(-COURT_W / 2 - 0.65, 0.275, -COURT_L / 4);
  const adBlueL = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.55, COURT_L / 2),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0ea5e9, emissiveIntensity: 0.4 }),
  );
  adBlueL.position.set(-COURT_W / 2 - 0.65, 0.275, COURT_L / 4);
  const adRedR = adRedL.clone();
  adRedR.position.x = COURT_W / 2 + 0.65;
  const adBlueR = adBlueL.clone();
  adBlueR.position.x = COURT_W / 2 + 0.65;
  scene.add(adRedL, adBlueL, adRedR, adBlueR);

  // GTA-1 style tiered bleachers framing left & right sidelines!
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.05 });
  for (let side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6 + row * 0.7, 22), stepMat);
      tier.position.set(side * (COURT_W / 2 + 1.8 + row * 1.35), (0.6 + row * 0.7) / 2, 0);
      tier.receiveShadow = true;
      scene.add(tier);
    }
  }

  // Instanced spectators on both sidelines
  const crowdGeo = new THREE.CapsuleGeometry(0.24, 0.44, 4, 8);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02 });
  const rows = 3;
  const perRow = 24;
  const totalCrowd = 2 * rows * perRow;
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, totalCrowd);
  const crowdBasePositions: ArenaRefs['crowdBasePositions'] = [];
  const palette = [0x38bdf8, 0xf87171, 0xfacc15, 0x94a3b8, 0x475569, 0x60a5fa, 0xe2e8f0];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  let idx = 0;
  for (const side of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const x = side * (COURT_W / 2 + 1.8 + r * 1.35);
      const y = 0.6 + r * 0.7 + 0.45;
      for (let c = 0; c < perRow; c++) {
        const z = -10 + (c / (perRow - 1)) * 20;
        dummy.position.set(x, y, z);
        dummy.scale.set(1, 0.86 + ((idx * 17) % 10) * 0.03, 1);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(palette[(idx * 7 + r * 3) % palette.length]);
        crowdMesh.setColorAt(idx, col);
        crowdBasePositions.push({ x, y, z, phase: idx * 0.7, speed: 2.2 + (idx % 5) * 0.35 });
        idx++;
      }
    }
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  crowdMesh.frustumCulled = false;
  scene.add(crowdMesh);

  // Side-mounted flat LED scoreboard visible from top-down camera
  const scoreCanvas = document.createElement('canvas');
  scoreCanvas.width = 160;
  scoreCanvas.height = 384;
  const scoreCtx = scoreCanvas.getContext('2d')!;
  const scoreTex = new THREE.CanvasTexture(scoreCanvas);
  scoreTex.colorSpace = THREE.SRGBColorSpace;
  scoreTex.anisotropy = Math.min(8, maxAnisotropy);

  const sideBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 4.2),
    new THREE.MeshBasicMaterial({ map: scoreTex }),
  );
  sideBoard.rotation.x = -Math.PI / 2;
  sideBoard.position.set(-COURT_W / 2 - 1.5, 2.25, 0);
  scene.add(sideBoard);

  const arena: ArenaRefs = {
    crowdMesh,
    crowdBasePositions,
    scoreCanvas,
    scoreCtx,
    scoreTex,
  };
  updateCourtScoreboard(arena, 0, 0, 18, false);
  return arena;
}
