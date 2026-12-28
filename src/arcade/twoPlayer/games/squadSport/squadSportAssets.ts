import * as THREE from 'three';
import {
  createBasketballTexture,
  createContactShadowTexture,
  createJerseyTexture,
} from '../basketball3d/assets';
import { SquadSportTheme } from './squadSportThemes';

export const SQ_COURT_W = 13.0;
export const SQ_COURT_L = 19.6;
export const SQ_TOP_GOAL_Z = -8.0;
export const SQ_BOT_GOAL_Z = 8.0;
export const SQ_THREE_PT_RADIUS = 5.4;
export const SQ_PILLARS: { x: number; z: number; r: number }[] = [
  { x: -2.4, z: 0, r: 0.72 },
  { x: 2.4, z: 0, r: 0.72 },
];

export interface SquadPlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  activeRing: THREE.Mesh;
  activeArrow: THREE.Mesh;
  targetRing: THREE.Mesh;
}

export interface SquadGoalRig {
  root: THREE.Group;
  animGroup: THREE.Group;
  rimPivot: THREE.Group;
  sway: number;
  swayV: number;
  rimDip: number;
}

export interface SquadArenaRefs {
  crowdMesh: THREE.InstancedMesh;
  crowdBasePositions: { x: number; y: number; z: number; phase: number; speed: number }[];
  scoreCanvas: HTMLCanvasElement;
  scoreCtx: CanvasRenderingContext2D;
  scoreTex: THREE.CanvasTexture;
  pillarMeshes: THREE.Mesh[];
  floorOverlay?: THREE.Mesh;
}

