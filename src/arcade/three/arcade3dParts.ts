import * as THREE from 'three';
import { CharacterId } from '../types';

export interface HeroRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadow: THREE.Mesh;
  halo: THREE.Mesh;
  crown: THREE.Group;
  shield: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
}

/**
 * Chunky composite 3D toy-arcade character rig (bottom-center pivot, contact shadow,
 * bright team floor halo, animated limbs, and all 6 distinct character silhouettes).
 */
export function buildHeroRig3D(
  colorHex: number,
  darkHex: number,
  characterId: CharacterId,
  shadowTex: THREE.CanvasTexture,
  scale = 1,
): HeroRig3D {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: darkHex, roughness: 0.58, metalness: 0.12 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.15 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.55 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x020617 });

  // Torso capsule + belt collar
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.54, 14), bodyMat);
  torso.position.y = 0.58;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.12, 14), darkMat);
  belt.position.y = 0.36;
  bodyGroup.add(belt);

  // Legs
  const makeLeg = (zOff: number) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.32, zOff);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.28, 10), shoeMat);
    leg.position.y = -0.14;
    piv.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.15), shoeMat);
    foot.position.set(0.05, -0.27, 0);
    piv.add(foot);
    return piv;
  };
  const leftLeg = makeLeg(0.15);
  const rightLeg = makeLeg(-0.15);
  bodyGroup.add(leftLeg, rightLeg);

  // Arms (+X forward in rig local coords)
  const makeArm = (zOff: number) => {
    const piv = new THREE.Group();
    piv.position.set(0.04, 0.72, zOff);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.26, 8), darkMat);
    sleeve.position.y = -0.13;
    piv.add(sleeve);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gloveMat);
    glove.position.y = -0.28;
    piv.add(glove);
    return piv;
  };
  const leftArm = makeArm(0.38);
  const rightArm = makeArm(-0.38);
  bodyGroup.add(leftArm, rightArm);

  // Head + Expressive Eyes (+X forward)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 14), bodyMat);
  head.position.y = 1.1;
  head.castShadow = true;
  bodyGroup.add(head);

  if (characterId === 'turbo_mech') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.18 }),
    );
    visor.position.set(0.24, 1.12, 0);
    bodyGroup.add(visor);
  } else {
    const eyeGeo = new THREE.SphereGeometry(0.068, 8, 8);
    const pupGeo = new THREE.SphereGeometry(0.04, 6, 6);
    for (const zOff of [-0.12, 0.12]) {
      const ew = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      ew.position.set(0.27, 1.13, zOff);
      const ep = new THREE.Mesh(pupGeo, pupilMat);
      ep.position.set(0.31, 1.13, zOff);
      bodyGroup.add(ew, ep);
    }
  }

  // Character-specific accessories
  if (characterId === 'blaze_fox') {
    for (const zOff of [-0.17, 0.17]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), bodyMat);
      ear.position.set(0, 1.46, zOff);
      ear.rotation.x = zOff * 0.8;
      bodyGroup.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 8), bodyMat);
    tail.position.set(-0.36, 0.45, 0);
    tail.rotation.z = Math.PI * 0.65;
    bodyGroup.add(tail);
  } else if (characterId === 'volt_knight') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.08), goldMat);
    crest.position.set(0, 1.46, 0);
    bodyGroup.add(crest);
  } else if (characterId === 'nova_bot') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), shoeMat);
    stem.position.set(0, 1.48, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    bulb.position.set(0, 1.62, 0);
    bodyGroup.add(stem, bulb);
  } else if (characterId === 'astro_bear') {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.41, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.32, roughness: 0.1 }),
    );
    helm.position.y = 1.1;
    bodyGroup.add(helm);
  } else if (characterId === 'shadow_ninja') {
    const scarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.1, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 }),
    );
    scarf.position.set(-0.32, 0.85, 0);
    scarf.rotation.z = 0.22;
    bodyGroup.add(scarf);
  }

  // Optional wearable Crown (hidden by default)
  const crown = new THREE.Group();
  crown.position.y = 1.5;
  crown.visible = false;
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.14, 10), goldMat);
  crown.add(crownBand);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 5), goldMat);
    tip.position.set(Math.cos(a) * 0.15, 0.12, Math.sin(a) * 0.15);
    crown.add(tip);
  }
  bodyGroup.add(crown);

  // Shield sphere (hidden by default)
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, wireframe: true }),
  );
  shield.position.y = 0.75;
  shield.visible = false;
  bodyGroup.add(shield);

  // Contact shadow & team ground ring
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 22),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.025;
  root.add(halo);

  return { root, bodyGroup, leftArm, rightArm, leftLeg, rightLeg, shadow, halo, crown, shield, bodyMat };
}

