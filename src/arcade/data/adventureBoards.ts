import { PatternTheme } from '../engine/canvas25d';
import { BoardMapId, BoardNode } from '../types';

export interface IslandPatch {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation?: number;
}

export interface BoardBridge {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  style: 'wood' | 'obsidian' | 'ice';
}

export type BoardLandmarkKind =
  | 'palm'
  | 'boat'
  | 'seashell'
  | 'rock'
  | 'crate'
  | 'starfish'
  | 'volcano'
  | 'lava_pool'
  | 'crystal'
  | 'charred_tree'
  | 'pine'
  | 'snowman'
  | 'igloo'
  | 'iceberg';

export interface AdventureBoardTheme {
  id: BoardMapId;
  name: string;
  subtitle: string;
  tagline: string;
  accentHex: string;
  cardBg: string;
  patternTheme: PatternTheme;
  waterBg: string;
  waterDeepBg: string;
  shoreFoamColor: string;
  islandOuterFill: string;
  islandTopFill: string;
  islandCliffFill: string;
  roadColor: string;
  roadHighlight: string;
  worldWidth: number;
  worldHeight: number;
  startNodeId: string;
  finishNodeId: string;
  islands: IslandPatch[];
  innerTurf: IslandPatch[];
  bridges: BoardBridge[];
  landmarks: {
    x: number;
    y: number;
    radius: number;
    kind: BoardLandmarkKind;
    label?: string;
  }[];
  nodes: BoardNode[];
}