export function createSquadFloorTexture(
  theme: SquadSportTheme,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1568;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const tx = (wx: number) => ((wx + SQ_COURT_W / 2) / SQ_COURT_W) * w;
  const ty = (wz: number) => ((wz + SQ_COURT_L / 2) / SQ_COURT_L) * h;
  const sx = w / SQ_COURT_W;
  const sy = h / SQ_COURT_L;

  if (theme.floorMode === 'maple') {
    ctx.fillStyle = '#cf8f4a';
    ctx.fillRect(0, 0, w, h);
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const plankW = 32;
    for (let col = 0; col < w / plankW; col++) {
      let y = -rand() * 180;
      while (y < h) {
        const ph = 150 + rand() * 190;
        const shade = Math.floor((rand() - 0.5) * 28);
        ctx.fillStyle = `rgb(${206 + shade},${146 + Math.floor(shade * 0.85)},${78 + Math.floor(shade * 0.6)})`;
        ctx.fillRect(col * plankW, y, plankW, ph);
        ctx.strokeStyle = 'rgba(92, 48, 12, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(col * plankW, y, plankW, ph);
        y += ph;
      }
    }
  } else if (theme.floorMode === 'rune_stone') {
    ctx.fillStyle = '#18142c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.16)';
    ctx.lineWidth = 3;
    const tile = 96;
    for (let gx = 0; gx < w; gx += tile) {
      for (let gy = 0; gy < h; gy += tile) {
        ctx.fillStyle = ((gx + gy) / tile) % 2 === 0 ? 'rgba(30,27,75,0.45)' : 'rgba(15,23,42,0.55)';
        ctx.fillRect(gx + 3, gy + 3, tile - 6, tile - 6);
        ctx.strokeRect(gx + 3, gy + 3, tile - 6, tile - 6);
      }
    }
  } else if (theme.floorMode === 'cyber_grid') {
    ctx.fillStyle = '#060c18';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 2;
    for (let gx = 0; gx <= w; gx += 64) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy <= h; gy += 64) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }
  } else if (theme.floorMode === 'aztec_lava') {
    ctx.fillStyle = '#7c4d2b';
    ctx.fillRect(0, 0, w, h);
    const tile = 84;
    for (let gx = 0; gx < w; gx += tile) {
      for (let gy = 0; gy < h; gy += tile) {
        const alt = ((gx / tile + gy / tile) % 2) === 0;
        ctx.fillStyle = alt ? '#9c663a' : '#85532c';
        ctx.fillRect(gx + 2, gy + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(46, 23, 8, 0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx + 2, gy + 2, tile - 4, tile - 4);
      }
    }
    // Glowing lava moat border channels on edges
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, 26, h);
    ctx.fillRect(w - 26, 0, 26, h);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(8, 0, 10, h);
    ctx.fillRect(w - 18, 0, 10, h);
  } else if (theme.floorMode === 'aqua_pool') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 4;
    for (let gy = 0; gy < h; gy += 72) {
      ctx.beginPath();
      for (let gx = 0; gx <= w; gx += 48) {
        const yOff = Math.sin((gx + gy) * 0.03) * 10;
        if (gx === 0) ctx.moveTo(gx, gy + yOff);
        else ctx.lineTo(gx, gy + yOff);
      }
      ctx.stroke();
    }
    // Swimming pool bottom lane stripes
    ctx.fillStyle = 'rgba(7, 89, 133, 0.55)';
    for (const lx of [-3.6, 0, 3.6]) {
      ctx.fillRect(tx(lx) - 10, ty(-7.0), 20, 14.0 * sy);
    }
  } else {
    // Galleon wood planks
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(0, 0, w, h);
    const pw = 40;
    for (let col = 0; col < w / pw; col++) {
      ctx.fillStyle = col % 2 === 0 ? '#784a2a' : '#653d21';
      ctx.fillRect(col * pw, 0, pw - 2, h);
      ctx.strokeStyle = '#3b2110';
      ctx.lineWidth = 3;
      for (let gy = (col % 2) * 80; gy < h; gy += 160) {
        ctx.beginPath(); ctx.moveTo(col * pw, gy); ctx.lineTo((col + 1) * pw, gy); ctx.stroke();
      }
    }
  }

  // Outer boundary line
  const lineCol = theme.floorMode === 'cyber_grid' ? '#22d3ee' : '#ffffff';
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 12;
  ctx.strokeRect(tx(-SQ_COURT_W / 2 + 0.35), ty(-SQ_COURT_L / 2 + 0.35), (SQ_COURT_W - 0.7) * sx, (SQ_COURT_L - 0.7) * sy);

  // Top & Bottom Painted Scoring Zones / Keys
  const keyW = 5.0;
  const keyL = 3.8;
  ctx.fillStyle = theme.floorMode === 'aqua_pool' ? 'rgba(239, 68, 68, 0.38)' : 'rgba(220, 38, 38, 0.58)';
  ctx.fillRect(tx(-keyW / 2), ty(-SQ_COURT_L / 2 + 0.35), keyW * sx, keyL * sy);
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 8;
  ctx.strokeRect(tx(-keyW / 2), ty(-SQ_COURT_L / 2 + 0.35), keyW * sx, keyL * sy);

  ctx.fillStyle = theme.floorMode === 'aqua_pool' ? 'rgba(14, 165, 233, 0.45)' : 'rgba(2, 132, 199, 0.58)';
  ctx.fillRect(tx(-keyW / 2), ty(SQ_COURT_L / 2 - 0.35 - keyL), keyW * sx, keyL * sy);
  ctx.strokeRect(tx(-keyW / 2), ty(SQ_COURT_L / 2 - 0.35 - keyL), keyW * sx, keyL * sy);

  // Center line
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(tx(-SQ_COURT_W / 2 + 0.35), ty(0));
  ctx.lineTo(tx(SQ_COURT_W / 2 - 0.35), ty(0));
  ctx.stroke();

  // Center emblem ("4v4")
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(0), 2.0 * sx, 2.0 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 72px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4v4', tx(0), ty(0) - 18);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 34px Fredoka, sans-serif';
  ctx.fillText('PASS', tx(0), ty(0) + 42);

  // 3-pt / Long-Shot Arcs
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(SQ_TOP_GOAL_Z), SQ_THREE_PT_RADIUS * sx, SQ_THREE_PT_RADIUS * sy, 0, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(tx(0), ty(SQ_BOT_GOAL_Z), SQ_THREE_PT_RADIUS * sx, SQ_THREE_PT_RADIUS * sy, 0, 1.08 * Math.PI, 1.92 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProjectileMesh(
  theme: SquadSportTheme,
  maxAnisotropy: number,
): { mesh: THREE.Mesh; radius: number; disposeTex: () => void } {
  if (theme.ballMode === 'basketball') {
    const tex = createBasketballTexture(maxAnisotropy);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 18, 14),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.56, metalness: 0.04 }),
    );
    return { mesh, radius: 0.3, disposeTex: () => tex.dispose() };
  }
  if (theme.ballMode === 'chaos_orb') {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.32, 1),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.75,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );
    return { mesh, radius: 0.32, disposeTex: () => {} };
  }
  if (theme.ballMode === 'cyber_disc') {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.11, 24),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.65,
      }),
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.13, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    mesh.add(core);
    return { mesh, radius: 0.36, disposeTex: () => {} };
  }
  if (theme.ballMode === 'magma_ball') {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 1),
      new THREE.MeshStandardMaterial({
        color: 0x292524,
        emissive: 0xf97316,
        emissiveIntensity: 0.9,
        roughness: 0.45,
        metalness: 0.2,
      }),
    );
    return { mesh, radius: 0.32, disposeTex: () => {} };
  }
  if (theme.ballMode === 'hydro_ball') {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.18,
        roughness: 0.32,
        metalness: 0.08,
      }),
    );
    return { mesh, radius: 0.3, disposeTex: () => {} };
  }
  // Golden Dragon Egg
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.65,
    }),
  );
  mesh.scale.set(0.92, 1.28, 0.92);
  return { mesh, radius: 0.3, disposeTex: () => {} };
}

