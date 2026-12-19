import * as THREE from 'three';
import { MonsterState } from '../types';

export interface MonsterRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  eyeLight: THREE.PointLight;
  animate: (state: MonsterState, speed: number, time: number, dt: number) => void;
  dispose: () => void;
}

export function createMonsterRig(scene: THREE.Scene, isSoftwareGl: boolean): MonsterRig {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const geos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const fleshMat = new THREE.MeshStandardMaterial({
    color: 0x2a2426,
    roughness: 0.72,
    metalness: 0.08,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x6b635a,
    roughness: 0.58,
    metalness: 0.12,
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x161416,
    roughness: 0.35,
    metalness: 0.45,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f,
    emissive: 0xff2a00,
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });

  // Hips / Pelvis (pivot at ~1.05m)
  const hips = new THREE.Group();
  hips.position.set(0, 1.05, 0);
  root.add(hips);
  const pelvis = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.22, 0.26)), fleshMat);
  hips.add(pelvis);

  // Spine & Ribcage
  const spine = new THREE.Group();
  spine.position.set(0, 0.12, 0);
  hips.add(spine);

  const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.16, 0.78, 8)), fleshMat);
  torso.position.set(0, 0.42, 0.04);
  torso.rotation.x = 0.22; // hunched forward
  torso.castShadow = !isSoftwareGl;
  spine.add(torso);

  // Exposed rib plates
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(track(new THREE.TorusGeometry(0.22 - i * 0.015, 0.025, 6, 12, Math.PI * 1.4)), boneMat);
    rib.position.set(0, 0.28 + i * 0.14, 0.05 + i * 0.02);
    rib.rotation.x = Math.PI / 2 + 0.2;
    rib.rotation.z = -Math.PI * 0.2;
    spine.add(rib);
  }

  // Crooked Neck & Skull Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.78, 0.14);
  spine.add(neck);
  const neckMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 0.28, 7)), fleshMat);
  neckMesh.position.set(0, 0.12, 0.04);
  neckMesh.rotation.x = 0.35;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.1);
  neck.add(head);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 10, 10)), boneMat);
  cranium.scale.set(0.88, 1.15, 1.18);
  cranium.castShadow = !isSoftwareGl;
  head.add(cranium);

  // Sunken Glowing Eyes
  const eyeGeo = track(new THREE.SphereGeometry(0.032, 8, 8));
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(-0.07, 0.03, 0.17);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(0.07, 0.03, 0.17);
  head.add(lEye, rEye);

  const eyeLight = new THREE.PointLight(0xff2a1a, 0.9, 6, 2);
  eyeLight.position.set(0, 0.05, 0.26);
  head.add(eyeLight);

  // Articulated Lower Jaw with Jagged Teeth
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.06, 0.05);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.08, 0.22)), boneMat);
  jawMesh.position.set(0, -0.05, 0.07);
  jaw.add(jawMesh);

  const toothGeo = track(new THREE.ConeGeometry(0.015, 0.055, 5));
  for (let i = -2; i <= 2; i++) {
    const t = new THREE.Mesh(toothGeo, boneMat);
    t.position.set(i * 0.032, 0.0, 0.16);
    jaw.add(t);
  }

  // Arms (Elongated, asymmetrical horror proportions)
  function createArm(side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.3, 0.7, 0.1);
    spine.add(shoulder);

    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.05, 0.56, 7)), fleshMat);
    upper.position.set(0, -0.26, 0);
    upper.castShadow = !isSoftwareGl;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.54, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.035, 0.62, 7)), fleshMat);
    fore.position.set(0, -0.3, 0.04);
    fore.rotation.x = -0.18;
    elbow.add(fore);

    // 3 Elongated Claws
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(track(new THREE.ConeGeometry(0.018, 0.24, 5)), clawMat);
      claw.position.set(c * 0.03, -0.66, 0.12);
      claw.rotation.x = Math.PI - 0.35;
      elbow.add(claw);
    }
    return { shoulder, elbow };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Legs
  function createLeg(side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, 0, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.07, 0.52, 7)), fleshMat);
    thigh.position.set(0, -0.26, 0);
    thigh.castShadow = !isSoftwareGl;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.52, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.045, 0.54, 7)), fleshMat);
    shin.position.set(0, -0.27, 0);
    knee.add(shin);

    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.07, 0.26)), clawMat);
    foot.position.set(0, -0.53, 0.06);
    knee.add(foot);
    return { hip, knee };
  }

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  let gaitPhase = 0;

  function animate(state: MonsterState, speed: number, time: number, dt: number): void {
    const isMoving = speed > 0.2;
    const freq = state === 'chase' ? 11.5 : state === 'stalk' ? 6.8 : 4.2;
    if (isMoving) {
      gaitPhase += dt * freq;
    }

    const stride = isMoving ? (state === 'chase' ? 0.72 : 0.42) : 0.05;
    const legSwing = Math.sin(gaitPhase) * stride;

    // Legs
    leftLeg.hip.rotation.x = legSwing;
    rightLeg.hip.rotation.x = -legSwing;
    leftLeg.knee.rotation.x = Math.max(0, -Math.cos(gaitPhase) * 0.55);
    rightLeg.knee.rotation.x = Math.max(0, Math.cos(gaitPhase) * 0.55);

    // Bobbing & creepy limp
    hips.position.y = 1.03 + Math.abs(Math.sin(gaitPhase)) * (state === 'chase' ? 0.09 : 0.04);
    hips.rotation.z = Math.sin(gaitPhase) * (state === 'patrol' ? 0.09 : 0.05);

    // Spine breathing & hunch
    const hunch = state === 'chase' ? 0.42 : state === 'stalk' ? 0.34 : 0.22;
    spine.rotation.x = THREE.MathUtils.damp(spine.rotation.x, hunch + Math.sin(time * 3.5) * 0.04, 6, dt);

    // Arms reaching out aggressively in chase, swinging in patrol
    if (state === 'chase') {
      leftArm.shoulder.rotation.x = -1.15 + Math.sin(gaitPhase) * 0.35;
      rightArm.shoulder.rotation.x = -1.15 - Math.sin(gaitPhase) * 0.35;
      leftArm.elbow.rotation.x = -0.45 + Math.cos(gaitPhase) * 0.25;
      rightArm.elbow.rotation.x = -0.45 - Math.cos(gaitPhase) * 0.25;
    } else {
      leftArm.shoulder.rotation.x = -legSwing * 0.7 - 0.15;
      rightArm.shoulder.rotation.x = legSwing * 0.7 - 0.15;
      leftArm.elbow.rotation.x = -0.35;
      rightArm.elbow.rotation.x = -0.35;
    }

    // Unsettling head twitch & search look-around
    if (state === 'search' || state === 'investigate') {
      head.rotation.y = Math.sin(time * 2.2) * 0.58;
      head.rotation.z = Math.sin(time * 7.3) * 0.18;
    } else if (state === 'stalk' || state === 'chase') {
      head.rotation.y = Math.sin(time * 14) * 0.08;
      head.rotation.z = 0.24 * Math.sin(time * 2.7);
    } else {
      head.rotation.y = Math.sin(time * 1.1) * 0.15;
      head.rotation.z = 0.12;
    }

    // Jaw snap
    jaw.rotation.x = state === 'chase' ? 0.35 + Math.abs(Math.sin(time * 12)) * 0.25 : 0.08 + Math.sin(time * 2.4) * 0.05;
    eyeLight.intensity = state === 'chase' ? 1.8 : state === 'stalk' ? 1.2 : 0.55;
  }

  function dispose(): void {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    fleshMat.dispose();
    boneMat.dispose();
    clawMat.dispose();
    eyeMat.dispose();
  }

  return {
    root,
    hips,
    spine,
    neck,
    head,
    jaw,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    eyeLight,
    animate,
    dispose,
  };
}