function expandBoardTo150Tiles(
  theme: AdventureBoardTheme,
  s: number,
  targetTiles = 150,
): AdventureBoardTheme {
  const scalePatch = (p: IslandPatch): IslandPatch => ({
    ...p,
    x: Math.round(p.x * s),
    y: Math.round(p.y * s),
    rx: Math.round(p.rx * s),
    ry: Math.round(p.ry * s),
  });

  const scaledIslands = theme.islands.map(scalePatch);
  const scaledTurf = theme.innerTurf.map(scalePatch);
  const scaledBridges = theme.bridges.map((b) => ({
    ...b,
    fromX: Math.round(b.fromX * s),
    fromY: Math.round(b.fromY * s),
    toX: Math.round(b.toX * s),
    toY: Math.round(b.toY * s),
    width: Math.round(b.width * Math.min(s, 1.55)),
  }));
  const scaledLandmarks = theme.landmarks.map((l) => ({
    ...l,
    x: Math.round(l.x * s),
    y: Math.round(l.y * s),
    radius: Math.round(l.radius * Math.min(s, 1.55)),
  }));

  const clonedNodes: BoardNode[] = theme.nodes.map((n) => ({
    ...n,
    x: Math.round(n.x * s),
    y: Math.round(n.y * s),
    nextNodeIds: [...n.nextNodeIds],
  }));

  const nodeMap = new Map<string, BoardNode>(clonedNodes.map((n) => [n.id, n]));

  // Collect all directed edges to subdivide smoothly into targetTiles total stepping stones
  const edges: { fromId: string; toId: string; slotIdx: number; len: number }[] = [];
  for (const n of clonedNodes) {
    n.nextNodeIds.forEach((toId, slotIdx) => {
      const target = nodeMap.get(toId);
      if (!target) return;
      edges.push({
        fromId: n.id,
        toId,
        slotIdx,
        len: Math.max(1, Math.hypot(target.x - n.x, target.y - n.y)),
      });
    });
  }

  const extraNeeded = Math.max(0, targetTiles - clonedNodes.length);
  const totalLen = Math.max(1, edges.reduce((acc, e) => acc + e.len, 0));

  // Largest-remainder exact distribution so total nodes === targetTiles
  const rawAlloc = edges.map((e) => (e.len / totalLen) * extraNeeded);
  const extraPerEdge = rawAlloc.map((v) => Math.floor(v));
  let remainder = extraNeeded - extraPerEdge.reduce((a, b) => a + b, 0);
  const sortedRemainders = rawAlloc
    .map((v, idx) => ({ idx, rem: v - Math.floor(v) }))
    .sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < sortedRemainders.length && remainder > 0; i++) {
    extraPerEdge[sortedRemainders[i].idx] += 1;
    remainder -= 1;
  }

  const allNodes: BoardNode[] = [...clonedNodes];
  let subCounter = 1;

  for (let eIdx = 0; eIdx < edges.length; eIdx++) {
    const k = extraPerEdge[eIdx];
    if (k <= 0) continue;

    const edge = edges[eIdx];
    const fromNode = nodeMap.get(edge.fromId)!;
    const toNode = nodeMap.get(edge.toId)!;
    const dx = toNode.x - fromNode.x;
    const dy = toNode.y - fromNode.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / dist;
    const ny = dx / dist;
    const waveSign = eIdx % 2 === 0 ? 1 : -1;
    const waveAmp = Math.min(82, dist * 0.11);

    const chainIds: string[] = [];
    for (let step = 1; step <= k; step++) {
      const t = step / (k + 1);
      const curve = Math.sin(t * Math.PI) * waveAmp * waveSign;
      const x = Math.round(fromNode.x + dx * t + nx * curve);
      const y = Math.round(fromNode.y + dy * t + ny * curve);
      const id = `${theme.id}_sub_${subCounter++}`;
      const seed = eIdx * 13 + step * 7;

      let kind: BoardNode['kind'] = 'normal';
      let coinDelta: number | undefined;
      let knockbackSteps: number | undefined;
      let shopCost: number | undefined;
      let shopBoostSteps: number | undefined;
      let label: string | undefined;
      let trophyCandidate = false;

      if (seed % 23 === 0) {
        kind = 'shop';
        shopCost = 10;
        shopBoostSteps = 3 + (step % 2);
        label = 'BOOST';
      } else if (seed % 6 === 0) {
        kind = 'coin_bonus';
        coinDelta = 3 + (seed % 3);
      } else if (seed % 9 === 0) {
        kind = 'hazard';
        if (seed % 18 === 0) {
          knockbackSteps = 2;
        } else {
          coinDelta = -3 - (seed % 2);
        }
      } else if (step % 3 === 1) {
        trophyCandidate = true;
      }

      const newNode: BoardNode = {
        id,
        x,
        y,
        kind,
        nextNodeIds: [],
        ...(coinDelta !== undefined ? { coinDelta } : {}),
        ...(knockbackSteps !== undefined ? { knockbackSteps } : {}),
        ...(shopCost !== undefined ? { shopCost } : {}),
        ...(shopBoostSteps !== undefined ? { shopBoostSteps } : {}),
        ...(label ? { label } : {}),
        ...(trophyCandidate ? { trophyCandidate } : {}),
      };
      allNodes.push(newNode);
      nodeMap.set(id, newNode);
      chainIds.push(id);
    }

    // Splice chain cleanly into fromNode's outgoing edge slot
    fromNode.nextNodeIds[edge.slotIdx] = chainIds[0];
    for (let i = 0; i < chainIds.length - 1; i++) {
      nodeMap.get(chainIds[i])!.nextNodeIds = [chainIds[i + 1]];
    }
    nodeMap.get(chainIds[chainIds.length - 1])!.nextNodeIds = [toNode.id];
  }

  // Compute monotonic topological raceProgress (0..100) across all 150 tiles
  const startDist = new Map<string, number>([[theme.startNodeId, 0]]);
  const qF: string[] = [theme.startNodeId];
  while (qF.length > 0) {
    const cid = qF.shift()!;
    const cd = startDist.get(cid)!;
    const nd = nodeMap.get(cid);
    if (!nd) continue;
    for (const nxt of nd.nextNodeIds) {
      if (!startDist.has(nxt)) {
        startDist.set(nxt, cd + 1);
        qF.push(nxt);
      }
    }
  }

  const revAdj = new Map<string, string[]>();
  for (const n of allNodes) {
    if (n.id === theme.finishNodeId) continue; // ignore wrap-around from finish -> start
    for (const nxt of n.nextNodeIds) {
      const list = revAdj.get(nxt) ?? [];
      list.push(n.id);
      revAdj.set(nxt, list);
    }
  }
  const endDist = new Map<string, number>([[theme.finishNodeId, 0]]);
  const qB: string[] = [theme.finishNodeId];
  while (qB.length > 0) {
    const cid = qB.shift()!;
    const cd = endDist.get(cid)!;
    for (const prev of revAdj.get(cid) ?? []) {
      if (!endDist.has(prev)) {
        endDist.set(prev, cd + 1);
        qB.push(prev);
      }
    }
  }

  for (const n of allNodes) {
    if (n.id === theme.startNodeId) {
      n.raceProgress = 0;
    } else if (n.id === theme.finishNodeId) {
      n.raceProgress = 100;
    } else {
      const ds = startDist.get(n.id) ?? 1;
      const de = endDist.get(n.id) ?? 1;
      n.raceProgress = Math.max(1, Math.min(99, Math.round((ds / Math.max(1, ds + de)) * 100)));
    }
  }

  // Scatter extra lush theme-matched props safely away from paths & tiles
  const extraProps: BoardLandmarkKind[] =
    theme.id === 'volcano_lava'
      ? ['crystal', 'charred_tree', 'rock', 'lava_pool']
      : theme.id === 'frosty_winter'
        ? ['pine', 'snowman', 'crystal', 'rock']
        : ['palm', 'seashell', 'starfish', 'rock', 'crate'];

  for (let i = 0; i < scaledTurf.length; i++) {
    const patch = scaledTurf[i];
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + i * 0.85;
      const distFrac = 0.34 + ((k * 23) % 45) / 100;
      const px = Math.round(patch.x + Math.cos(ang) * patch.rx * distFrac);
      const py = Math.round(patch.y + Math.sin(ang) * patch.ry * distFrac);

      const nearNode = allNodes.some((nd) => Math.hypot(nd.x - px, nd.y - py) < 105);
      const nearLandmark = scaledLandmarks.some((lm) => Math.hypot(lm.x - px, lm.y - py) < 95);
      if (!nearNode && !nearLandmark) {
        const kind = extraProps[(i + k) % extraProps.length];
        const rad =
          kind === 'palm' || kind === 'pine'
            ? 84
            : kind === 'lava_pool' || kind === 'crystal'
              ? 56
              : 40;
        scaledLandmarks.push({ x: px, y: py, radius: rad, kind });
      }
    }
  }

  return {
    ...theme,
    subtitle: `${allNodes.length}-Tile Mega Adventure · ${theme.subtitle.replace(/^\d+-Tile\s*/i, '')}`,
    worldWidth: Math.round(theme.worldWidth * s),
    worldHeight: Math.round(theme.worldHeight * s),
    islands: scaledIslands,
    innerTurf: scaledTurf,
    bridges: scaledBridges,
    landmarks: scaledLandmarks,
    nodes: allNodes,
  };
}