/**
 * Animates HeroRig3D limbs smoothly from velocity, altitude, dash, and stun state.
 */
export function animateHeroRig3D(
  rig: HeroRig3D,
  x: number,
  y: number,
  z: number,
  yaw: number,
  speed: number,
  time: number,
  opts?: {
    dashing?: boolean;
    stunned?: boolean;
    hitFlash?: boolean;
    crown?: boolean;
    shielded?: boolean;
    alive?: boolean;
  },
): void {
  rig.root.visible = opts?.alive !== false;
  if (!rig.root.visible) return;

  rig.root.position.set(x, 0, z);
  const moving = speed > 0.35;
  const phase = time * (moving ? 14 : 4);
  const bob = moving && y <= 0.05 ? Math.abs(Math.sin(phase)) * 0.07 : 0;

  rig.bodyGroup.position.y = y + bob;
  rig.bodyGroup.rotation.y = yaw;
  rig.bodyGroup.rotation.z = opts?.dashing ? -0.22 : opts?.stunned ? Math.sin(time * 22) * 0.16 : 0;

  const stride = moving ? Math.sin(phase) * 0.65 : 0;
  rig.leftLeg.rotation.z = stride;
  rig.rightLeg.rotation.z = -stride;
  rig.leftArm.rotation.z = opts?.dashing ? 1.3 : -stride * 0.7;
  rig.rightArm.rotation.z = opts?.dashing ? 1.3 : stride * 0.7;

  const shScale = Math.max(0.45, 1 - y * 0.14);
  rig.shadow.scale.set(shScale, shScale, 1);

  rig.crown.visible = !!opts?.crown;
  rig.shield.visible = !!opts?.shielded;
  if (rig.crown.visible) rig.crown.rotation.y = time * 2.5;
  rig.bodyMat.emissive.setHex(opts?.hitFlash ? 0xffffff : 0x000000);
  rig.bodyMat.emissiveIntensity = opts?.hitFlash ? 0.65 : 0;
}

/**
 * Chunky composite 3D Kart / Racer rig (+X forward).
 */
export function buildKartRig3D(colorHex: number, shadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.3 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.68), bodyMat);
  chassis.position.y = 0.24;
  chassis.castShadow = true;
  g.add(chassis);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.48), trimMat);
  nose.position.set(0.58, 0.2, 0);
  g.add(nose);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.76), bodyMat);
  spoiler.position.set(-0.55, 0.45, 0);
  g.add(spoiler);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), trimMat);
  helmet.position.set(-0.04, 0.56, 0);
  g.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.09, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  );
  visor.position.set(0.12, 0.58, 0);
  g.add(visor);

  const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-0.36, 0.36]) {
    for (const wz of [-0.38, 0.38]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.16, wz);
      g.add(w);
    }
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  g.add(shadow);

  return g;
}

/**
 * Chunky composite 3D Toy Tank rig (+X turret/hull forward).
 */
export function buildTankRig3D(colorHex: number, darkHex: number): { root: THREE.Group; turret: THREE.Group } {
  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.25 });
  const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.15 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: darkHex, roughness: 0.3, metalness: 0.5 });

  for (const zOff of [-0.34, 0.34]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 0.22), treadMat);
    tread.position.set(0, 0.12, zOff);
    tread.castShadow = true;
    root.add(tread);
  }

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.56), hullMat);
  hull.position.y = 0.24;
  hull.castShadow = true;
  root.add(hull);

  const turret = new THREE.Group();
  turret.position.y = 0.44;
  root.add(turret);

  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.2, 12), hullMat);
  turret.add(dome);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.65, 10), barrelMat);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(0.38, 0.02, 0);
  barrel.castShadow = true;
  turret.add(barrel);

  return { root, turret };
}

/**
 * Generates crisp procedural checkerboard / grid floor CanvasTextures for 3D arenas.
 */
export function createArenaFloorTex3D(
  primaryHex: string,
  secondaryHex: string,
  lineHex = 'rgba(255,255,255,0.12)',
  tiles = 8,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const step = 512 / tiles;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = secondaryHex;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * step, y * step, step, step);
    }
  }
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(512, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