export function createSquadPlayerRig(
  team: 1 | 2,
  jerseyNum: number,
  theme: SquadSportTheme,
  shadowTex: THREE.CanvasTexture,
): SquadPlayerRig {
  const isBlue = team === 1;
  const primary = isBlue ? theme.blueColor : theme.redColor;
  const dark = isBlue ? theme.blueDark : theme.redDark;
  const accentHex = isBlue ? theme.blueAccentHex : theme.redAccentHex;
  const skinColor = isBlue ? 0xf5c89e : 0xe4aa7a;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65, metalness: 0.02 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.72, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.28, metalness: 0.2 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const jerseyTex = createJerseyTexture(primary, '#f8fafc', String(jerseyNum));
  const torsoMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.55, metalness: 0.05 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.48), [
    shortsMat, shortsMat, torsoMat, shortsMat, torsoMat, torsoMat,
  ]);
  torso.position.y = 1.22;
  bodyGroup.add(torso);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.32, 0.48), shortsMat);
  shorts.position.y = 0.68;
  bodyGroup.add(shorts);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 14), skinMat);
  head.position.y = 1.88;
  bodyGroup.add(head);

  // Theme headgear
  if (theme.hatMode === 'headband' || theme.hatMode === 'bandana') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 22), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 2.0;
    bodyGroup.add(band);
    if (theme.hatMode === 'bandana') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), accentMat);
      cap.position.y = 1.9;
      bodyGroup.add(cap);
    }
  } else if (theme.hatMode === 'knight_helm') {
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.42, 12), shortsMat);
    helm.position.y = 1.96;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    hornL.position.set(0, 2.18, 0.28);
    hornL.rotation.x = 0.4;
    const hornR = hornL.clone();
    hornR.position.z = -0.28;
    hornR.rotation.x = -0.4;
    bodyGroup.add(helm, hornL, hornR);
  } else if (theme.hatMode === 'cyber_visor') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), shortsMat);
    helm.position.y = 1.9;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.52),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    visor.position.set(0.24, 1.92, 0);
    bodyGroup.add(helm, visor);
  } else if (theme.hatMode === 'feather_crown') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 8, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 2.02;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 6), accentMat);
    plume.position.set(-0.08, 2.3, 0);
    bodyGroup.add(crown, plume);
  } else if (theme.hatMode === 'swim_cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.345, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat);
    cap.position.y = 1.89;
    bodyGroup.add(cap);
  }

  // Eyes + crisp forward indicator nose
  const eyeGeo = new THREE.SphereGeometry(0.044, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(0.28, 1.92, 0.12);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.28, 1.92, -0.12);
  bodyGroup.add(eyeL, eyeR);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 4), accentMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.38, 1.98, 0);
  bodyGroup.add(nose);

  const makeLeg = (zOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.62, zOff);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.52, 8), skinMat);
    calf.position.y = -0.26;
    legPivot.add(calf);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.2), shoeMat);
    shoe.position.set(0.09, -0.54, 0);
    legPivot.add(shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(0.18);
  const rightLeg = makeLeg(-0.18);
  bodyGroup.add(leftLeg, rightLeg);

  const makeArm = (zOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 1.48, zOff);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.66, 8), skinMat);
    sleeve.position.y = -0.3;
    armPivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), skinMat);
    hand.position.y = -0.62;
    armPivot.add(hand);
    return armPivot;
  };
  const leftArm = makeArm(0.45);
  const rightArm = makeArm(-0.45);
  bodyGroup.add(leftArm, rightArm);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.66 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const ringMat = new THREE.MeshBasicMaterial({
    color: primary,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 26), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  root.add(ring);

  // Active controlled player highlight ring + overhead gold/white arrow
  const activeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 1.0, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = 0.032;
  activeRing.visible = false;
  root.add(activeRing);

  const activeArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.42, 4),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  activeArrow.rotation.x = Math.PI;
  activeArrow.position.y = 2.72;
  activeArrow.visible = false;
  root.add(activeArrow);

  // Pass target green ring under open AI teammate
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.96, 28),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.036;
  targetRing.visible = false;
  root.add(targetRing);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    shadow,
    ring,
    ringMat,
    activeRing,
    activeArrow,
    targetRing,
  };
}