const RAW_ADVENTURE_BOARDS: Record<BoardMapId, AdventureBoardTheme> = {
  sunny_island: {
    id: 'sunny_island',
    name: 'Sunny Island',
    subtitle: 'Tropical Lagoon & Palm Bridges',
    tagline: 'Bright turquoise waves, sandy coves & wooden pirate bridges!',
    accentHex: '#34C759',
    cardBg: 'linear-gradient(135deg, #06B6D4 0%, #22C55E 100%)',
    patternTheme: 'grass',
    waterBg: '#19C8E6',
    waterDeepBg: '#0891B2',
    shoreFoamColor: 'rgba(255, 255, 255, 0.85)',
    islandOuterFill: '#FCD34D',
    islandTopFill: '#6EE755',
    islandCliffFill: '#D97706',
    roadColor: '#92400E',
    roadHighlight: '#FBBF24',
    worldWidth: 1600,
    worldHeight: 1060,
    startNodeId: 'si_01',
    finishNodeId: 'si_12',
    islands: [
      { x: 500, y: 545, rx: 295, ry: 325, rotation: -0.06 },
      { x: 530, y: 805, rx: 270, ry: 145, rotation: 0.05 },
      { x: 1080, y: 495, rx: 235, ry: 295, rotation: 0.08 },
      { x: 1035, y: 785, rx: 225, ry: 138, rotation: -0.06 },
      { x: 830, y: 270, rx: 255, ry: 125, rotation: 0 },
      { x: 745, y: 530, rx: 140, ry: 140, rotation: 0.2 },
    ],
    innerTurf: [
      { x: 490, y: 530, rx: 225, ry: 245, rotation: -0.06 },
      { x: 518, y: 792, rx: 195, ry: 92, rotation: 0.05 },
      { x: 1080, y: 488, rx: 175, ry: 215, rotation: 0.08 },
      { x: 1028, y: 780, rx: 162, ry: 85, rotation: -0.06 },
      { x: 830, y: 265, rx: 185, ry: 78, rotation: 0 },
      { x: 745, y: 525, rx: 92, ry: 92, rotation: 0.2 },
    ],
    bridges: [
      { fromX: 605, fromY: 815, toX: 840, toY: 855, width: 52, style: 'wood' },
      { fromX: 655, fromY: 665, toX: 735, toY: 545, width: 46, style: 'wood' },
      { fromX: 750, fromY: 515, toX: 835, toY: 280, width: 46, style: 'wood' },
      { fromX: 870, fromY: 475, toX: 1085, toY: 335, width: 46, style: 'wood' },
    ],
    landmarks: [
      { x: 430, y: 525, radius: 75, kind: 'palm', label: 'Coconut Bay' },
      { x: 468, y: 558, radius: 58, kind: 'palm' },
      { x: 1095, y: 580, radius: 72, kind: 'palm' },
      { x: 1135, y: 610, radius: 56, kind: 'palm' },
      { x: 510, y: 690, radius: 64, kind: 'palm' },
      { x: 1435, y: 680, radius: 82, kind: 'boat', label: 'Pirate Ship' },
      { x: 120, y: 285, radius: 68, kind: 'boat' },
      { x: 355, y: 725, radius: 34, kind: 'seashell' },
      { x: 965, y: 710, radius: 34, kind: 'starfish' },
      { x: 575, y: 420, radius: 36, kind: 'rock' },
      { x: 410, y: 640, radius: 28, kind: 'rock' },
      { x: 1170, y: 485, radius: 36, kind: 'crate' },
      { x: 875, y: 680, radius: 32, kind: 'starfish' },
      { x: 1010, y: 675, radius: 32, kind: 'seashell' },
    ],
    nodes: [
      { id: 'si_01', x: 245, y: 765, kind: 'normal', nextNodeIds: ['si_02'], label: 'START' },
      { id: 'si_02', x: 350, y: 835, kind: 'coin_bonus', coinDelta: 3, nextNodeIds: ['si_03'] },
      { id: 'si_03', x: 470, y: 855, kind: 'normal', nextNodeIds: ['si_04'], trophyCandidate: true },
      { id: 'si_04', x: 590, y: 825, kind: 'normal', nextNodeIds: ['si_05', 'si_b1'], label: 'FORK' },
      { id: 'si_05', x: 720, y: 855, kind: 'hazard', coinDelta: -3, nextNodeIds: ['si_06'] },
      { id: 'si_06', x: 850, y: 855, kind: 'normal', nextNodeIds: ['si_07'], trophyCandidate: true },
      { id: 'si_07', x: 980, y: 825, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['si_08'] },
      { id: 'si_08', x: 1100, y: 765, kind: 'normal', nextNodeIds: ['si_09'], trophyCandidate: true },
      { id: 'si_09', x: 1200, y: 675, kind: 'warp', warpToNodeId: 'si_18', nextNodeIds: ['si_10'], label: 'WARP' },
      { id: 'si_10', x: 1245, y: 555, kind: 'normal', nextNodeIds: ['si_11'] },
      { id: 'si_11', x: 1215, y: 430, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['si_12'], trophyCandidate: true },
      { id: 'si_12', x: 1110, y: 325, kind: 'normal', nextNodeIds: ['si_13', 'si_c1'], label: 'DOCK' },
      { id: 'si_13', x: 985, y: 265, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['si_14'] },
      { id: 'si_14', x: 845, y: 245, kind: 'normal', nextNodeIds: ['si_15'], trophyCandidate: true },
      { id: 'si_15', x: 705, y: 255, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['si_16'] },
      { id: 'si_16', x: 570, y: 285, kind: 'normal', nextNodeIds: ['si_17'], trophyCandidate: true },
      { id: 'si_17', x: 445, y: 345, kind: 'warp', warpToNodeId: 'si_07', nextNodeIds: ['si_18'], label: 'WARP' },
      { id: 'si_18', x: 335, y: 445, kind: 'normal', nextNodeIds: ['si_19'], trophyCandidate: true },
      { id: 'si_19', x: 255, y: 605, kind: 'hazard', coinDelta: -3, nextNodeIds: ['si_01'] },
      { id: 'si_b1', x: 650, y: 685, kind: 'coin_bonus', coinDelta: 3, nextNodeIds: ['si_b2'] },
      { id: 'si_b2', x: 740, y: 535, kind: 'normal', nextNodeIds: ['si_b3'], trophyCandidate: true },
      { id: 'si_b3', x: 800, y: 385, kind: 'hazard', coinDelta: -3, nextNodeIds: ['si_14'] },
      { id: 'si_c1', x: 990, y: 405, kind: 'normal', nextNodeIds: ['si_c2'], trophyCandidate: true },
      { id: 'si_c2', x: 865, y: 480, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['si_b2'] },
    ],
  },

  volcano_lava: {
    id: 'volcano_lava',
    name: 'Volcano Lava',
    subtitle: 'Obsidian Bridges & Magma Vaults',
    tagline: 'Glowing magma rivers, smoking volcanoes & obsidian jumps!',
    accentHex: '#FF3B30',
    cardBg: 'linear-gradient(135deg, #F97316 0%, #DC2626 100%)',
    patternTheme: 'lava_rock',
    waterBg: '#FF5722',
    waterDeepBg: '#C2410C',
    shoreFoamColor: 'rgba(253, 224, 71, 0.85)',
    islandOuterFill: '#9A3412',
    islandTopFill: '#785046',
    islandCliffFill: '#451A1A',
    roadColor: '#374151',
    roadHighlight: '#FDBA74',
    worldWidth: 1520,
    worldHeight: 1040,
    startNodeId: 'vl_01',
    finishNodeId: 'vl_12',
    islands: [
      { x: 425, y: 540, rx: 245, ry: 340, rotation: 0.06 },
      { x: 805, y: 270, rx: 380, ry: 135, rotation: 0 },
      { x: 1145, y: 555, rx: 215, ry: 290, rotation: -0.08 },
      { x: 785, y: 800, rx: 375, ry: 135, rotation: 0 },
      { x: 795, y: 525, rx: 240, ry: 165, rotation: 0.04 },
    ],
    innerTurf: [
      { x: 420, y: 535, rx: 190, ry: 275, rotation: 0.06 },
      { x: 805, y: 265, rx: 315, ry: 95, rotation: 0 },
      { x: 1145, y: 550, rx: 165, ry: 230, rotation: -0.08 },
      { x: 785, y: 795, rx: 310, ry: 95, rotation: 0 },
      { x: 795, y: 520, rx: 185, ry: 120, rotation: 0.04 },
    ],
    bridges: [
      { fromX: 655, fromY: 275, toX: 615, toY: 495, width: 46, style: 'obsidian' },
      { fromX: 615, fromY: 555, toX: 610, toY: 790, width: 46, style: 'obsidian' },
      { fromX: 1030, fromY: 760, toX: 1005, toY: 545, width: 46, style: 'obsidian' },
      { fromX: 995, fromY: 490, toX: 985, toY: 280, width: 46, style: 'obsidian' },
    ],
    landmarks: [
      { x: 795, y: 520, radius: 108, kind: 'volcano', label: 'Mount Ember' },
      { x: 395, y: 540, radius: 78, kind: 'volcano' },
      { x: 1140, y: 555, radius: 66, kind: 'lava_pool' },
      { x: 445, y: 395, radius: 44, kind: 'crystal' },
      { x: 1125, y: 690, radius: 46, kind: 'crystal' },
      { x: 475, y: 675, radius: 44, kind: 'charred_tree' },
      { x: 865, y: 365, radius: 40, kind: 'rock' },
      { x: 720, y: 695, radius: 42, kind: 'charred_tree' },
    ],
    nodes: [
      { id: 'vl_01', x: 255, y: 550, kind: 'normal', nextNodeIds: ['vl_02'], label: 'START' },
      { id: 'vl_02', x: 305, y: 420, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['vl_03'] },
      { id: 'vl_03', x: 405, y: 315, kind: 'normal', nextNodeIds: ['vl_04'], trophyCandidate: true },
      { id: 'vl_04', x: 535, y: 250, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['vl_05'] },
      { id: 'vl_05', x: 680, y: 235, kind: 'normal', nextNodeIds: ['vl_06', 'vl_x1'], label: 'CRATER' },
      { id: 'vl_06', x: 830, y: 235, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['vl_07'], trophyCandidate: true },
      { id: 'vl_07', x: 980, y: 260, kind: 'normal', nextNodeIds: ['vl_08'] },
      { id: 'vl_08', x: 1120, y: 320, kind: 'warp', warpToNodeId: 'vl_14', nextNodeIds: ['vl_09'], label: 'WARP' },
      { id: 'vl_09', x: 1225, y: 430, kind: 'normal', nextNodeIds: ['vl_10'], trophyCandidate: true },
      { id: 'vl_10', x: 1260, y: 565, kind: 'hazard', coinDelta: -3, nextNodeIds: ['vl_11'] },
      { id: 'vl_11', x: 1205, y: 700, kind: 'normal', nextNodeIds: ['vl_12'], trophyCandidate: true },
      { id: 'vl_12', x: 1075, y: 790, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['vl_13', 'vl_y1'], label: 'BRIDGE' },
      { id: 'vl_13', x: 920, y: 830, kind: 'normal', nextNodeIds: ['vl_14'], trophyCandidate: true },
      { id: 'vl_14', x: 760, y: 840, kind: 'hazard', coinDelta: -3, nextNodeIds: ['vl_15'] },
      { id: 'vl_15', x: 605, y: 825, kind: 'normal', nextNodeIds: ['vl_16'], trophyCandidate: true },
      { id: 'vl_16', x: 455, y: 775, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['vl_17'] },
      { id: 'vl_17', x: 330, y: 675, kind: 'warp', warpToNodeId: 'vl_06', nextNodeIds: ['vl_01'], label: 'WARP' },
      { id: 'vl_x1', x: 645, y: 380, kind: 'normal', nextNodeIds: ['vl_x2'], trophyCandidate: true },
      { id: 'vl_x2', x: 605, y: 530, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['vl_x3'] },
      { id: 'vl_x3', x: 600, y: 680, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['vl_15'] },
      { id: 'vl_y1', x: 1025, y: 650, kind: 'normal', nextNodeIds: ['vl_y2'], trophyCandidate: true },
      { id: 'vl_y2', x: 990, y: 505, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['vl_y3'] },
      { id: 'vl_y3', x: 980, y: 380, kind: 'normal', nextNodeIds: ['vl_07'], trophyCandidate: true },
    ],
  },

  frosty_winter: {
    id: 'frosty_winter',
    name: 'Frosty Winter',
    subtitle: 'Glacier Peaks & Aurora Portals',
    tagline: 'Snowy pine islands, slippery ice bridges & snowman trails!',
    accentHex: '#007AFF',
    cardBg: 'linear-gradient(135deg, #0EA5E9 0%, #6366F1 100%)',
    patternTheme: 'ice',
    waterBg: '#2596F5',
    waterDeepBg: '#0284C7',
    shoreFoamColor: 'rgba(255, 255, 255, 0.9)',
    islandOuterFill: '#BAE6FD',
    islandTopFill: '#F8FAFC',
    islandCliffFill: '#38BDF8',
    roadColor: '#1E3A8A',
    roadHighlight: '#7DD3FC',
    worldWidth: 1520,
    worldHeight: 1040,
    startNodeId: 'fw_01',
    finishNodeId: 'fw_16',
    islands: [
      { x: 465, y: 540, rx: 300, ry: 310, rotation: -0.05 },
      { x: 1060, y: 540, rx: 300, ry: 310, rotation: 0.05 },
      { x: 760, y: 530, rx: 145, ry: 165, rotation: 0 },
    ],
    innerTurf: [
      { x: 465, y: 535, rx: 250, ry: 255, rotation: -0.05 },
      { x: 1060, y: 535, rx: 250, ry: 255, rotation: 0.05 },
      { x: 760, y: 525, rx: 105, ry: 120, rotation: 0 },
    ],
    bridges: [
      { fromX: 675, fromY: 655, toX: 875, toY: 775, width: 48, style: 'ice' },
      { fromX: 875, fromY: 775, toX: 1075, toY: 765, width: 48, style: 'ice' },
      { fromX: 635, fromY: 405, toX: 885, toY: 405, width: 44, style: 'ice' },
    ],
    landmarks: [
      { x: 455, y: 535, radius: 74, kind: 'igloo', label: 'Frost Village' },
      { x: 1065, y: 525, radius: 78, kind: 'crystal', label: 'Aurora Spire' },
      { x: 350, y: 465, radius: 46, kind: 'pine' },
      { x: 565, y: 590, radius: 48, kind: 'pine' },
      { x: 965, y: 495, radius: 46, kind: 'pine' },
      { x: 1170, y: 595, radius: 48, kind: 'pine' },
      { x: 760, y: 310, radius: 52, kind: 'iceberg' },
      { x: 455, y: 650, radius: 42, kind: 'snowman' },
      { x: 1055, y: 645, radius: 42, kind: 'snowman' },
      { x: 1380, y: 225, radius: 66, kind: 'iceberg' },
      { x: 145, y: 850, radius: 62, kind: 'iceberg' },
    ],
    nodes: [
      { id: 'fw_01', x: 760, y: 520, kind: 'normal', nextNodeIds: ['fw_02', 'fw_12'], label: 'HUB' },
      { id: 'fw_02', x: 645, y: 405, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['fw_03'] },
      { id: 'fw_03', x: 520, y: 305, kind: 'normal', nextNodeIds: ['fw_04'], trophyCandidate: true },
      { id: 'fw_04', x: 375, y: 295, kind: 'hazard', coinDelta: -3, nextNodeIds: ['fw_05'] },
      { id: 'fw_05', x: 260, y: 400, kind: 'normal', nextNodeIds: ['fw_06'], trophyCandidate: true },
      { id: 'fw_06', x: 240, y: 540, kind: 'warp', warpToNodeId: 'fw_16', nextNodeIds: ['fw_07'], label: 'WARP' },
      { id: 'fw_07', x: 295, y: 680, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['fw_08'], trophyCandidate: true },
      { id: 'fw_08', x: 420, y: 770, kind: 'normal', nextNodeIds: ['fw_09'] },
      { id: 'fw_09', x: 560, y: 740, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['fw_10'] },
      { id: 'fw_10', x: 665, y: 645, kind: 'normal', nextNodeIds: ['fw_01', 'fw_11'], label: 'CROSS' },
      { id: 'fw_11', x: 875, y: 775, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['fw_18'], trophyCandidate: true },
      { id: 'fw_12', x: 875, y: 405, kind: 'normal', nextNodeIds: ['fw_13'], trophyCandidate: true },
      { id: 'fw_13', x: 1000, y: 305, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['fw_14'] },
      { id: 'fw_14', x: 1150, y: 295, kind: 'normal', nextNodeIds: ['fw_15'], trophyCandidate: true },
      { id: 'fw_15', x: 1260, y: 400, kind: 'hazard', coinDelta: -3, nextNodeIds: ['fw_16'] },
      { id: 'fw_16', x: 1280, y: 540, kind: 'warp', warpToNodeId: 'fw_06', nextNodeIds: ['fw_17'], label: 'WARP' },
      { id: 'fw_17', x: 1220, y: 680, kind: 'normal', nextNodeIds: ['fw_18'], trophyCandidate: true },
      { id: 'fw_18', x: 1075, y: 765, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['fw_19'], trophyCandidate: true },
      { id: 'fw_19', x: 945, y: 685, kind: 'normal', nextNodeIds: ['fw_20'] },
      { id: 'fw_20', x: 850, y: 595, kind: 'hazard', coinDelta: -3, nextNodeIds: ['fw_01'] },
    ],
  },

  grand_archipelago: {
    id: 'grand_archipelago',
    name: 'Grand Archipelago',
    subtitle: 'Mega Kingdom Trail',
    tagline: '5 linked islands, boost shops, warp portals & the Royal Finish!',
    accentHex: '#FF9500',
    cardBg: 'linear-gradient(135deg, #0EA5E9 0%, #22C55E 50%, #F59E0B 100%)',
    patternTheme: 'grass',
    waterBg: '#18C4E8',
    waterDeepBg: '#0284C7',
    shoreFoamColor: 'rgba(255, 255, 255, 0.88)',
    islandOuterFill: '#FCD34D',
    islandTopFill: '#6EE755',
    islandCliffFill: '#B45309',
    roadColor: '#92400E',
    roadHighlight: '#FDE047',
    worldWidth: 2660,
    worldHeight: 1440,
    startNodeId: 'ga_01',
    finishNodeId: 'ga_45',
    islands: [
      { x: 405, y: 1020, rx: 285, ry: 265, rotation: -0.05 },
      { x: 645, y: 420, rx: 335, ry: 250, rotation: 0.04 },
      { x: 1275, y: 785, rx: 325, ry: 350, rotation: -0.04 },
      { x: 1840, y: 440, rx: 340, ry: 260, rotation: 0.06 },
      { x: 2265, y: 970, rx: 325, ry: 315, rotation: -0.05 },
    ],
    innerTurf: [
      { x: 405, y: 1015, rx: 225, ry: 205, rotation: -0.05 },
      { x: 645, y: 415, rx: 270, ry: 190, rotation: 0.04 },
      { x: 1275, y: 780, rx: 260, ry: 285, rotation: -0.04 },
      { x: 1840, y: 435, rx: 275, ry: 198, rotation: 0.06 },
      { x: 2265, y: 965, rx: 260, ry: 250, rotation: -0.05 },
    ],
    bridges: [
      { fromX: 485, fromY: 855, toX: 545, toY: 645, width: 50, style: 'wood' },
      { fromX: 905, fromY: 375, toX: 1040, toY: 505, width: 50, style: 'wood' },
      { fromX: 1495, fromY: 775, toX: 1585, toY: 585, width: 50, style: 'obsidian' },
      { fromX: 1985, fromY: 655, toX: 2005, toY: 790, width: 52, style: 'wood' },
      { fromX: 2020, fromY: 1125, toX: 1525, toY: 1015, width: 42, style: 'ice' },
    ],
    landmarks: [
      { x: 115, y: 1030, radius: 78, kind: 'boat', label: 'Harbor Ferry' },
      { x: 395, y: 1035, radius: 66, kind: 'palm', label: 'Harbor Isle' },
      { x: 215, y: 950, radius: 34, kind: 'crate' },
      { x: 280, y: 1110, radius: 30, kind: 'seashell' },
      { x: 655, y: 430, radius: 74, kind: 'palm', label: 'Emerald Jungle' },
      { x: 705, y: 465, radius: 58, kind: 'palm' },
      { x: 565, y: 390, radius: 36, kind: 'rock' },
      { x: 1275, y: 615, radius: 72, kind: 'palm', label: 'Lagoon Hub' },
      { x: 1195, y: 945, radius: 34, kind: 'starfish' },
      { x: 1385, y: 965, radius: 34, kind: 'seashell' },
      { x: 1840, y: 450, radius: 92, kind: 'volcano', label: 'Ember Ridge' },
      { x: 1735, y: 485, radius: 44, kind: 'crystal' },
      { x: 1955, y: 385, radius: 40, kind: 'charred_tree' },
      { x: 2215, y: 970, radius: 74, kind: 'crystal', label: 'Crown Citadel' },
      { x: 2565, y: 740, radius: 76, kind: 'boat', label: 'Royal Galleon' },
      { x: 2110, y: 935, radius: 62, kind: 'palm' },
      { x: 965, y: 825, radius: 56, kind: 'iceberg' },
      { x: 1620, y: 210, radius: 54, kind: 'boat' },
    ],
    nodes: [
      { id: 'ga_01', x: 215, y: 1140, kind: 'normal', nextNodeIds: ['ga_02'], label: 'START', raceProgress: 0 },
      { id: 'ga_02', x: 315, y: 1195, kind: 'coin_bonus', coinDelta: 3, nextNodeIds: ['ga_03'], raceProgress: 2 },
      { id: 'ga_03', x: 425, y: 1200, kind: 'normal', nextNodeIds: ['ga_04'], trophyCandidate: true, raceProgress: 5 },
      { id: 'ga_04', x: 530, y: 1145, kind: 'normal', nextNodeIds: ['ga_05'], raceProgress: 7 },
      { id: 'ga_05', x: 580, y: 1030, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['ga_06'], trophyCandidate: true, raceProgress: 9 },
      { id: 'ga_06', x: 505, y: 915, kind: 'normal', nextNodeIds: ['ga_07', 'ga_s1'], label: 'FORK', raceProgress: 12 },
      { id: 'ga_s1', x: 370, y: 890, kind: 'hazard', coinDelta: -4, nextNodeIds: ['ga_s2'], raceProgress: 14 },
      { id: 'ga_s2', x: 255, y: 830, kind: 'coin_bonus', coinDelta: 6, nextNodeIds: ['ga_s3'], raceProgress: 17 },
      { id: 'ga_s3', x: 335, y: 715, kind: 'normal', nextNodeIds: ['ga_10'], raceProgress: 20 },
      { id: 'ga_07', x: 540, y: 785, kind: 'normal', nextNodeIds: ['ga_08'], raceProgress: 14 },
      { id: 'ga_08', x: 565, y: 655, kind: 'hazard', coinDelta: -3, nextNodeIds: ['ga_09'], raceProgress: 16 },
      { id: 'ga_09', x: 495, y: 545, kind: 'normal', nextNodeIds: ['ga_10'], trophyCandidate: true, raceProgress: 19 },
      { id: 'ga_10', x: 395, y: 470, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['ga_11'], raceProgress: 22 },
      { id: 'ga_11', x: 370, y: 345, kind: 'normal', nextNodeIds: ['ga_12'], raceProgress: 24 },
      { id: 'ga_12', x: 455, y: 245, kind: 'warp', warpToNodeId: 'ga_25', nextNodeIds: ['ga_13'], label: 'WARP', raceProgress: 27 },
      { id: 'ga_13', x: 575, y: 215, kind: 'normal', nextNodeIds: ['ga_14'], trophyCandidate: true, raceProgress: 29 },
      { id: 'ga_14', x: 705, y: 225, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['ga_15'], raceProgress: 31 },
      { id: 'ga_15', x: 825, y: 275, kind: 'shop', shopCost: 10, shopBoostSteps: 3, nextNodeIds: ['ga_16'], label: 'BOOST', raceProgress: 34 },
      { id: 'ga_16', x: 910, y: 375, kind: 'normal', nextNodeIds: ['ga_17'], trophyCandidate: true, raceProgress: 36 },
      { id: 'ga_17', x: 1030, y: 495, kind: 'normal', nextNodeIds: ['ga_18'], raceProgress: 39 },
      { id: 'ga_18', x: 1085, y: 615, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['ga_19'], raceProgress: 41 },
      { id: 'ga_19', x: 1090, y: 740, kind: 'normal', nextNodeIds: ['ga_20'], trophyCandidate: true, raceProgress: 44 },
      { id: 'ga_20', x: 1055, y: 865, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['ga_21'], raceProgress: 46 },
      { id: 'ga_21', x: 1095, y: 990, kind: 'normal', nextNodeIds: ['ga_22', 'ga_n1'], label: 'FORK', raceProgress: 49 },
      { id: 'ga_22', x: 1215, y: 1075, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['ga_23'], raceProgress: 51 },
      { id: 'ga_23', x: 1350, y: 1095, kind: 'normal', nextNodeIds: ['ga_24'], trophyCandidate: true, raceProgress: 54 },
      { id: 'ga_24', x: 1475, y: 1045, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['ga_25'], raceProgress: 56 },
      { id: 'ga_25', x: 1535, y: 925, kind: 'warp', warpToNodeId: 'ga_12', nextNodeIds: ['ga_26'], label: 'WARP', raceProgress: 59 },
      { id: 'ga_26', x: 1495, y: 790, kind: 'normal', nextNodeIds: ['ga_27'], trophyCandidate: true, raceProgress: 61 },
      { id: 'ga_n1', x: 1225, y: 880, kind: 'hazard', coinDelta: -4, nextNodeIds: ['ga_n2'], raceProgress: 52 },
      { id: 'ga_n2', x: 1345, y: 815, kind: 'normal', nextNodeIds: ['ga_n3'], raceProgress: 56 },
      { id: 'ga_n3', x: 1415, y: 705, kind: 'coin_bonus', coinDelta: 3, nextNodeIds: ['ga_27'], raceProgress: 60 },
      { id: 'ga_27', x: 1565, y: 655, kind: 'normal', nextNodeIds: ['ga_28'], raceProgress: 64 },
      { id: 'ga_28', x: 1595, y: 530, kind: 'normal', nextNodeIds: ['ga_29'], trophyCandidate: true, raceProgress: 66 },
      { id: 'ga_29', x: 1580, y: 400, kind: 'hazard', coinDelta: -4, nextNodeIds: ['ga_30'], raceProgress: 69 },
      { id: 'ga_30', x: 1645, y: 285, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['ga_31'], raceProgress: 71 },
      { id: 'ga_31', x: 1770, y: 230, kind: 'normal', nextNodeIds: ['ga_32'], trophyCandidate: true, raceProgress: 74 },
      { id: 'ga_32', x: 1905, y: 240, kind: 'shop', shopCost: 10, shopBoostSteps: 3, nextNodeIds: ['ga_33'], label: 'BOOST', raceProgress: 76 },
      { id: 'ga_33', x: 2025, y: 315, kind: 'normal', nextNodeIds: ['ga_34'], raceProgress: 79 },
      { id: 'ga_34', x: 2095, y: 430, kind: 'warp', warpToNodeId: 'ga_42', nextNodeIds: ['ga_35'], label: 'WARP', raceProgress: 81 },
      { id: 'ga_35', x: 2070, y: 560, kind: 'hazard', knockbackSteps: 2, nextNodeIds: ['ga_36'], raceProgress: 84 },
      { id: 'ga_36', x: 1985, y: 660, kind: 'normal', nextNodeIds: ['ga_37'], trophyCandidate: true, raceProgress: 86 },
      { id: 'ga_37', x: 2005, y: 790, kind: 'coin_bonus', coinDelta: 4, nextNodeIds: ['ga_38'], raceProgress: 88 },
      { id: 'ga_38', x: 1980, y: 920, kind: 'normal', nextNodeIds: ['ga_39'], raceProgress: 90 },
      { id: 'ga_39', x: 2045, y: 1045, kind: 'normal', nextNodeIds: ['ga_40'], trophyCandidate: true, raceProgress: 92 },
      { id: 'ga_40', x: 2165, y: 1125, kind: 'coin_bonus', coinDelta: 5, nextNodeIds: ['ga_41'], raceProgress: 94 },
      { id: 'ga_41', x: 2295, y: 1120, kind: 'normal', nextNodeIds: ['ga_42', 'ga_p1'], label: 'FORK', raceProgress: 95 },
      { id: 'ga_42', x: 2415, y: 1030, kind: 'warp', warpToNodeId: 'ga_34', nextNodeIds: ['ga_43'], label: 'WARP', raceProgress: 97 },
      { id: 'ga_43', x: 2465, y: 905, kind: 'hazard', coinDelta: -4, nextNodeIds: ['ga_44'], raceProgress: 98 },
      { id: 'ga_44', x: 2395, y: 790, kind: 'coin_bonus', coinDelta: 6, nextNodeIds: ['ga_45'], raceProgress: 99 },
      { id: 'ga_p1', x: 2325, y: 1230, kind: 'normal', nextNodeIds: ['ga_p2'], raceProgress: 96 },
      { id: 'ga_p2', x: 2465, y: 1195, kind: 'coin_bonus', coinDelta: 3, nextNodeIds: ['ga_p3'], raceProgress: 97 },
      { id: 'ga_p3', x: 2530, y: 1070, kind: 'normal', nextNodeIds: ['ga_44'], trophyCandidate: true, raceProgress: 98 },
      { id: 'ga_45', x: 2265, y: 805, kind: 'finish', nextNodeIds: ['ga_01'], label: 'FINISH', raceProgress: 100 },
    ],
  },
};

