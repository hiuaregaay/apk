import * as THREE from 'three';
import { JadeSightTextures } from './textures';

export interface PlayerAvatarHandle {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  capePivot: THREE.Group;
  gunModel: THREE.Group;
  gunBarrels: THREE.Group;
  gunFlash: THREE.Group;
  gunFlashMat: THREE.MeshBasicMaterial;
  gunCoreMat: THREE.MeshBasicMaterial;
  bladeModel: THREE.Group;
  auraRing: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  setEquippedTool: (tool: 'gun' | 'blade') => void;
  dispose: () => void;
}

/**
 * Stylized Roblox / Blox Fruits-proportioned Temple Hunter character.
 * Composite articulated rig with bottom-center ground pivot so feet sit flush on y = 0.
 * Faces along local -Z to match Three.js forward camera yaw cleanly.
 */
export function buildPlayerAvatar(
  tex: JadeSightTextures,
  isSoftwareGl: boolean,
): PlayerAvatarHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Materials with clear roughness/metalness contrast
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a882,
    roughness: 0.68,
    metalness: 0.02,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c26, // deep jade-charcoal haori coat
    roughness: 0.84,
    metalness: 0.06,
  });
  const innerTunicMat = new THREE.MeshStandardMaterial({
    color: 0x15181b,
    roughness: 0.88,
    metalness: 0.04,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: 0xc93b2b, // vibrant crimson warrior sash
    roughness: 0.78,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd8a842,
    roughness: 0.25,
    metalness: 0.9,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: tex.bronzeColor,
    roughnessMap: tex.bronzeRough,
    color: 0x4b3c2c,
    roughness: 0.34,
    metalness: 0.84,
  });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x1ee882,
    emissive: 0x16d96e,
    emissiveIntensity: 1.9,
    roughness: 0.16,
    metalness: 0.12,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xa6834e,
    roughness: 0.82,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x191a1f,
    roughness: 0.72,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x26201a,
    roughness: 0.86,
    metalness: 0.08,
  });

  // Soft contact shadow disc on ground
  const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    }),
  );
  shadow.position.y = 0.025;
  root.add(shadow);

  // Subtle glowing spirit aura ring underneath player (visible during skills/level-up/dash)
  const auraGeo = new THREE.RingGeometry(0.62, 0.9, 28);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x22ff88,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.position.y = 0.06;
  root.add(auraRing);

  // Roblox-style articulated legs (pivot at hip y = 0.9)
  const buildLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.9, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.38), innerTunicMat);
    thigh.position.y = -0.28;
    thigh.castShadow = !isSoftwareGl;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.42), bootMat);
    boot.position.set(0, -0.72, -0.02);
    boot.castShadow = !isSoftwareGl;
    leg.add(boot);

    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.44), goldMat);
    wrap.position.set(0, -0.56, -0.01);
    leg.add(wrap);

    return leg;
  };
  const leftLeg = buildLeg(-0.22);
  const rightLeg = buildLeg(0.22);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso block (y = 0.9 .. 1.8)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 0.48), coatMat);
  torso.position.y = 1.36;
  torso.castShadow = !isSoftwareGl;
  bodyPivot.add(torso);

  // Crimson waist sash + gold buckle
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.22, 0.54), sashMat);
  sash.position.y = 0.98;
  bodyPivot.add(sash);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), jadeMat);
  buckle.position.set(0, 0.98, -0.28);
  bodyPivot.add(buckle);

  // Gold lapel trim & chest emblem
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.51), goldMat);
  chestTrim.position.set(0, 1.44, 0);
  bodyPivot.add(chestTrim);

  // Shoulder mantle plates
  for (const s of [-1, 1]) {
    const pld = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.58), bronzeMat);
    pld.position.set(s * 0.48, 1.76, 0);
    pld.rotation.z = -s * 0.18;
    bodyPivot.add(pld);
  }

  // Flowing back scarf / cape (pivots from upper back +Z)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.74, 0.26);
  const capeMain = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 1.05, 0.08),
    sashMat,
  );
  capeMain.position.set(0, -0.52, 0.06);
  capeMain.castShadow = !isSoftwareGl;
  capePivot.add(capeMain);

  const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.1), goldMat);
  capeTrim.position.set(0, -1.0, 0.06);
  capePivot.add(capeTrim);
  bodyPivot.add(capePivot);

  // Roblox-style blocky sculpted head + glowing headband + conical bamboo hunter hat
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.84, 0);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.58), skinMat);
  head.position.y = 0.3;
  head.castShadow = !isSoftwareGl;
  headPivot.add(head);

  // Stylized dark hair back/sides
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.62), hairMat);
  hair.position.set(0, 0.45, 0.03);
  headPivot.add(hair);

  // Glowing emerald headband facing -Z
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.1, 0.63), jadeMat);
  band.position.set(0, 0.38, 0);
  headPivot.add(band);

  // Determined eyes facing -Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111518 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), eyeMat);
    eye.position.set(s * 0.14, 0.25, -0.3);
    headPivot.add(eye);
  }

  // Iconic wide conical bamboo warrior hat (ronin / mythic traveler silhouette!)
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.38, 12), hatMat);
  hatCone.position.set(0, 0.68, 0);
  hatCone.castShadow = !isSoftwareGl;
  headPivot.add(hatCone);

  const hatRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 16), goldMat);
  hatRing.rotation.x = Math.PI / 2;
  hatRing.position.set(0, 0.63, 0);
  headPivot.add(hatRing);

  bodyPivot.add(headPivot);

  // Arms (pivot at shoulder y = 1.72)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.62, 1.7, 0);
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.34), coatMat);
  lSleeve.position.y = -0.26;
  lSleeve.castShadow = !isSoftwareGl;
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.3), skinMat);
  lHand.position.y = -0.62;
  leftArm.add(lHand);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.62, 1.7, 0);
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.34), coatMat);
  rSleeve.position.y = -0.26;
  rSleeve.castShadow = !isSoftwareGl;
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.3), skinMat);
  rHand.position.y = -0.62;
  rightArm.add(rHand);

  // Third-person Emberfang Rotary Cannon (original dragon-storm-inspired palette:
  // obsidian black body, crimson dragon fins, antique gold clamps, molten ember-orange core)
  const obsidianMat = new THREE.MeshLambertMaterial({ color: 0x1a1820 });
  const gunmetalMat = new THREE.MeshLambertMaterial({ color: 0x2f2a33 });
  const crimsonFinMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const goldTrimMat = new THREE.MeshLambertMaterial({ color: 0xd99b26 });
  const gunCoreMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
  const gunFlashMat = new THREE.MeshBasicMaterial({
    color: 0xffae2b,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const gunModel = new THREE.Group();
  gunModel.position.set(0.02, -0.64, -0.22);

  // Heavy rear receiver & ammo drum
  const gReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.56), obsidianMat);
  gReceiver.position.set(0, 0.02, -0.14);
  const gTopSpine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.5), goldTrimMat);
  gTopSpine.position.set(0, 0.16, -0.12);
  const gRearHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.1), crimsonFinMat);
  gRearHandle.position.set(0, -0.12, 0.12);
  const gCarryBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.34), goldTrimMat);
  gCarryBar.position.set(0, 0.25, -0.16);
  // Crimson ammo drum under the receiver
  const gDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 8), crimsonFinMat);
  gDrum.rotation.z = Math.PI / 2;
  gDrum.position.set(-0.14, -0.1, -0.1);
  const gDrumCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 8), goldTrimMat);
  gDrumCap.rotation.z = Math.PI / 2;
  gDrumCap.position.set(-0.14, -0.1, -0.1);

  // Angular dragon-scale side fins sweeping forward
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.38), crimsonFinMat);
    fin.position.set(s * 0.15, 0.06, -0.24);
    fin.rotation.y = s * 0.16;
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.42), goldTrimMat);
    goldEdge.position.set(s * 0.15, 0.15, -0.26);
    goldEdge.rotation.y = s * 0.16;
    gunModel.add(fin, goldEdge);
  }

  // Spinning 6-barrel rotary cluster around a glowing ember core
  const gunBarrels = new THREE.Group();
  gunBarrels.position.set(0, 0.02, -0.78);
  const bGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.86, 6);
  bGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const br = new THREE.Mesh(bGeo, i % 2 === 0 ? obsidianMat : gunmetalMat);
    br.position.set(Math.cos(ang) * 0.078, Math.sin(ang) * 0.078, 0);
    gunBarrels.add(br);
  }
  const gCore = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 6), gunCoreMat);
  gCore.rotation.x = Math.PI / 2;
  const gClampRear = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 8), goldTrimMat);
  gClampRear.rotation.x = Math.PI / 2;
  gClampRear.position.z = 0.2;
  const gClampFront = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.09, 8), crimsonFinMat);
  gClampFront.rotation.x = Math.PI / 2;
  gClampFront.position.z = -0.28;
  const gClampTip = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.116, 0.05, 8), goldTrimMat);
  gClampTip.rotation.x = Math.PI / 2;
  gClampTip.position.z = -0.37;
  gunBarrels.add(gCore, gClampRear, gClampFront, gClampTip);

  // Additive ember-gold muzzle flash star at tip
  const gunFlash = new THREE.Group();
  gunFlash.position.set(0, 0.02, -1.26);
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), gunFlashMat);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.18), gunFlashMat);
  f2.rotation.y = Math.PI / 2;
  const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 6), gunFlashMat);
  f3.rotation.x = -Math.PI / 2;
  f3.position.z = -0.18;
  gunFlash.add(f1, f2, f3);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, -1.24);
  gunModel.add(gReceiver, gTopSpine, gRearHandle, gCarryBar, gDrum, gDrumCap, gunBarrels, gunFlash, muzzlePoint);
  rightArm.add(gunModel);

  // Third-person Jade Spirit Katana attached to right hand
  const bladeModel = new THREE.Group();
  bladeModel.position.set(0, -0.64, -0.14);
  bladeModel.visible = false;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 6), sashMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.z = 0.08;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), goldMat);
  guard.position.z = -0.1;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 1.48), jadeMat);
  blade.position.set(0, 0.02, -0.86);
  bladeModel.add(hilt, guard, blade);
  rightArm.add(bladeModel);

  bodyPivot.add(rightArm);

  const setEquippedTool = (tool: 'gun' | 'blade') => {
    gunModel.visible = tool === 'gun';
    bladeModel.visible = tool === 'blade';
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      }
    });
  };

  return {
    root,
    bodyPivot,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capePivot,
    gunModel,
    gunBarrels,
    gunFlash,
    gunFlashMat,
    gunCoreMat,
    bladeModel,
    auraRing,
    muzzlePoint,
    setEquippedTool,
    dispose,
  };
}