export function createSquadGoalAssembly(
  isBottom: boolean,
  theme: SquadSportTheme,
): SquadGoalRig {
  const root = new THREE.Group();
  const dir = isBottom ? 1 : -1;
  const goalZ = isBottom ? SQ_BOT_GOAL_Z : SQ_TOP_GOAL_Z;
  const padColor = isBottom ? theme.blueAccentHex : theme.redAccentHex;
  const padMat = new THREE.MeshStandardMaterial({ color: padColor, roughness: 0.45, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 });
  const rimMat = new THREE.MeshStandardMaterial({ color: theme.rimHex, emissive: theme.rimHex, emissiveIntensity: 0.28, roughness: 0.28, metalness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  const rimPivot = new THREE.Group();
  rimPivot.position.set(0, theme.goalHeight, goalZ);
  root.add(rimPivot);

  const animGroup = new THREE.Group();
  rimPivot.add(animGroup);

  if (theme.goalMode === 'hoop') {
    const baseZ = goalZ + dir * 2.1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.3), padMat);
    base.position.set(0, 0.35, baseZ);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.9, 0.3), steelMat);
    post.position.set(0, 1.95, baseZ - dir * 0.2);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 1.85), steelMat);
    arm.position.set(0, theme.goalHeight + 0.45, goalZ + dir * 1.25);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.7, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.36, depthWrite: false }),
    );
    glass.position.set(0, theme.goalHeight + 0.58, goalZ + dir * 0.62);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.12, 0.12), whiteMat);
    frameTop.position.set(0, theme.goalHeight + 1.44, goalZ + dir * 0.62);
    root.add(base, post, arm, glass, frameTop);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(theme.goalRadius, 0.06, 12, 28), rimMat);
    rim.rotation.x = Math.PI / 2;
    rimPivot.add(rim);

    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(theme.goalRadius * 0.96, theme.goalRadius * 0.54, 0.72, 12, 4, true),
      new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.88 }),
    );
    net.position.y = -0.36;
    animGroup.add(net);
  } else if (theme.goalMode === 'rune_portal') {
    // Two rune monoliths + glowing floating portal ring + ground endzone pad
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), steelMat);
      col.position.set(side * 1.45, 1.8, goalZ + dir * 0.55);
      const runeTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), padMat);
      runeTop.position.set(side * 1.45, 3.9, goalZ + dir * 0.55);
      root.add(col, runeTop);
    }
    const portal = new THREE.Mesh(new THREE.TorusGeometry(theme.goalRadius, 0.11, 12, 28), rimMat);
    portal.rotation.x = Math.PI / 2;
    rimPivot.add(portal);
    const swirl = new THREE.Mesh(
      new THREE.CircleGeometry(theme.goalRadius * 0.88, 24),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.38, side: THREE.DoubleSide }),
    );
    swirl.rotation.x = -Math.PI / 2;
    animGroup.add(swirl);
  } else if (theme.goalMode === 'plasma_pylon') {
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 10), steelMat);
      pylon.position.set(side * 1.25, 1.6, goalZ + dir * 0.35);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), padMat);
      tip.position.set(side * 1.25, 3.3, goalZ + dir * 0.35);
      root.add(pylon, tip);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(theme.goalRadius, 0.08, 10, 28), rimMat);
    ring.rotation.x = Math.PI / 2;
    rimPivot.add(ring);
    const glowDisk = new THREE.Mesh(
      new THREE.RingGeometry(0.2, theme.goalRadius * 0.88, 24),
      new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
    );
    glowDisk.rotation.x = -Math.PI / 2;
    animGroup.add(glowDisk);
  } else if (theme.goalMode === 'stone_ring') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.85 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.0), stoneMat);
    plinth.position.set(0, 0.6, goalZ + dir * 0.72);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.55), stoneMat);
    wall.position.set(0, theme.goalHeight + 0.3, goalZ + dir * 0.72);
    root.add(plinth, wall);

    const sunRing = new THREE.Mesh(new THREE.TorusGeometry(theme.goalRadius, 0.14, 12, 24), rimMat);
    sunRing.rotation.x = Math.PI / 2;
    rimPivot.add(sunRing);
  } else if (theme.goalMode === 'polo_cage') {
    // Wide floating water polo net cage on water
    const cageW = theme.goalRadius * 2.1;
    const cageH = 1.6;
    const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cageH, 10), whiteMat);
    barL.position.set(-cageW / 2, cageH / 2, goalZ);
    const barR = barL.clone();
    barR.position.x = cageW / 2;
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cageW, 10), whiteMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, cageH, goalZ);
    const floatL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 1.2), rimMat);
    floatL.position.set(-cageW / 2, 0.1, goalZ + dir * 0.5);
    const floatR = floatL.clone();
    floatR.position.x = cageW / 2;
    const netBox = new THREE.Mesh(
      new THREE.BoxGeometry(cageW * 0.96, cageH * 0.92, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.75 }),
    );
    netBox.position.set(0, cageH * 0.46, goalZ + dir * 0.45);
    root.add(barL, barR, cross, floatL, floatR, netBox);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(theme.goalRadius * 0.85, theme.goalRadius, 24),
      new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    rimPivot.add(ring);
  } else {
    // Golden Dragon Nest pedestal
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, theme.goalHeight - 0.15, 12), woodMat);
    post.position.set(0, (theme.goalHeight - 0.15) / 2, goalZ + dir * 0.55);
    root.add(post);

    const nestRing = new THREE.Mesh(new THREE.TorusGeometry(theme.goalRadius, 0.14, 12, 26), rimMat);
    nestRing.rotation.x = Math.PI / 2;
    rimPivot.add(nestRing);
    const goldBed = new THREE.Mesh(
      new THREE.CircleGeometry(theme.goalRadius * 0.88, 22),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    );
    goldBed.rotation.x = -Math.PI / 2;
    animGroup.add(goldBed);
  }

  return { root, animGroup, rimPivot, sway: 0, swayV: 0, rimDip: 0 };
}