export const ADVENTURE_BOARDS: Record<BoardMapId, AdventureBoardTheme> = {
  grand_archipelago: expandBoardTo150Tiles(RAW_ADVENTURE_BOARDS.grand_archipelago, 2.25, 150),
  sunny_island: expandBoardTo150Tiles(RAW_ADVENTURE_BOARDS.sunny_island, 4.15, 150),
  volcano_lava: expandBoardTo150Tiles(RAW_ADVENTURE_BOARDS.volcano_lava, 4.25, 150),
  frosty_winter: expandBoardTo150Tiles(RAW_ADVENTURE_BOARDS.frosty_winter, 4.7, 150),
};

export const ADVENTURE_BOARD_LIST: AdventureBoardTheme[] = [
  ADVENTURE_BOARDS.grand_archipelago,
  ADVENTURE_BOARDS.sunny_island,
  ADVENTURE_BOARDS.volcano_lava,
  ADVENTURE_BOARDS.frosty_winter,
];

export function getBoardNode(mapId: BoardMapId, nodeId: string): BoardNode {
  const board = ADVENTURE_BOARDS[mapId] ?? ADVENTURE_BOARDS.sunny_island;
  return board.nodes.find((n) => n.id === nodeId) ?? board.nodes[0];
}

export function pickNextTrophyNodeId(
  mapId: BoardMapId,
  currentTrophyNodeId?: string,
  excludeNodeIds: string[] = [],
): string {
  const board = ADVENTURE_BOARDS[mapId];
  const candidates = board.nodes.filter(
    (n) =>
      n.trophyCandidate &&
      n.id !== currentTrophyNodeId &&
      !excludeNodeIds.includes(n.id),
  );
  const pool =
    candidates.length > 0
      ? candidates
      : board.nodes.filter((n) => n.trophyCandidate && n.id !== currentTrophyNodeId);
  const fallback = pool.length > 0 ? pool : board.nodes;
  return fallback[Math.floor(Math.random() * fallback.length)].id;
}

