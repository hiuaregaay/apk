import * as THREE from 'three';

export interface ObstacleCollider {
  x: number;
  z: number;
  r: number;
}

export interface BloxIslandHandle {
  obstacles: ObstacleCollider[];
  arenaRadius: number;
  dispose: () => void;
}

/**
 * Lightweight, ultra-fast Roblox / Blox Fruits-style island arena inspired by the user's reference photo:
 * - Deep starry twilight-blue night sky dome with soft horizon glow
 * - Bright lush green flat grass island & wide reddish-brown dirt path
 * - Stepped warm terracotta cliff plateau with blocky Roblox-style trees
 * - Distant blue-lit island silhouettes across a calm dark sea
 *
 * Uses MeshLambertMaterial / MeshBasicMaterial with ZERO dynamic PointLights & ZERO bump maps
 * so it runs silky-smooth at 60 FPS even on tablets and phones!
 */
export function buildBloxIsland(scene: THREE.Scene): BloxIslandHandle {
  const group = new THREE.Group();
  scene.add(group);

  const obstacles: ObstacleCollider[] = [];
  const arenaRadius = 26;

  // Starry twilight-blue night sky dome (tiny 128x128 gradient canvas — near-zero memory)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 128;
  skyCanvas.height = 128;
  const sCtx = skyCanvas.getContext('2d')!;
  const grad = sCtx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#040814');
  grad.addColorStop(0.45, '#091536');
  grad.addColorStop(0.62, '#1a2f6e');
  grad.addColorStop(0.74, '#24408f');
  grad.addColorStop(0.84, '#0c1a38');
  grad.addColorStop(1.0, '#050914');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  // Subtle crisp stars
  sCtx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 73) % 126) + 1;
    const sy = ((i * 37) % 62) + 2;
    sCtx.fillRect(sx, sy, i % 7 === 0 ? 1.5 : 1, i % 7 === 0 ? 1.5 : 1);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(150, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  group.add(skyDome);

  // Shared ultra-fast materials
  const grassMat = new THREE.MeshLambertMaterial({ color: 0x2ec92e });
  const grassDarkMat = new THREE.MeshLambertMaterial({ color: 0x1ea822 });
  const pathMat = new THREE.MeshLambertMaterial({ color: 0x7b331a });
  const pathEdgeMat = new THREE.MeshLambertMaterial({ color: 0x5c2411 });
  const cliffMat = new THREE.MeshLambertMaterial({ color: 0xc27738 });
  const cliffTopMat = new THREE.MeshLambertMaterial({ color: 0x28b82c });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x593a24 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x1d7a22 });
  const leafLightMat = new THREE.MeshLambertMaterial({ color: 0x299a2d });
  const waterMat = new THREE.MeshBasicMaterial({ color: 0x0b2259 });
  const distantBlueMat = new THREE.MeshLambertMaterial({ color: 0x1c3a85 });
  const distantGlowMat = new THREE.MeshBasicMaterial({ color: 0x3b6ee8 });

  // Outer ocean plane surrounding the island
  const ocean = new THREE.Mesh(new THREE.CircleGeometry(142, 24), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.6;
  group.add(ocean);

  // Main lush bright-green island base (like the photo!)
  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(31, 34, 1.8, 24), cliffMat);
  islandBase.position.y = -0.92;
  group.add(islandBase);

  const grassTop = new THREE.Mesh(new THREE.CircleGeometry(30.8, 24), grassMat);
  grassTop.rotation.x = -Math.PI / 2;
  grassTop.position.y = 0.0;
  group.add(grassTop);

  // Subtle darker lawn patch ring for visual depth without textures
  const lawnRing = new THREE.Mesh(new THREE.RingGeometry(15, 29, 24), grassDarkMat);
  lawnRing.rotation.x = -Math.PI / 2;
  lawnRing.position.y = 0.012;
  group.add(lawnRing);

  // Wide iconic reddish-brown cross dirt path running right through the grass!
  const pathMain = new THREE.Mesh(new THREE.BoxGeometry(58, 0.06, 4.6), pathMat);
  pathMain.position.set(0, 0.02, 2.5);
  group.add(pathMain);

  const pathCross = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 44), pathMat);
  pathCross.position.set(0, 0.02, -3.5);
  group.add(pathCross);

  const pathBorder1 = new THREE.Mesh(new THREE.BoxGeometry(58.2, 0.04, 5.2), pathEdgeMat);
  pathBorder1.position.set(0, 0.008, 2.5);
  group.add(pathBorder1);

  // Stepped Warm Terracotta Cliff Plateau behind the main combat zone (matches photo!)
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(28, 7.2, 13), cliffMat);
  cliff.position.set(-4, 3.6, -21.5);
  group.add(cliff);

  const cliffCap = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.7, 13.4), cliffTopMat);
  cliffCap.position.set(-4, 7.35, -21.5);
  group.add(cliffCap);

  // Small terracotta side ridge / temple dock
  const dock = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 8), cliffMat);
  dock.position.set(17, 2.1, -18.5);
  group.add(dock);
  const dockCap = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.6, 8.3), cliffTopMat);
  dockCap.position.set(17, 4.35, -18.5);
  group.add(dockCap);

  // Simple blocky temple arch doorway on the left cliff (super cheap 3 meshes!)
  const gateL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 1.2), pathMat);
  gateL.position.set(-16, 2.6, -13);
  const gateR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 1.2), pathMat);
  gateR.position.set(-10, 2.6, -13);
  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.1, 1.8), pathEdgeMat);
  gateTop.position.set(-13, 5.4, -13);
  group.add(gateL, gateR, gateTop);

  // Instanced Blocky Roblox Trees (1 draw call for all trunks, 1 for lower canopy, 1 for upper canopy!)
  const treePositions: [number, number, number, number][] = [
    // [x, y, z, scale]
    [-6, 7.6, -20.5, 1.45], // iconic big tree on top of plateau!
    [18, 4.6, -18, 1.15],
    [-19, 0, -6, 1.05],
    [-22, 0, 8, 1.2],
    [-16, 0, 14, 0.95],
    [14, 0, -10, 1.0],
    [21, 0, -4, 1.25],
    [22, 0, 9, 1.05],
    [15, 0, 15, 0.9],
    [8, 0, -14, 0.9],
    [-10, 0, -10, 0.85],
    [1, 0, -19, 1.0],
    [-23, 0, -16, 1.15],
  ];

  const trunkGeo = new THREE.BoxGeometry(0.9, 3.6, 0.9);
  const canopyGeo = new THREE.BoxGeometry(3.8, 2.3, 3.8);
  const canopyTopGeo = new THREE.BoxGeometry(2.6, 1.6, 2.6);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, leafMat, treePositions.length);
  const canopiesTop = new THREE.InstancedMesh(canopyTopGeo, leafLightMat, treePositions.length);

  const dummy = new THREE.Object3D();
  treePositions.forEach(([x, y, z, sc], i) => {
    dummy.position.set(x, y + 1.8 * sc, z);
    dummy.rotation.set(0, (i * 0.6) % Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 4.3 * sc, z);
    dummy.rotation.set(0, (i * 0.45) % Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 5.7 * sc, z);
    dummy.rotation.set(0, (i * 0.8) % Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    canopiesTop.setMatrixAt(i, dummy.matrix);

    if (y === 0) {
      obstacles.push({ x, z, r: 0.95 * sc });
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.instanceMatrix.needsUpdate = true;
  canopies.computeBoundingSphere();
  canopiesTop.instanceMatrix.needsUpdate = true;
  canopiesTop.computeBoundingSphere();
  group.add(trunks, canopies, canopiesTop);

  // Distant glowing blue island silhouettes on the horizon (exact vibe of the photo!)
  const distantSpecs: [number, number, number, number, number][] = [
    [48, 0, -52, 18, 12],
    [68, 0, -28, 14, 9],
    [-56, 0, -48, 22, 10],
    [-70, 0, 12, 16, 8],
    [52, 0, 48, 20, 11],
    [-20, 0, 68, 24, 9],
  ];
  for (const [dx, dy, dz, w, h] of distantSpecs) {
    const mound = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.65), distantBlueMat);
    mound.position.set(dx, dy + h * 0.35 - 2, dz);
    mound.lookAt(0, 0, 0);
    group.add(mound);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 0.35, w * 0.14), distantGlowMat);
    beacon.position.set(dx, h * 0.85, dz);
    group.add(beacon);
  }

  // Soft distant glowing spawn portal pillars on the path edge
  const postMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (const sx of [-3.2, 3.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), pathEdgeMat);
    post.position.set(sx, 1.1, -13.5);
    const orb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), postMat);
    orb.position.set(sx, 2.45, -13.5);
    group.add(post, orb);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
        else mat?.dispose();
      }
    });
    skyTex.dispose();
    scene.remove(group);
  };

  return { obstacles, arenaRadius, dispose };
}