export function updateSquadScoreboard(
  arena: SquadArenaRefs,
  p1Score: number,
  p2Score: number,
  shotClock: number,
  isCpu: boolean,
  theme: SquadSportTheme,
) {
  const { scoreCtx: ctx, scoreCanvas: c, scoreTex } = arena;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.blueColor;
  ctx.font = 'bold 19px Fredoka, sans-serif';
  ctx.fillText('BLUE 4v4', c.width / 2, 40);
  ctx.font = '900 68px Fredoka, sans-serif';
  ctx.fillText(`${p1Score}`, c.width / 2, 106);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 145, c.width - 36, 90);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('CLOCK', c.width / 2, 174);
  ctx.fillStyle = shotClock <= 5 ? '#ef4444' : '#facc15';
  ctx.font = '900 48px monospace';
  ctx.fillText(`${Math.ceil(Math.max(0, shotClock)).toString().padStart(2, '0')}`, c.width / 2, 222);

  ctx.fillStyle = theme.redColor;
  ctx.font = 'bold 19px Fredoka, sans-serif';
  ctx.fillText(isCpu ? 'CPU 4v4' : 'RED 4v4', c.width / 2, 276);
  ctx.font = '900 68px Fredoka, sans-serif';
  ctx.fillText(`${p2Score}`, c.width / 2, 342);

  scoreTex.needsUpdate = true;
}