export function findReverseNodeId(mapId: BoardMapId, fromNodeId: string, steps: number): string {
  const board = ADVENTURE_BOARDS[mapId];
  let cursor = fromNodeId;
  for (let i = 0; i < steps; i++) {
    const prev = board.nodes.find((n) => n.nextNodeIds.includes(cursor));
    if (!prev) break;
    cursor = prev.id;
  }
  return cursor;
}

export function shortestStepsToTarget(
  mapId: BoardMapId,
  startId: string,
  targetId: string,
): number {
  if (startId === targetId) return 0;
  const visited = new Set<string>([startId]);
  const q: { id: string; dist: number }[] = [{ id: startId, dist: 0 }];
  while (q.length > 0) {
    const cur = q.shift()!;
    const node = getBoardNode(mapId, cur.id);
    for (const nextId of node.nextNodeIds) {
      if (nextId === targetId) return cur.dist + 1;
      if (!visited.has(nextId)) {
        visited.add(nextId);
        q.push({ id: nextId, dist: cur.dist + 1 });
      }
    }
  }
  return 9999;
}

export function getRaceProgressPct(mapId: BoardMapId, nodeId: string): number {
  const board = ADVENTURE_BOARDS[mapId] ?? ADVENTURE_BOARDS.sunny_island;
  const node = getBoardNode(mapId, nodeId);
  if (typeof node.raceProgress === 'number') {
    return node.raceProgress;
  }
  if (node.id === board.finishNodeId) return 100;
  if (node.id === board.startNodeId) return 0;
  const totalDist = Math.max(1, shortestStepsToTarget(mapId, board.startNodeId, board.finishNodeId));
  const remDist = shortestStepsToTarget(mapId, node.id, board.finishNodeId);
  return Math.max(2, Math.min(98, Math.round(((totalDist - remDist) / totalDist) * 100)));
}