export function createSquadArenaEnvironment(
  scene: THREE.Scene,
  theme: SquadSportTheme,
  maxAnisotropy: number,
): { refs: SquadArenaRefs; disposeFloorTex: () => void } {
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 46),
    new THREE.MeshStandardMaterial({ color: theme.apronHex, roughness: 0.88, metalness: 0.08 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.04;
  scene.add(apron);

  const floorTex = createSquadFloorTexture(theme, maxAnisotropy);
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(SQ_COURT_W, SQ_COURT_L),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: theme.floorMode === 'aqua_pool' ? 0.16 : 0.34,
      metalness: theme.floorMode === 'cyber_grid' ? 0.25 : 0.06,
    }),
  );
  court.rotation.x = -Math.PI / 2;
  scene.add(court);

  // Side perimeter strips
  for (const side of [-1, 1]) {
    const adRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.5, SQ_COURT_L / 2),
      new THREE.MeshStandardMaterial({
        color: theme.redAccentHex,
        emissive: theme.redAccentHex,
        emissiveIntensity: 0.4,
      }),
    );
    adRed.position.set(side * (SQ_COURT_W / 2 + 0.55), 0.25, -SQ_COURT_L / 4);
    const adBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.5, SQ_COURT_L / 2),
      new THREE.MeshStandardMaterial({
        color: theme.blueAccentHex,
        emissive: theme.blueAccentHex,
        emissiveIntensity: 0.4,
      }),
    );
    adBlue.position.set(side * (SQ_COURT_W / 2 + 0.55), 0.25, SQ_COURT_L / 4);
    scene.add(adRed, adBlue);
  }

  // Optional Mid-Court Obsidian Pillars (for Volcano Crownball!)
  const pillarMeshes: THREE.Mesh[] = [];
  if (theme.hasMidPillars) {
    const pMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.72, metalness: 0.15 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    for (const p of SQ_PILLARS) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.12, 2.8, 12), pMat);
      m.position.set(p.x, 1.4, p.z);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.9, 0.08, 8, 18), ringMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 1.42;
      m.add(cap);
      scene.add(m);
      pillarMeshes.push(m);
    }
  }

  // Bleacher stands + instanced crowd
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.05 });
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6 + row * 0.7, 24), stepMat);
      tier.position.set(side * (SQ_COURT_W / 2 + 1.8 + row * 1.35), (0.6 + row * 0.7) / 2, 0);
      scene.add(tier);
    }
  }

  const crowdGeo = new THREE.CapsuleGeometry(0.24, 0.44, 4, 8);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02 });
  const rows = 3;
  const perRow = 24;
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, 2 * rows * perRow);
  const crowdBasePositions: SquadArenaRefs['crowdBasePositions'] = [];
  const palette = [theme.blueAccentHex, theme.redAccentHex, 0xfacc15, 0x94a3b8, 0xe2e8f0];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let idx = 0;
  for (const side of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const x = side * (SQ_COURT_W / 2 + 1.8 + r * 1.35);
      const y = 0.6 + r * 0.7 + 0.45;
      for (let c = 0; c < perRow; c++) {
        const z = -11 + (c / (perRow - 1)) * 22;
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
  crowdMesh.frustumCulled = false;
  scene.add(crowdMesh);

  // Side LED Scoreboard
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
  sideBoard.position.set(-SQ_COURT_W / 2 - 1.5, 2.25, 0);
  scene.add(sideBoard);

  const refs: SquadArenaRefs = {
    crowdMesh,
    crowdBasePositions,
    scoreCanvas,
    scoreCtx,
    scoreTex,
    pillarMeshes,
  };
  updateSquadScoreboard(refs, 0, 0, theme.shotClockSec, false, theme);

  return {
    refs,
    disposeFloorTex: () => floorTex.dispose(),
  };
}
