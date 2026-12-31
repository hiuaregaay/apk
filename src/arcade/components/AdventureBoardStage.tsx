import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Coins,
  Crown,
  Flag,
  Home,
  LocateFixed,
  Map as MapIcon,
  Pause,
  Play,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Heart,
} from 'lucide-react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import {
  ADVENTURE_BOARDS,
  AdventureBoardTheme,
  BoardBridge,
  BoardLandmarkKind,
  findReverseNodeId,
  getBoardNode,
  getRaceProgressPct,
  pickNextTrophyNodeId,
  shortestStepsToTarget,
} from '../data/adventureBoards';
import {
  ADVENTURE_ITEMS,
  ADVENTURE_MAX_HP,
  GRENADE_BLAST_RADIUS,
  GRENADE_MAX_RANGE,
} from '../data/adventureItems';
import { drawSoftShadow } from '../engine/canvas25d';
import {
  AdventureBoardTrap,
  AdventureItemId,
  AdventureMatchState,
  AuraId,
  BoardNode,
  BoardPlayerState,
  HeadgearId,
  WeaponId,
} from '../types';
import { PhysicsNumberWheel } from './PhysicsNumberWheel';
import { StickmanIcon } from './StickmanBadge';

interface AdventureBoardStageProps {
  match: AdventureMatchState;
  muted: boolean;
  tabletopFlip?: boolean;
  audio: ArcadeAudio;
  onUpdateMatch: (next: AdventureMatchState) => void;
  onTriggerMiniGame: (stateForMiniGame: AdventureMatchState) => void;
  onFinishVictory: (finalState: AdventureMatchState) => void;
  onToggleMute: () => void;
  onExitAndSave: (currentState: AdventureMatchState) => void;
}

function getActivePlayerIndex(state: AdventureMatchState): number {
  return state.turnOrder?.[state.turnOrderIndex] ?? state.turnOrderIndex;
}

const TROPHY_COST = 15;
const INK = '#111111';

interface PawnHopAnim {
  playerIndex: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startAt: number;
  durationMs: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  startAt: number;
  durationMs: number;
  color: string;
}

interface FloatingDeltaText {
  x: number;
  y: number;
  text: string;
  color: string;
  startAt: number;
  durationMs: number;
}

function getGameplayZoom(): number {
  if (typeof window === 'undefined') return 1.16;
  return Math.max(1.02, Math.min(1.24, Math.min(window.innerWidth, window.innerHeight) / 590));
}

/** Draw compact floating step counter pill beside hopping pawn */
function drawCanvasStepPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  stepsLeft: number,
  accentColor: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const label = `${stepsLeft}`;
  ctx.fillStyle = 'rgba(17,17,17,0.28)';
  ctx.beginPath();
  ctx.roundRect(-18, -14, 38, 34, 14);
  ctx.fill();

  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-20, -18, 40, 34, 14);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-16.5, -14.5, 33, 27, 11);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 18px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -0.5);
  ctx.restore();
}

interface ViewBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface PrecomputedRoadSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ctrlX: number;
  ctrlY: number;
  midX: number;
  midY: number;
  ang: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface BoardRenderCache {
  roadSegments: PrecomputedRoadSeg[];
  sortedLandmarks: AdventureBoardTheme['landmarks'];
  warpIdxMap: Map<string, number>;
}

const BOARD_RENDER_CACHE = new Map<string, BoardRenderCache>();

function getBoardRenderCache(board: AdventureBoardTheme): BoardRenderCache {
  const existing = BOARD_RENDER_CACHE.get(board.id);
  if (existing) return existing;

  const nodeMap = new Map<string, BoardNode>();
  for (const n of board.nodes) {
    nodeMap.set(n.id, n);
  }

  const roadSegments: PrecomputedRoadSeg[] = [];
  for (let idx = 0; idx < board.nodes.length; idx++) {
    const n = board.nodes[idx];
    for (const nid of n.nextNodeIds) {
      const target = nodeMap.get(nid);
      if (!target) continue;
      const dx = target.x - n.x;
      const dy = target.y - n.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const curveSign = idx % 2 === 0 ? 1 : -1;
      const ctrlX = (n.x + target.x) / 2 + perpX * Math.min(24, dist * 0.14) * curveSign;
      const ctrlY = (n.y + target.y) / 2 + perpY * Math.min(24, dist * 0.14) * curveSign;
      const midX = 0.25 * n.x + 0.5 * ctrlX + 0.25 * target.x;
      const midY = 0.25 * n.y + 0.5 * ctrlY + 0.25 * target.y;
      const ang = Math.atan2(target.y - n.y, target.x - n.x);
      roadSegments.push({
        x1: n.x,
        y1: n.y,
        x2: target.x,
        y2: target.y,
        ctrlX,
        ctrlY,
        midX,
        midY,
        ang,
        minX: Math.min(n.x, target.x, ctrlX) - 36,
        maxX: Math.max(n.x, target.x, ctrlX) + 36,
        minY: Math.min(n.y, target.y, ctrlY) - 36,
        maxY: Math.max(n.y, target.y, ctrlY) + 36,
      });
    }
  }

  const sortedLandmarks = [...board.landmarks].sort((a, b) => a.y - b.y);
  const warpNodes = board.nodes.filter((nd) => nd.kind === 'warp');
  const warpIdxMap = new Map<string, number>();
  for (const n of board.nodes) {
    if (n.kind === 'warp') {
      const wi = warpNodes.findIndex((wn) => wn.id === n.id || wn.warpToNodeId === n.id);
      warpIdxMap.set(n.id, Math.max(0, wi % 2));
    }
  }

  const cache: BoardRenderCache = { roadSegments, sortedLandmarks, warpIdxMap };
  BOARD_RENDER_CACHE.set(board.id, cache);
  return cache;
}

/** Paint vibrant cartoon water/lava/ice backdrop + frustum-culled sculpted multi-island terrain */
function drawCartoonTerrain(
  ctx: CanvasRenderingContext2D,
  board: AdventureBoardTheme,
  timeSec: number,
  view: ViewBounds,
  lowDetail: boolean,
) {
  const visX = Math.max(-450, view.minX - 60);
  const visY = Math.max(-450, view.minY - 60);
  const visW = Math.min(board.worldWidth + 450, view.maxX + 60) - visX;
  const visH = Math.min(board.worldHeight + 450, view.maxY + 60) - visY;
  if (visW > 0 && visH > 0) {
    const grad = ctx.createLinearGradient(0, 0, 0, board.worldHeight);
    grad.addColorStop(0, board.waterBg);
    grad.addColorStop(1, board.waterDeepBg);
    ctx.fillStyle = grad;
    ctx.fillRect(visX, visY, visW, visH);
  }

  // Balanced ocean/lava/ice waves (frustum-culled)
  if (!lowDetail) {
    if (board.id === 'sunny_island' || board.id === 'grand_archipelago') {
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 34; i++) {
        const wx = -240 + ((i * 211 + timeSec * 15) % (board.worldWidth + 460));
        const wy = -60 + ((i * 157) % (board.worldHeight + 120));
        if (wx + 90 < view.minX || wx - 20 > view.maxX || wy + 20 < view.minY || wy - 20 > view.maxY) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 20, wy - 8, wx + 40, wy);
        ctx.quadraticCurveTo(wx + 60, wy + 7, wx + 80, wy - 1);
        ctx.stroke();
      }
    } else if (board.id === 'volcano_lava') {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const lx = -180 + ((i * 245) % (board.worldWidth + 320));
        const ly = 60 + ((i * 173) % (board.worldHeight - 80));
        if (lx + 190 < view.minX || lx - 20 > view.maxX || ly + 45 < view.minY || ly - 45 > view.maxY) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.bezierCurveTo(lx + 65, ly - 32, lx + 115, ly + 32, lx + 180, ly);
        ctx.stroke();
      }
      for (let b = 0; b < 18; b++) {
        const bx = -60 + ((b * 183) % (board.worldWidth + 120));
        const by = 60 + ((b * 239) % (board.worldHeight - 100));
        if (bx + 30 < view.minX || bx - 30 > view.maxX || by + 30 < view.minY || by - 30 > view.maxY) {
          continue;
        }
        const phase = (timeSec * 0.72 + b * 0.33) % 1;
        const rad = 6 + phase * 18;
        ctx.fillStyle = `rgba(254, 240, 138, ${0.72 * (1 - phase)})`;
        ctx.strokeStyle = `rgba(234, 88, 12, ${0.75 * (1 - phase)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const ix = -200 + ((i * 223 + timeSec * 11) % (board.worldWidth + 380));
        const iy = 30 + ((i * 167) % (board.worldHeight - 60));
        if (ix + 54 < view.minX || ix - 10 > view.maxX || iy + 14 < view.minY || iy - 14 > view.maxY) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix + 44, iy);
        ctx.stroke();
      }
    }
  }

  const visibleIslands = board.islands.filter(
    (isl) =>
      isl.x + isl.rx + 45 >= view.minX &&
      isl.x - isl.rx - 45 <= view.maxX &&
      isl.y + isl.ry + 45 >= view.minY &&
      isl.y - isl.ry - 45 <= view.maxY,
  );

  // Animated Shoreline Foam / Magma Glow Ring
  const foamPulse = 13 + Math.sin(timeSec * 2.5) * 4.5;
  ctx.fillStyle = board.shoreFoamColor;
  for (const isl of visibleIslands) {
    ctx.beginPath();
    ctx.ellipse(
      isl.x,
      isl.y + 8,
      isl.rx + foamPulse,
      isl.ry + foamPulse * 0.85,
      isl.rotation ?? 0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // 3D Island Cliff Extrusions
  ctx.fillStyle = board.islandCliffFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lowDetail ? 5 : 8;
  for (const isl of visibleIslands) {
    ctx.beginPath();
    ctx.ellipse(isl.x, isl.y + 18, isl.rx, isl.ry, isl.rotation ?? 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Outer Island Surface (Sandy Beach / Volcanic Rim / Ice Shelf)
  ctx.fillStyle = board.islandOuterFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lowDetail ? 4 : 6;
  for (const isl of visibleIslands) {
    ctx.beginPath();
    ctx.ellipse(isl.x, isl.y, isl.rx, isl.ry, isl.rotation ?? 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Seamless outer fill blend across merged lobes
  ctx.fillStyle = board.islandOuterFill;
  for (const isl of visibleIslands) {
    ctx.beginPath();
    ctx.ellipse(isl.x, isl.y, isl.rx - 4, isl.ry - 4, isl.rotation ?? 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner Turf Surface (Zero per-frame radial gradient allocations!)
  const visibleTurf = board.innerTurf.filter(
    (turf) =>
      turf.x + turf.rx + 36 >= view.minX &&
      turf.x - turf.rx - 36 <= view.maxX &&
      turf.y + turf.ry + 36 >= view.minY &&
      turf.y - turf.ry - 36 <= view.maxY,
  );
  ctx.fillStyle = board.islandTopFill;
  for (const turf of visibleTurf) {
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(turf.x, turf.y, turf.rx + 18, turf.ry + 16, turf.rotation ?? 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(turf.x, turf.y, turf.rx + 4, turf.ry + 4, turf.rotation ?? 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rich Surface Details (skipped at overview zoom where sub-pixel)
  if (lowDetail) return;

  if (board.id === 'sunny_island' || board.id === 'grand_archipelago') {
    const flowerColors = ['#FB7185', '#FDE047', '#FFFFFF', '#C084FC'];
    for (let t = 0; t < visibleTurf.length; t++) {
      const turf = visibleTurf[t];
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let g = 0; g < 7; g++) {
        const ang = g * 0.92 + t;
        const gx = turf.x + Math.cos(ang) * turf.rx * 0.56;
        const gy = turf.y + Math.sin(ang) * turf.ry * 0.5;
        ctx.beginPath();
        ctx.moveTo(gx - 5, gy + 4);
        ctx.lineTo(gx - 8, gy - 5);
        ctx.moveTo(gx, gy + 4);
        ctx.lineTo(gx + 1, gy - 7);
        ctx.moveTo(gx + 5, gy + 4);
        ctx.lineTo(gx + 8, gy - 4);
        ctx.stroke();
      }
      for (let fl = 0; fl < 5; fl++) {
        const ang = fl * 1.28 + t * 0.7;
        const fx = turf.x + Math.cos(ang) * turf.rx * 0.72;
        const fy = turf.y + Math.sin(ang) * turf.ry * 0.66;
        ctx.fillStyle = flowerColors[(fl + t) % flowerColors.length];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let p = 0; p < visibleIslands.length; p++) {
      const isl = visibleIslands[p];
      for (let k = 0; k < 6; k++) {
        const ang = k * 1.05 + p * 0.5;
        const px = isl.x + Math.cos(ang) * (isl.rx - 22);
        const py = isl.y + Math.sin(ang) * (isl.ry - 20);
        ctx.fillStyle = k % 2 === 0 ? '#D97706' : '#F59E0B';
        ctx.beginPath();
        ctx.ellipse(px, py, 5, 3.2, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (board.id === 'volcano_lava') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
    ctx.lineWidth = 3;
    for (const turf of visibleTurf) {
      ctx.beginPath();
      ctx.moveTo(turf.x - turf.rx * 0.4, turf.y - 12);
      ctx.lineTo(turf.x - 10, turf.y + 8);
      ctx.lineTo(turf.x + turf.rx * 0.3, turf.y - 4);
      ctx.stroke();
    }
    for (let p = 0; p < visibleIslands.length; p++) {
      const isl = visibleIslands[p];
      for (let k = 0; k < 5; k++) {
        const ang = k * 1.2 + p;
        const px = isl.x + Math.cos(ang) * (isl.rx - 24);
        const py = isl.y + Math.sin(ang) * (isl.ry - 22);
        ctx.fillStyle = '#451A1A';
        ctx.beginPath();
        ctx.ellipse(px, py, 6, 3.8, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    for (const turf of visibleTurf) {
      ctx.beginPath();
      ctx.ellipse(
        turf.x - turf.rx * 0.25,
        turf.y - turf.ry * 0.25,
        turf.rx * 0.35,
        turf.ry * 0.2,
        0.1,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
}

/** Paint wooden plank / obsidian / ice bridges connecting islands */
function drawBoardBridge(ctx: CanvasRenderingContext2D, br: BoardBridge) {
  const dx = br.toX - br.fromX;
  const dy = br.toY - br.fromY;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const halfW = br.width / 2;

  ctx.save();
  ctx.translate(br.fromX, br.fromY);
  ctx.rotate(ang);

  ctx.fillStyle = 'rgba(17,17,17,0.24)';
  ctx.beginPath();
  ctx.roundRect(0, -halfW + 10, len, br.width, 8);
  ctx.fill();

  if (br.style === 'wood') {
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.fillRect(4, -halfW - 4, len - 8, 8);
    ctx.strokeRect(4, -halfW - 4, len - 8, 8);
    ctx.fillRect(4, halfW - 4, len - 8, 8);
    ctx.strokeRect(4, halfW - 4, len - 8, 8);

    const plankStep = 20;
    const count = Math.max(3, Math.floor(len / plankStep));
    for (let i = 0; i < count; i++) {
      const px = (i / count) * len;
      const pw = len / count - 2;
      ctx.fillStyle = i % 2 === 0 ? '#D97706' : '#B45309';
      ctx.beginPath();
      ctx.roundRect(px, -halfW + 2, pw, br.width - 4, 4);
      ctx.fill();
      ctx.stroke();
    }
  } else if (br.style === 'obsidian') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    const slabStep = 28;
    const count = Math.max(3, Math.floor(len / slabStep));
    for (let i = 0; i < count; i++) {
      const px = (i / count) * len;
      const pw = len / count - 3;
      ctx.beginPath();
      ctx.roundRect(px, -halfW + 2, pw, br.width - 4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 5, -halfW + 10);
      ctx.lineTo(px + pw - 5, halfW - 10);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
    }
  } else {
    ctx.fillStyle = '#7DD3FC';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(0, -halfW + 2, len, br.width - 4, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.roundRect(6, -halfW + 6, len - 12, br.width * 0.42, 8);
    ctx.fill();
  }

  ctx.restore();
}

/** Draw lush cartoon 2.5D props with soft drop shadows & water ripples for boats */
function drawBoardLandmark(
  ctx: CanvasRenderingContext2D,
  lm: { x: number; y: number; radius: number; kind: BoardLandmarkKind; label?: string },
  timeSec: number,
) {
  ctx.save();
  if (lm.kind === 'boat') {
    const bob = Math.sin(timeSec * 2.2 + lm.x * 0.01) * 4;
    // Gentle expanding water ripples around anchored boat
    for (let r = 0; r < 2; r++) {
      const rp = (timeSec * 0.55 + r * 0.5) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - rp)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(lm.x, lm.y + 18, 50 + rp * 26, 18 + rp * 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawSoftShadow(ctx, lm.x, lm.y + 24, 54, 20, 0.22);
    ctx.save();
    ctx.translate(lm.x, lm.y + bob);
    ctx.rotate(Math.sin(timeSec * 1.5) * 0.04);

    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-48, 0);
    ctx.quadraticCurveTo(0, 32, 48, 0);
    ctx.lineTo(36, 20);
    ctx.quadraticCurveTo(0, 36, -36, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.fillRect(-3, -64, 6, 64);
    ctx.strokeRect(-3, -64, 6, 64);

    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.quadraticCurveTo(36, -42, 4, -18);
    ctx.lineTo(-28, -22);
    ctx.quadraticCurveTo(-12, -42, 0, -60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(22, -57);
    ctx.lineTo(0, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (lm.kind === 'palm') {
    drawSoftShadow(ctx, lm.x + 8, lm.y + 18, 36, 16, 0.3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lm.x, lm.y + 14);
    ctx.quadraticCurveTo(lm.x - 10, lm.y - 16, lm.x + 6, lm.y - 44);
    ctx.stroke();

    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(lm.x, lm.y + 14);
    ctx.quadraticCurveTo(lm.x - 10, lm.y - 16, lm.x + 6, lm.y - 44);
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    for (const [cx, cy] of [
      [lm.x - 2, lm.y - 40],
      [lm.x + 10, lm.y - 38],
      [lm.x + 4, lm.y - 34],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const sway = Math.sin(timeSec * 1.8 + lm.x * 0.02) * 0.08;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    for (let f = 0; f < 6; f++) {
      const ang = (f * Math.PI * 2) / 6 + sway;
      ctx.fillStyle = f % 2 === 0 ? '#22C55E' : '#16A34A';
      ctx.beginPath();
      ctx.ellipse(
        lm.x + 6 + Math.cos(ang) * 26,
        lm.y - 44 + Math.sin(ang) * 22,
        24,
        10,
        ang,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
  } else if (lm.kind === 'seashell') {
    drawSoftShadow(ctx, lm.x, lm.y + 6, 15, 7, 0.25);
    ctx.fillStyle = '#FDA4AF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lm.x, lm.y + 2, 13, Math.PI, 0);
    ctx.lineTo(lm.x, lm.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (lm.kind === 'starfish') {
    drawSoftShadow(ctx, lm.x, lm.y + 6, 16, 8, 0.25);
    ctx.fillStyle = '#FB7185';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? 17 : 7;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = lm.x + Math.cos(a) * rad;
      const py = lm.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (lm.kind === 'rock') {
    drawSoftShadow(ctx, lm.x, lm.y + 10, 24, 11, 0.3);
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(lm.x, lm.y, 22, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.ellipse(lm.x - 6, lm.y - 4, 8, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.kind === 'crate') {
    drawSoftShadow(ctx, lm.x, lm.y + 12, 22, 10, 0.32);
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(lm.x - 16, lm.y - 16, 32, 32, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lm.x - 16, lm.y - 16);
    ctx.lineTo(lm.x + 16, lm.y + 16);
    ctx.moveTo(lm.x + 16, lm.y - 16);
    ctx.lineTo(lm.x - 16, lm.y + 16);
    ctx.stroke();
  } else if (lm.kind === 'volcano') {
    const r = lm.radius * 0.72;
    drawSoftShadow(ctx, lm.x, lm.y + 22, r * 1.05, r * 0.48, 0.36);

    ctx.fillStyle = '#57534E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lm.x - r, lm.y + r * 0.42);
    ctx.lineTo(lm.x - r * 0.38, lm.y - r * 0.62);
    ctx.lineTo(lm.x + r * 0.38, lm.y - r * 0.62);
    ctx.lineTo(lm.x + r, lm.y + r * 0.42);
    ctx.quadraticCurveTo(lm.x, lm.y + r * 0.65, lm.x - r, lm.y + r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(lm.x - 8, lm.y - r * 0.52);
    ctx.quadraticCurveTo(lm.x - 18, lm.y - 4, lm.x - 6, lm.y + r * 0.34);
    ctx.lineTo(lm.x + 8, lm.y + r * 0.36);
    ctx.quadraticCurveTo(lm.x + 2, lm.y - 6, lm.x + 10, lm.y - r * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(lm.x, lm.y - r * 0.6, r * 0.36, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let s = 0; s < 3; s++) {
      const sp = (timeSec * 0.45 + s * 0.33) % 1;
      const sx = lm.x + Math.sin(timeSec * 2 + s * 2) * 10;
      const sy = lm.y - r * 0.72 - sp * 46;
      ctx.fillStyle = `rgba(226, 232, 240, ${0.65 * (1 - sp)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 9 + sp * 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (lm.kind === 'lava_pool') {
    drawSoftShadow(ctx, lm.x, lm.y + 8, lm.radius * 0.72, lm.radius * 0.4, 0.3);
    ctx.fillStyle = '#EA580C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(lm.x, lm.y, lm.radius * 0.68, lm.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(lm.x, lm.y, lm.radius * 0.4, lm.radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.kind === 'charred_tree') {
    drawSoftShadow(ctx, lm.x, lm.y + 12, 22, 10, 0.3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lm.x, lm.y + 10);
    ctx.lineTo(lm.x, lm.y - 24);
    ctx.moveTo(lm.x, lm.y - 10);
    ctx.lineTo(lm.x - 14, lm.y - 26);
    ctx.moveTo(lm.x, lm.y - 14);
    ctx.lineTo(lm.x + 14, lm.y - 30);
    ctx.stroke();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (lm.kind === 'crystal') {
    drawSoftShadow(ctx, lm.x, lm.y + 14, 28, 12, 0.28);
    const drawShard = (ox: number, oy: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(lm.x + ox, lm.y + oy - h);
      ctx.lineTo(lm.x + ox + w, lm.y + oy - h * 0.35);
      ctx.lineTo(lm.x + ox + w * 0.6, lm.y + oy);
      ctx.lineTo(lm.x + ox - w * 0.6, lm.y + oy);
      ctx.lineTo(lm.x + ox - w, lm.y + oy - h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawShard(-14, 8, 12, 34, '#38BDF8');
    drawShard(14, 10, 11, 30, '#A855F7');
    drawShard(0, 12, 16, 48, '#22D3EE');
  } else if (lm.kind === 'pine') {
    drawSoftShadow(ctx, lm.x, lm.y + 14, 28, 12, 0.3);
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.fillRect(lm.x - 6, lm.y - 2, 12, 16);
    ctx.strokeRect(lm.x - 6, lm.y - 2, 12, 16);

    for (let tier = 0; tier < 2; tier++) {
      const ty = lm.y - tier * 20;
      const tw = 28 - tier * 6;
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(lm.x, ty - 34);
      ctx.lineTo(lm.x + tw, ty);
      ctx.lineTo(lm.x - tw, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(lm.x, ty - 34);
      ctx.lineTo(lm.x + tw * 0.52, ty - 16);
      ctx.quadraticCurveTo(lm.x, ty - 12, lm.x - tw * 0.52, ty - 16);
      ctx.closePath();
      ctx.fill();
    }
  } else if (lm.kind === 'snowman') {
    drawSoftShadow(ctx, lm.x, lm.y + 12, 22, 10, 0.25);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(lm.x, lm.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lm.x, lm.y - 21, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF3B30';
    ctx.fillRect(lm.x - 10, lm.y - 12, 20, 5);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(lm.x + 2, lm.y - 21);
    ctx.lineTo(lm.x + 14, lm.y - 19);
    ctx.lineTo(lm.x + 2, lm.y - 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(lm.x - 12, lm.y - 33, 24, 4);
    ctx.fillRect(lm.x - 8, lm.y - 45, 16, 12);
  } else if (lm.kind === 'igloo') {
    drawSoftShadow(ctx, lm.x, lm.y + 16, 44, 18, 0.28);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(lm.x, lm.y + 6, 36, Math.PI, 0);
    ctx.lineTo(lm.x + 36, lm.y + 14);
    ctx.lineTo(lm.x - 36, lm.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(lm.x, lm.y + 14, 13, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (lm.kind === 'iceberg') {
    const bob = Math.sin(timeSec * 1.6 + lm.x * 0.02) * 3;
    drawSoftShadow(ctx, lm.x, lm.y + 16, 42, 16, 0.22);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lm.x - 36, lm.y + 8 + bob);
    ctx.lineTo(lm.x - 18, lm.y - 26 + bob);
    ctx.lineTo(lm.x + 6, lm.y - 16 + bob);
    ctx.lineTo(lm.x + 24, lm.y - 32 + bob);
    ctx.lineTo(lm.x + 38, lm.y + 8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** Paint thick, beveled 3D cylinder/puck stepping-stone tile + Magic Warp Portals + Shop & Finish Pedestal */
function drawSteppingStoneTile(
  ctx: CanvasRenderingContext2D,
  n: BoardNode,
  isTrophyNode: boolean,
  isFinishNode: boolean,
  timeSec: number,
  warpPairIndex: number,
  lowDetail = false,
) {
  const isSpecialGrand = isTrophyNode || isFinishNode;
  const radius = isSpecialGrand ? 54 : 42;
  const ry = radius * 0.72;
  const extrudeH = isSpecialGrand ? 13 : 10;

  if (!lowDetail) {
    drawSoftShadow(ctx, n.x, n.y + extrudeH + 5, radius + 5, ry + 3, 0.34);
  }

  let topFill = '#38BDF8';
  let sideFill = '#0284C7';
  let innerRing = '#7DD3FC';

  if (n.kind === 'coin_bonus') {
    topFill = '#FFCC00';
    sideFill = '#D97706';
    innerRing = '#FEF08A';
  } else if (n.kind === 'hazard') {
    topFill = '#EF4444';
    sideFill = '#991B1B';
    innerRing = '#FCA5A5';
  } else if (n.kind === 'warp') {
    topFill = warpPairIndex === 0 ? '#7C3AED' : '#06B6D4';
    sideFill = warpPairIndex === 0 ? '#4C1D95' : '#0E7490';
    innerRing = warpPairIndex === 0 ? '#C4B5FD' : '#A5F3FC';
  } else if (n.kind === 'shop') {
    topFill = '#10B981';
    sideFill = '#065F46';
    innerRing = '#A7F3D0';
  } else if (n.label === 'START' || n.label === 'HUB') {
    topFill = '#4ADE80';
    sideFill = '#15803D';
    innerRing = '#BBF7D0';
  }

  if (isFinishNode) {
    topFill = '#FFFDF7';
    sideFill = '#B45309';
    innerRing = '#FFCC00';
    ctx.strokeStyle = `rgba(255, 204, 0, ${0.65 + Math.sin(timeSec * 5.5) * 0.3})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, radius + 14, ry + 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isTrophyNode) {
    topFill = '#FFD60A';
    sideFill = '#B45309';
    innerRing = '#FEF9C3';

    ctx.strokeStyle = `rgba(255, 214, 10, ${0.55 + Math.sin(timeSec * 5) * 0.35})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, radius + 12, ry + 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (n.kind === 'warp') {
    const ringCol = warpPairIndex === 0 ? 'rgba(168, 85, 247, 0.45)' : 'rgba(34, 211, 238, 0.45)';
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 2, radius + 10 + Math.sin(timeSec * 4) * 2.5, (radius + 10) * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3D Cylinder Side Extrusion
  ctx.fillStyle = sideFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + extrudeH, radius, ry, 0, 0, Math.PI);
  ctx.lineTo(n.x - radius, n.y);
  ctx.ellipse(n.x, n.y, radius, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top Glossy Puck Face
  ctx.fillStyle = topFill;
  ctx.beginPath();
  ctx.ellipse(n.x, n.y, radius, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isFinishNode) {
    // Checkered outer ring segments for FINISH pedestal
    for (let c = 0; c < 12; c++) {
      const a0 = (c * Math.PI * 2) / 12;
      const a1 = ((c + 1) * Math.PI * 2) / 12;
      ctx.fillStyle = c % 2 === 0 ? INK : '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, radius - 2, ry - 1.5, 0, a0, a1);
      ctx.ellipse(n.x, n.y, radius - 12, ry - 8.5, 0, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#FFCC00';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, radius - 12, ry - 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = innerRing;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, radius - 7, ry - 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (!lowDetail) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y - 2, radius - 9, ry - 7, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isFinishNode) {
    // Floating waving Checkered Flag above Royal Finish Pedestal (icon-only, zero text)
    const wave = Math.sin(timeSec * 5) * 3;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(n.x - 16, n.y - 54, 5, 50);
    ctx.strokeRect(n.x - 16, n.y - 54, 5, 50);

    // Golden finial orb atop flagpole
    ctx.fillStyle = '#FFCC00';
    ctx.beginPath();
    ctx.arc(n.x - 13.5, n.y - 57, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(n.x - 11, n.y - 54);
    ctx.quadraticCurveTo(n.x + 6, n.y - 58 + wave, n.x + 25, n.y - 50 - wave);
    ctx.lineTo(n.x + 25, n.y - 26 - wave);
    ctx.quadraticCurveTo(n.x + 6, n.y - 32 + wave, n.x - 11, n.y - 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Checkered squares on flag
    ctx.fillStyle = INK;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 3; col++) {
        if ((r + col) % 2 === 0) {
          ctx.fillRect(n.x - 9 + col * 10.5, n.y - 51 + r * 10 + (col === 1 ? wave * 0.4 : 0), 8.5, 8.5);
        }
      }
    }
  } else if (isTrophyNode) {
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    for (let s = 0; s < 10; s++) {
      const sr = s % 2 === 0 ? 18 : 8;
      const sa = (s * Math.PI) / 5 - Math.PI / 2;
      const px = n.x + Math.cos(sa) * sr;
      const py = n.y + Math.sin(sa) * sr * 0.72;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    const bounceY = n.y - 38 + Math.sin(timeSec * 4.5) * 5;
    ctx.fillStyle = '#FFCC00';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.arc(n.x - 14, bounceY - 6, 6, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(n.x + 14, bounceY - 6, 6, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(n.x - 15, bounceY - 15);
    ctx.lineTo(n.x + 15, bounceY - 15);
    ctx.quadraticCurveTo(n.x + 13, bounceY + 4, n.x, bounceY + 5);
    ctx.quadraticCurveTo(n.x - 13, bounceY + 4, n.x - 15, bounceY - 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillRect(n.x - 3.5, bounceY + 4, 7, 7);
    ctx.strokeRect(n.x - 3.5, bounceY + 4, 7, 7);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(n.x - 11, bounceY + 11, 22, 6);
    ctx.strokeRect(n.x - 11, bounceY + 11, 22, 6);

    for (let sp = 0; sp < 3; sp++) {
      const ang = timeSec * 2.8 + (sp * Math.PI * 2) / 3;
      const sx = n.x + Math.cos(ang) * 26;
      const sy = bounceY - 4 + Math.sin(ang) * 12;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'shop') {
    // Icon-only Boost Shop: Lightning Bolt + Coin emblem
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(n.x - 2, n.y - 11);
    ctx.lineTo(n.x + 6, n.y - 11);
    ctx.lineTo(n.x + 1, n.y - 2);
    ctx.lineTo(n.x + 7, n.y - 2);
    ctx.lineTo(n.x - 4, n.y + 11);
    ctx.lineTo(n.x - 1, n.y + 1);
    ctx.lineTo(n.x - 7, n.y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (n.kind === 'coin_bonus') {
    // Icon-only Coin Bonus: Embossed Gold Coin with + mark
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(n.x - 4.5, n.y);
    ctx.lineTo(n.x + 4.5, n.y);
    ctx.moveTo(n.x, n.y - 4);
    ctx.lineTo(n.x, n.y + 4);
    ctx.stroke();
  } else if (n.kind === 'hazard') {
    // Icon-only Hazard: Knockback Reverse Arrows or Lightning Bolt
    if (n.knockbackSteps) {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(n.x + 1, n.y, 8, -Math.PI * 0.6, Math.PI * 0.75);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(n.x - 10, n.y + 1);
      ctx.lineTo(n.x - 4, n.y - 6);
      ctx.lineTo(n.x - 2, n.y + 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(n.x - 1, n.y - 11);
      ctx.lineTo(n.x + 7, n.y - 11);
      ctx.lineTo(n.x + 2, n.y - 2);
      ctx.lineTo(n.x + 8, n.y - 2);
      ctx.lineTo(n.x - 3, n.y + 11);
      ctx.lineTo(n.x, n.y + 1);
      ctx.lineTo(n.x - 6, n.y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (n.kind === 'warp') {
    const spin = timeSec * 3.8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 18, 12, 0, spin, spin + Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = warpPairIndex === 0 ? '#FDE047' : '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 10, 6.8, 0, -spin * 1.4, -spin * 1.4 + Math.PI * 1.4);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.label === 'START' || n.label === 'HUB') {
    // Icon-only Start/Hub Play Chevron
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(n.x - 6, n.y - 8);
    ctx.lineTo(n.x + 9, n.y);
    ctx.lineTo(n.x - 6, n.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (n.nextNodeIds.length > 1) {
    // Icon-only Branching Fork Symbol
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(n.x, n.y + 8);
    ctx.lineTo(n.x, n.y);
    ctx.lineTo(n.x - 8, n.y - 7);
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(n.x + 8, n.y - 7);
    ctx.stroke();
  }
}

/** Render Stickman Back/Aura Gear on Canvas behind body */
function drawCanvasAura(ctx: CanvasRenderingContext2D, aura: AuraId | undefined, timeSec: number) {
  if (!aura || aura === 'none') return;
  if (aura === 'flame_aura') {
    const pulse = 1 + Math.sin(timeSec * 9) * 0.08;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.bezierCurveTo(-18, -50, -26, -26, -18, -6);
    ctx.quadraticCurveTo(0, 4, 18, -6);
    ctx.bezierCurveTo(26, -26, 18, -50, 0, -64);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (aura === 'angel_wings') {
    const flap = Math.sin(timeSec * 5.5) * 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    // Left wing
    ctx.beginPath();
    ctx.moveTo(-4, -27);
    ctx.quadraticCurveTo(-24, -44 + flap, -26, -28 + flap);
    ctx.quadraticCurveTo(-22, -16 + flap, -4, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right wing
    ctx.beginPath();
    ctx.moveTo(4, -27);
    ctx.quadraticCurveTo(24, -44 + flap, 26, -28 + flap);
    ctx.quadraticCurveTo(22, -16 + flap, 4, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (aura === 'hero_cape') {
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -32);
    ctx.lineTo(-17, -4);
    ctx.quadraticCurveTo(0, 2, 17, -4);
    ctx.lineTo(6, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (aura === 'dual_jet_wings') {
    const flap = Math.sin(timeSec * 8) * 2.5;
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-4, -30);
    ctx.lineTo(-27, -42 + flap);
    ctx.lineTo(-22, -20 + flap);
    ctx.lineTo(-4, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -30);
    ctx.lineTo(27, -42 + flap);
    ctx.lineTo(22, -20 + flap);
    ctx.lineTo(4, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-22, -20 + flap);
    ctx.lineTo(-18, -10 + flap);
    ctx.lineTo(-14, -20 + flap);
    ctx.moveTo(22, -20 + flap);
    ctx.lineTo(18, -10 + flap);
    ctx.lineTo(14, -20 + flap);
    ctx.fill();
  } else if (aura === 'jet_pack') {
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-13, -33, 8, 16, 3);
    ctx.roundRect(5, -33, 8, 16, 3);
    ctx.fill();
    ctx.stroke();
    const flameLen = 7 + Math.abs(Math.sin(timeSec * 16)) * 5;
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-12, -17);
    ctx.lineTo(-9, -17 + flameLen);
    ctx.lineTo(-6, -17);
    ctx.moveTo(6, -17);
    ctx.lineTo(9, -17 + flameLen);
    ctx.lineTo(12, -17);
    ctx.fill();
  }
}

/** Render Stickman Headgear on Canvas above head (centered around 0, -46) */
function drawCanvasHeadgear(ctx: CanvasRenderingContext2D, headgear: HeadgearId | undefined) {
  if (!headgear || headgear === 'none') return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  if (headgear === 'crown') {
    ctx.translate(0, -56);
    ctx.fillStyle = '#FFCC00';
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(-11, -9);
    ctx.lineTo(-4, -3);
    ctx.lineTo(0, -11);
    ctx.lineTo(4, -3);
    ctx.lineTo(11, -9);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.arc(0, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'pirate_hat') {
    ctx.translate(0, -54);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.quadraticCurveTo(-11, -10, 0, -11);
    ctx.quadraticCurveTo(11, -10, 16, 2);
    ctx.quadraticCurveTo(0, 6, -16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(0, -4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'viking_helmet') {
    ctx.translate(0, -52);
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(0, 0, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.quadraticCurveTo(-19, -6, -15, -14);
    ctx.quadraticCurveTo(-11, -9, -8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -2);
    ctx.quadraticCurveTo(19, -6, 15, -14);
    ctx.quadraticCurveTo(11, -9, 8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'halo') {
    ctx.translate(0, -63);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (headgear === 'ninja_band') {
    ctx.translate(0, -50);
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-12, -3, 24, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -1);
    ctx.lineTo(19, -5);
    ctx.lineTo(17, 0);
    ctx.lineTo(20, 4);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'wizard_hat') {
    ctx.translate(0, -54);
    ctx.fillStyle = '#4F46E5';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6366F1';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-1, -7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Render held/shoulder Stickman Weapons on Canvas */
function drawCanvasWeapon(ctx: CanvasRenderingContext2D, weapon: WeaponId | undefined, timeSec: number) {
  if (!weapon || weapon === 'none') return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  if (weapon === 'rocket_launcher') {
    ctx.translate(2, -33);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#4D7C0F';
    ctx.beginPath();
    ctx.roundRect(-14, -4.5, 34, 9, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-17, -5.5, 5, 11, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(6, -4.5, 5, 9);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(20, -4.5);
    ctx.lineTo(27, 0);
    ctx.lineTo(20, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'grenade_launcher') {
    ctx.translate(8, -26);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-8, -3.5, 24, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(3, 1.5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(3, 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === 'plasma_cannon') {
    ctx.translate(7, -27);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#312E81';
    ctx.beginPath();
    ctx.roundRect(-10, -5, 28, 10, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(0, -3, 12, 6, 2);
    ctx.fill();
    const glow = 3.2 + Math.sin(timeSec * 10) * 0.8;
    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.arc(20, 0, glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'blaster_gun') {
    ctx.translate(14, -27);
    ctx.rotate(-0.1);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.roundRect(-3, -3.5, 16, 6.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-2, 2.5, 4.5, 6);
    ctx.strokeRect(-2, 2.5, 4.5, 6);
    ctx.fillStyle = '#60A5FA';
    ctx.fillRect(7, -2, 7, 3);
  } else if (weapon === 'laser_pistol') {
    ctx.translate(15, -27);
    ctx.rotate(-0.16);
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(-3, -3, 15, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(-2, 2, 4, 5.5);
    ctx.strokeRect(-2, 2, 4, 5.5);
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(12.5, -0.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === 'boomerang') {
    ctx.translate(18, -32);
    ctx.rotate(0.2 + Math.sin(timeSec * 4) * 0.12);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.quadraticCurveTo(11, -4, 4, 11);
    ctx.quadraticCurveTo(1, 0, -4, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** Expressive thick-outlined Stickman pawn with base ring, squash-and-stretch hop, weapons & roll-off badge */
function drawCanvasStickmanPawn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  isBot: boolean,
  isActive: boolean,
  hopProgress: number,
  timeSec: number,
  headgear?: HeadgearId,
  aura?: AuraId,
  weapon?: WeaponId,
  rollOffBadge?: number,
) {
  const isHopping = hopProgress > 0 && hopProgress < 1;
  const hopHeight = isHopping ? Math.sin(hopProgress * Math.PI) * 58 : 0;
  const idleBob = !isHopping && isActive ? Math.abs(Math.sin(timeSec * 5.2)) * 4 : 0;
  const drawY = y - hopHeight - idleBob;

  let stretchX = isActive ? 1.2 : 1.06;
  let stretchY = isActive ? 1.2 : 1.06;
  if (isHopping) {
    const airRatio = Math.sin(hopProgress * Math.PI);
    stretchY *= 0.85 + airRatio * 0.28;
    stretchX *= 1.15 - airRatio * 0.2;
  }

  const shadowScale = Math.max(0.5, 1 - hopHeight / 95);
  drawSoftShadow(ctx, x, y + 6, 19 * shadowScale, 8 * shadowScale, 0.38);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 17 * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 12 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isActive) {
    const pulse = 24 + Math.sin(timeSec * 7) * 3.5;
    ctx.strokeStyle = '#FFCC00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, pulse, pulse * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(x, drawY);
  ctx.scale(stretchX, stretchY);

  // Back / Aura Gear drawn behind Stickman body
  drawCanvasAura(ctx, aura, timeSec);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const legSpread = isHopping ? 11.5 : 8.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(-2, -16);
  ctx.lineTo(-legSpread, 1);
  ctx.moveTo(2, -16);
  ctx.lineTo(legSpread, 1);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 4.4;
  ctx.stroke();

  const armWave = isHopping ? -9 : isActive ? Math.sin(timeSec * 8) * 4.5 : 0;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(-14, -27 + armWave);
  ctx.lineTo(0, -33);
  ctx.lineTo(14, -27 - armWave);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 4.4;
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 9.5;
  ctx.beginPath();
  ctx.moveTo(0, -35);
  ctx.lineTo(0, -15);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Head
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -46, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(-4, -50, 3, 0, Math.PI * 2);
  ctx.fill();

  if (isBot) {
    if (!headgear || headgear === 'none') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(0, -64);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-8, -49, 16, 6.5, 3);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-3, -46, 1.6, 0, Math.PI * 2);
    ctx.arc(3, -46, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4, -46, 3.2, 0, Math.PI * 2);
    ctx.arc(4, -46, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-3.5, -46, 1.7, 0, Math.PI * 2);
    ctx.arc(4.5, -46, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Headgear drawn on top of head
  drawCanvasHeadgear(ctx, headgear);

  // Held Weapon drawn over shoulder / hand
  drawCanvasWeapon(ctx, weapon, timeSec);

  // Label badge shifted slightly higher when wearing tall headgear
  const badgeY = headgear && headgear !== 'none' ? -84 : -74;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-16, badgeY, 32, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 10px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, badgeY + 7.5);

  // Turn-Order Roll-Off Number Bubble floating above label
  if (typeof rollOffBadge === 'number' && rollOffBadge > 0) {
    const rbY = badgeY - 22;
    ctx.fillStyle = '#FFCC00';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-15, rbY, 30, 19, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 12px "Fredoka", sans-serif';
    ctx.fillText(`${rollOffBadge}`, 0, rbY + 9.5);
  }

  ctx.restore();
}

function getBoardPlayer(state: AdventureMatchState, pIdx: number): BoardPlayerState {
  return state.players.find((p) => p.playerIndex === pIdx) ?? state.players[0];
}

function getPawnRestingWorldPos(
  state: AdventureMatchState,
  playerIndex: number,
): { x: number; y: number } {
  const pl = getBoardPlayer(state, playerIndex);
  const node = getBoardNode(state.mapId, pl.currentNodeId);
  const sibs = state.players.filter((p) => p.currentNodeId === pl.currentNodeId);
  const slotIdx = sibs.findIndex((s) => s.playerIndex === pl.playerIndex);
  const angleOffset = sibs.length > 1 ? (slotIdx / sibs.length) * Math.PI * 2 : 0;
  const spread = sibs.length > 1 ? 18 : 0;
  return {
    x: node.x + Math.cos(angleOffset) * spread,
    y: node.y + Math.sin(angleOffset) * spread * 0.55 - 4,
  };
}

interface DamageOutcome {
  nextState: AdventureMatchState;
  blocked: boolean;
  knockedOut: boolean;
  actualDmg: number;
  droppedCoins: number;
  backNodeId?: string;
}

function applyPlayerDamage(
  state: AdventureMatchState,
  targetIdx: number,
  rawDamage: number,
  coinLoss = 0,
): DamageOutcome {
  const target = getBoardPlayer(state, targetIdx);
  if (!target) {
    return { nextState: state, blocked: false, knockedOut: false, actualDmg: 0, droppedCoins: 0 };
  }

  if (target.shield) {
    const players = state.players.map((p) =>
      p.playerIndex === targetIdx ? { ...p, shield: false } : p,
    );
    return {
      nextState: { ...state, players, updatedAt: Date.now() },
      blocked: true,
      knockedOut: false,
      actualDmg: 0,
      droppedCoins: 0,
    };
  }

  const maxHp = typeof target.maxHp === 'number' ? target.maxHp : ADVENTURE_MAX_HP;
  const curHp = typeof target.hp === 'number' ? target.hp : maxHp;
  const afterHp = curHp - rawDamage;
  const actualDmg = Math.min(curHp, rawDamage);

  if (afterHp <= 0) {
    const backNodeId = findReverseNodeId(state.mapId, target.currentNodeId, 4);
    const totalCoinLoss = coinLoss + 5;
    const droppedCoins = Math.min(target.coins, totalCoinLoss);
    const players = state.players.map((p) =>
      p.playerIndex === targetIdx
        ? {
            ...p,
            hp: 60,
            coins: Math.max(0, p.coins - totalCoinLoss),
            currentNodeId: backNodeId,
          }
        : p,
    );
    return {
      nextState: { ...state, players, updatedAt: Date.now() },
      blocked: false,
      knockedOut: true,
      actualDmg,
      droppedCoins,
      backNodeId,
    };
  }

  const droppedCoins = Math.min(target.coins, coinLoss);
  const players = state.players.map((p) =>
    p.playerIndex === targetIdx
      ? {
          ...p,
          hp: afterHp,
          coins: Math.max(0, p.coins - coinLoss),
        }
      : p,
  );
  return {
    nextState: { ...state, players, updatedAt: Date.now() },
    blocked: false,
    knockedOut: false,
    actualDmg,
    droppedCoins,
  };
}

function consumePlayerItem(
  state: AdventureMatchState,
  playerIndex: number,
  itemIndex: number,
): AdventureMatchState {
  const players = state.players.map((p) => {
    if (p.playerIndex !== playerIndex) return p;
    const items = Array.isArray(p.items) ? [...p.items] : [];
    items.splice(itemIndex, 1);
    return { ...p, items };
  });
  return { ...state, players, updatedAt: Date.now() };
}

interface ExplosionFx {
  x: number;
  y: number;
  startAt: number;
  durationMs: number;
  radius: number;
  color: string;
}

interface LightningFx {
  x: number;
  y: number;
  startAt: number;
  durationMs: number;
}

interface GrenadeFlightFx {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startAt: number;
  durationMs: number;
}

function drawCanvasTrap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
) {
  ctx.save();
  ctx.translate(x, y + 2);
  const pulse = 1 + Math.sin(timeSec * 6) * 0.1;

  ctx.strokeStyle = 'rgba(255, 59, 48, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 2, 24 * pulse, 13 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FFCC00';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -3, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🍌', 0, -2);
  ctx.restore();
}

function drawCanvasPawnExtras(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  shield: boolean,
  isRocketRiding: boolean,
  timeSec: number,
) {
  // Energy Shield bubble aura around pawn
  if (shield) {
    ctx.save();
    const pulse = 1 + Math.sin(timeSec * 5) * 0.05;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 22, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - 7, y - 30, 12, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
  }

  // Roaring Rocket Ship sprite underneath riding pawn
  if (isRocketRiding) {
    ctx.save();
    const bob = Math.sin(timeSec * 22) * 3;
    ctx.translate(x, y - 6 + bob);

    // Exhaust flame burst
    const flameLen = 20 + Math.sin(timeSec * 40) * 8;
    ctx.fillStyle = '#FF9500';
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(-18 - flameLen, 9);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFCC00';
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(-18 - flameLen * 0.65, 9);
    ctx.lineTo(-18, 12);
    ctx.closePath();
    ctx.fill();

    // Rocket hull
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, -4, 38, 22, 10);
    ctx.fill();
    ctx.stroke();

    // Red nose cone
    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(31, 7);
    ctx.lineTo(16, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red fins
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-6, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Compact HP bar beneath pawn
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const barW = 42;
  const barH = 7;
  const bx = x - barW / 2;
  const by = y + 10;

  ctx.save();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.roundRect(bx - 1.5, by - 1.5, barW + 3, barH + 3, 5);
  ctx.fill();

  ctx.fillStyle = '#27272A';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 3.5);
  ctx.fill();

  if (ratio > 0) {
    ctx.fillStyle = ratio > 0.55 ? '#34C759' : ratio > 0.28 ? '#FFCC00' : '#FF3B30';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(4, barW * ratio), barH, 3.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawCanvasGrenadeAimOverlay(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  aimX: number,
  aimY: number,
  lockedCount: number,
  timeSec: number,
) {
  ctx.save();

  // Max launch range dashed circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(originX, originY, GRENADE_MAX_RANGE, 0, Math.PI * 2);
  ctx.stroke();

  // Parabolic arc from shooter to reticle
  const midX = (originX + aimX) / 2;
  const dist = Math.hypot(aimX - originX, aimY - originY);
  const midY = (originY + aimY) / 2 - Math.max(70, dist * 0.42);
  ctx.strokeStyle = lockedCount > 0 ? '#FFCC00' : '#FF3B30';
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -timeSec * 48;
  ctx.beginPath();
  ctx.moveTo(originX, originY - 26);
  ctx.quadraticCurveTo(midX, midY, aimX, aimY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Blast radius circle
  const pulse = 1 + Math.sin(timeSec * 8) * 0.04;
  const hasLock = lockedCount > 0;
  ctx.fillStyle = hasLock ? 'rgba(52, 199, 89, 0.24)' : 'rgba(255, 59, 48, 0.18)';
  ctx.strokeStyle = hasLock ? '#34C759' : '#FF3B30';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(aimX, aimY, GRENADE_BLAST_RADIUS * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp Crosshair reticle center
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 16, 0, Math.PI * 2);
  ctx.moveTo(aimX - 26, aimY);
  ctx.lineTo(aimX - 9, aimY);
  ctx.moveTo(aimX + 9, aimY);
  ctx.lineTo(aimX + 26, aimY);
  ctx.moveTo(aimX, aimY - 26);
  ctx.lineTo(aimX, aimY - 9);
  ctx.moveTo(aimX, aimY + 9);
  ctx.lineTo(aimX, aimY + 26);
  ctx.stroke();

  ctx.strokeStyle = hasLock ? '#FFCC00' : '#FFFDF7';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (hasLock) {
    ctx.font = '900 16px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.strokeText(`LOCKED (${lockedCount})!`, aimX, aimY - GRENADE_BLAST_RADIUS - 14);
    ctx.fillStyle = '#FFCC00';
    ctx.fillText(`LOCKED (${lockedCount})!`, aimX, aimY - GRENADE_BLAST_RADIUS - 14);
  }

  ctx.restore();
}

interface GrenadeAimJoystickProps {
  flipped?: boolean;
  onChange: (normX: number, normY: number) => void;
}

const GrenadeAimJoystick: React.FC<GrenadeAimJoystickProps> = ({ flipped = false, onChange }) => {
  const padRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const activePtrRef = useRef<number | null>(null);
  const maxRadius = 42;

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      // Update knob visual transform respecting CSS rotate-180 wrapper
      const kx = flipped ? -dx : dx;
      const ky = flipped ? -dy : dy;
      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${kx}px, ${ky}px)`;
      }
      // Always map world reticle direction cleanly to screen drag vector
      onChange(dx / maxRadius, dy / maxRadius);
    },
    [flipped, onChange],
  );

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        activePtrRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePtrRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePtrRef.current === e.pointerId) {
          activePtrRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }
      }}
      onPointerCancel={() => {
        activePtrRef.current = null;
      }}
      className="relative w-28 h-28 short-landscape:w-24 short-landscape:h-24 rounded-full bg-[#111111]/75 border-[4px] border-[#FFFDF7] shadow-[0_6px_0_#111111] touch-none flex items-center justify-center cursor-crosshair select-none"
      aria-label="Grenade Aim Joystick"
    >
      <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/35 pointer-events-none" />
      <div
        ref={knobRef}
        className="absolute w-12 h-12 short-landscape:w-10 short-landscape:h-10 rounded-full bg-[#FF3B30] border-[3.5px] border-[#FFFDF7] shadow-[0_4px_0_#111111] flex items-center justify-center pointer-events-none"
      >
        <Crosshair className="w-6 h-6 short-landscape:w-5 short-landscape:h-5 text-white stroke-[2.5]" />
      </div>
    </div>
  );
};

export const AdventureBoardStage: React.FC<AdventureBoardStageProps> = ({
  match,
  muted,
  tabletopFlip = true,
  audio,
  onUpdateMatch,
  onTriggerMiniGame,
  onFinishVictory,
  onToggleMute,
  onExitAndSave,
}) => {
  const board = ADVENTURE_BOARDS[match.mapId];
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const matchRef = useRef(match);
  matchRef.current = match;

  const activePlayerIndex = getActivePlayerIndex(match);
  const activePlayer = getBoardPlayer(match, activePlayerIndex);
  const activeNode = getBoardNode(match.mapId, activePlayer.currentNodeId);
  const defaultZoom = getGameplayZoom();

  const camRef = useRef({
    x: activeNode.x,
    y: activeNode.y,
    targetX: activeNode.x,
    targetY: activeNode.y,
    zoom: defaultZoom,
    targetZoom: defaultZoom,
    autoFollow: true,
  });

  const [autoFollowUi, setAutoFollowUi] = useState(true);
  const [viewMode, setViewMode] = useState<'player' | 'finish' | 'overview'>('player');
  const [showPauseMenu, setShowPauseMenu] = useState(false);

  const [isWheelSpinning, setIsWheelSpinning] = useState(false);
  const [stepsLeft, setStepsLeft] = useState<number>(0);
  const [junctionOptions, setJunctionOptions] = useState<BoardNode[] | null>(null);
  const [trophyPrompt, setTrophyPrompt] = useState<{
    playerIndex: number;
    nodeId: string;
    isPassing: boolean;
    remainingAfter: number;
  } | null>(null);
  const [shopPrompt, setShopPrompt] = useState<{
    playerIndex: number;
    nodeId: string;
    cost: number;
    boostSteps: number;
    remainingAfter: number;
  } | null>(null);
  const [eventBanner, setEventBanner] = useState<{
    title: string;
    detail: string;
    color: string;
  } | null>(null);
  const [showPayoutBanner, setShowPayoutBanner] = useState<boolean>(
    Boolean(match.lastMiniGamePayouts && match.lastMiniGamePayouts.length > 0),
  );
  const warpFlashRef = useRef<{ x: number; y: number; startAt: number } | null>(null);
  const explosionsRef = useRef<ExplosionFx[]>([]);
  const lightningRef = useRef<LightningFx | null>(null);
  const grenadeFlightRef = useRef<GrenadeFlightFx | null>(null);
  const isRocketRidingRef = useRef<boolean>(false);
  const rocketHitSetRef = useRef<Set<number>>(new Set());
  const botItemTurnKeyRef = useRef<string>('');

  const [isRocketRiding, setIsRocketRiding] = useState(false);
  const [isBotUsingItem, setIsBotUsingItem] = useState(false);
  const [aimingGrenade, setAimingGrenade] = useState<{
    playerIndex: number;
    itemIndex: number;
    lockedCount: number;
  } | null>(null);
  const aimRef = useRef<{
    active: boolean;
    playerIndex: number;
    aimX: number;
    aimY: number;
    originX: number;
    originY: number;
    lockedCount: number;
  }>({ active: false, playerIndex: 0, aimX: 0, aimY: 0, originX: 0, originY: 0, lockedCount: 0 });
  const [targetingItem, setTargetingItem] = useState<{
    itemId: 'teleporter' | 'lightning_zap' | 'swap_wand';
    itemIndex: number;
  } | null>(null);

  const hopAnimRef = useRef<PawnHopAnim | null>(null);
  const dustPuffsRef = useRef<DustPuff[]>([]);
  const floatingTextsRef = useRef<FloatingDeltaText[]>([]);
  const arrowBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  useEffect(() => {
    if (match.lastMiniGamePayouts && match.lastMiniGamePayouts.length > 0) {
      setShowPayoutBanner(true);
    }
  }, [match.lastMiniGamePayouts, match.roundNumber]);

  // Auto-dismiss round reward banner so players never have to tap an OK button
  useEffect(() => {
    if (!showPayoutBanner) return;
    const id = window.setTimeout(() => {
      setShowPayoutBanner(false);
    }, 2600);
    return () => window.clearTimeout(id);
  }, [showPayoutBanner, match.roundNumber]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const spawnDustPuff = useCallback((x: number, y: number, color = '#FFFDF7') => {
    const now = performance.now();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 18 + Math.random() * 24;
      dustPuffsRef.current.push({
        x: x + Math.cos(ang) * 8,
        y: y + 4 + Math.sin(ang) * 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.45 - 8,
        radius: 6 + Math.random() * 5,
        startAt: now,
        durationMs: 420,
        color,
      });
    }
  }, []);

  const spawnFloatingDelta = useCallback((x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      x,
      y: y - 78,
      text,
      color,
      startAt: performance.now(),
      durationMs: 1050,
    });
  }, []);

  const recenterCamera = useCallback((nodeX?: number, nodeY?: number) => {
    const cur = matchRef.current;
    const apIdx = getActivePlayerIndex(cur);
    const ap = getBoardPlayer(cur, apIdx);
    const nd = getBoardNode(cur.mapId, ap.currentNodeId);
    camRef.current.autoFollow = true;
    camRef.current.targetX = nodeX ?? nd.x;
    camRef.current.targetY = nodeY ?? nd.y;
    camRef.current.targetZoom = getGameplayZoom();
    setViewMode('player');
    setAutoFollowUi(true);
  }, []);

  const toggleFinishCamera = useCallback(() => {
    audio.unlock();
    audio.playUiClick();
    if (viewMode === 'finish') {
      recenterCamera();
      return;
    }
    const cur = matchRef.current;
    const curBoard = ADVENTURE_BOARDS[cur.mapId];
    const targetNodeId =
      cur.winMode === 'race_to_end' ? curBoard.finishNodeId : cur.trophyNodeId;
    const goalNode = getBoardNode(cur.mapId, targetNodeId);
    camRef.current.autoFollow = false;
    camRef.current.targetX = goalNode.x;
    camRef.current.targetY = goalNode.y;
    camRef.current.targetZoom = 1.05;
    setAutoFollowUi(false);
    setViewMode('finish');
  }, [audio, recenterCamera, viewMode]);

  const toggleOverviewCamera = useCallback(() => {
    audio.unlock();
    audio.playUiClick();
    if (viewMode === 'overview') {
      recenterCamera();
      return;
    }
    const cur = matchRef.current;
    const curBoard = ADVENTURE_BOARDS[cur.mapId];
    const stageW = containerRef.current?.clientWidth ?? 1200;
    const stageH = containerRef.current?.clientHeight ?? 760;
    const fitZoom = Math.max(
      0.12,
      Math.min(0.88, Math.min((stageW - 60) / curBoard.worldWidth, (stageH - 80) / curBoard.worldHeight)),
    );
    camRef.current.autoFollow = false;
    camRef.current.targetX = curBoard.worldWidth / 2;
    camRef.current.targetY = curBoard.worldHeight / 2;
    camRef.current.targetZoom = +fitZoom.toFixed(2);
    setAutoFollowUi(false);
    setViewMode('overview');
  }, [audio, recenterCamera, viewMode]);

  useEffect(() => {
    if (camRef.current.autoFollow) {
      const apIdx = getActivePlayerIndex(match);
      const ap = getBoardPlayer(match, apIdx);
      const nd = getBoardNode(match.mapId, ap.currentNodeId);
      camRef.current.targetX = nd.x;
      camRef.current.targetY = nd.y;
    }
  }, [match.turnOrderIndex, match.turnOrder, match.mapId, match.players]);

  const advanceToNextTurn = useCallback(
    (latestState: AdventureMatchState) => {
      if (latestState.phase === 'VICTORY') return;
      const nextTurn = latestState.turnOrderIndex + 1;
      if (nextTurn >= latestState.playerCount) {
        const readyForMiniGame: AdventureMatchState = {
          ...latestState,
          turnOrderIndex: 0,
          phase: 'ROUND_MINIGAME',
          lastMiniGamePayouts: undefined,
          updatedAt: Date.now(),
        };
        onUpdateMatch(readyForMiniGame);
        onTriggerMiniGame(readyForMiniGame);
      } else {
        const nextState: AdventureMatchState = {
          ...latestState,
          turnOrderIndex: nextTurn,
          phase: 'TURN_START',
          lastMiniGamePayouts: undefined,
          updatedAt: Date.now(),
        };
        onUpdateMatch(nextState);
        const npIdx = getActivePlayerIndex(nextState);
        const np = getBoardPlayer(nextState, npIdx);
        const nn = getBoardNode(nextState.mapId, np.currentNodeId);
        camRef.current.autoFollow = true;
        camRef.current.targetX = nn.x;
        camRef.current.targetY = nn.y;
        camRef.current.targetZoom = getGameplayZoom();
        setViewMode('player');
        setAutoFollowUi(true);
      }
    },
    [onUpdateMatch, onTriggerMiniGame],
  );

  const resolveLandingTile = useCallback(
    (stateAfterMove: AdventureMatchState) => {
      const pIdx = getActivePlayerIndex(stateAfterMove);
      const player = getBoardPlayer(stateAfterMove, pIdx);
      const node = getBoardNode(stateAfterMove.mapId, player.currentNodeId);
      const curBoard = ADVENTURE_BOARDS[stateAfterMove.mapId];

      // Crisp beat on tile events so floating numbers + banners stay snappy
      const finishTileBeat = (updatedState: AdventureMatchState, delayMs = 820) => {
        onUpdateMatch(updatedState);
        scheduleTimer(() => {
          setEventBanner(null);
          advanceToNextTurn(updatedState);
        }, delayMs);
      };

      if (node.kind === 'coin_bonus') {
        const gain = node.coinDelta ?? 3;
        audio.playCoin();
        spawnFloatingDelta(node.x, node.y, `+${gain} COINS!`, '#34C759');
        const players = stateAfterMove.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, coins: p.coins + gain } : p,
        );
        setEventBanner({
          title: `P${pIdx + 1} Found Coins!`,
          detail: `+${gain} Coins collected`,
          color: '#34C759',
        });
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 820);
        return;
      }

      if (node.kind === 'hazard') {
        audio.playHit();
        if (node.knockbackSteps && node.knockbackSteps > 0) {
          const backId = findReverseNodeId(
            stateAfterMove.mapId,
            node.id,
            node.knockbackSteps,
          );
          const backNode = getBoardNode(stateAfterMove.mapId, backId);
          spawnFloatingDelta(node.x, node.y, `-${node.knockbackSteps} BACK!`, '#FF3B30');
          hopAnimRef.current = {
            playerIndex: pIdx,
            fromX: node.x,
            fromY: node.y,
            toX: backNode.x,
            toY: backNode.y,
            startAt: performance.now(),
            durationMs: 300,
          };
          scheduleTimer(() => {
            audio.playWoodTap();
            spawnDustPuff(backNode.x, backNode.y, '#FCA5A5');
          }, 290);
          camRef.current.targetX = backNode.x;
          camRef.current.targetY = backNode.y;
          const players = stateAfterMove.players.map((p) =>
            p.playerIndex === pIdx ? { ...p, currentNodeId: backId } : p,
          );
          setEventBanner({
            title: `P${pIdx + 1} Hit a Trap!`,
            detail: `Knocked back ${node.knockbackSteps} spaces!`,
            color: '#FF3B30',
          });
          finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 860);
          return;
        }

        const loss = Math.abs(node.coinDelta ?? 3);
        spawnFloatingDelta(node.x, node.y, `-${loss} COINS`, '#FF3B30');
        const players = stateAfterMove.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, coins: Math.max(0, p.coins - loss) } : p,
        );
        setEventBanner({
          title: `P${pIdx + 1} Hazard Trap!`,
          detail: `Dropped -${loss} Coins`,
          color: '#FF3B30',
        });
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 820);
        return;
      }

      if (node.kind === 'warp' && node.warpToNodeId) {
        const dest = getBoardNode(stateAfterMove.mapId, node.warpToNodeId);
        audio.playPowerup();
        spawnFloatingDelta(node.x, node.y, 'WARP!', '#38BDF8');
        warpFlashRef.current = { x: dest.x, y: dest.y, startAt: performance.now() };
        hopAnimRef.current = {
          playerIndex: pIdx,
          fromX: node.x,
          fromY: node.y,
          toX: dest.x,
          toY: dest.y,
          startAt: performance.now(),
          durationMs: 320,
        };
        scheduleTimer(() => {
          audio.playWoodTap();
          spawnDustPuff(dest.x, dest.y, '#A5F3FC');
        }, 310);
        camRef.current.autoFollow = true;
        camRef.current.targetX = dest.x;
        camRef.current.targetY = dest.y;
        const players = stateAfterMove.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, currentNodeId: dest.id } : p,
        );
        if (stateAfterMove.winMode === 'race_to_end' && dest.id === curBoard.finishNodeId) {
          scheduleTimer(() => {
            audio.playCupFanfare();
            const winState: AdventureMatchState = {
              ...stateAfterMove,
              players,
              phase: 'VICTORY',
              winnerIndex: pIdx,
              updatedAt: Date.now(),
            };
            onUpdateMatch(winState);
            onFinishVictory(winState);
          }, 560);
          return;
        }
        setEventBanner({
          title: `P${pIdx + 1} Portal Warp!`,
          detail: 'Teleported across the board!',
          color: '#007AFF',
        });
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 860);
        return;
      }

      scheduleTimer(() => {
        advanceToNextTurn({ ...stateAfterMove, phase: 'TILE_EVENT', updatedAt: Date.now() });
      }, 240);
    },
    [audio, onFinishVictory, onUpdateMatch, scheduleTimer, advanceToNextTurn, spawnDustPuff, spawnFloatingDelta],
  );

  const stepMovePawn = useCallback(
    (curState: AdventureMatchState, remaining: number, skipSpecialCheckForCurrent = false) => {
      const pIdx = getActivePlayerIndex(curState);
      const player = getBoardPlayer(curState, pIdx);
      const curNode = getBoardNode(curState.mapId, player.currentNodeId);
      const curBoard = ADVENTURE_BOARDS[curState.mapId];

      // Race-to-the-End Instant Finish Victory when reaching Finish tile!
      if (
        curState.winMode === 'race_to_end' &&
        curNode.id === curBoard.finishNodeId &&
        player.tilesMoved > 0
      ) {
        isRocketRidingRef.current = false;
        setIsRocketRiding(false);
        setStepsLeft(0);
        audio.playCupFanfare();
        spawnFloatingDelta(curNode.x, curNode.y, 'FINISH WINNER!', '#FFCC00');
        const winState: AdventureMatchState = {
          ...curState,
          phase: 'VICTORY',
          winnerIndex: pIdx,
          updatedAt: Date.now(),
        };
        onUpdateMatch(winState);
        onFinishVictory(winState);
        return;
      }

      // Trophy Hunt Pedestal Check
      if (
        curState.winMode === 'trophy_hunt' &&
        !skipSpecialCheckForCurrent &&
        player.currentNodeId === curState.trophyNodeId
      ) {
        if (player.coins >= TROPHY_COST) {
          if (player.isBot) {
            audio.playGoal();
            const newTrophies = player.trophies + 1;
            const players = curState.players.map((p) =>
              p.playerIndex === pIdx
                ? { ...p, coins: p.coins - TROPHY_COST, trophies: newTrophies }
                : p,
            );
            const occupied = players.map((p) => p.currentNodeId);
            const nextTrophyId = pickNextTrophyNodeId(
              curState.mapId,
              curState.trophyNodeId,
              occupied,
            );
            const boughtState: AdventureMatchState = {
              ...curState,
              players,
              trophyNodeId: nextTrophyId,
              updatedAt: Date.now(),
            };
            if (newTrophies >= curState.targetTrophies) {
              isRocketRidingRef.current = false;
              setIsRocketRiding(false);
              audio.playCupFanfare();
              const winState: AdventureMatchState = {
                ...boughtState,
                phase: 'VICTORY',
                winnerIndex: pIdx,
              };
              onUpdateMatch(winState);
              onFinishVictory(winState);
              return;
            }
            spawnFloatingDelta(curNode.x, curNode.y, '+1 TROPHY!', '#FFCC00');
            setEventBanner({
              title: `P${pIdx + 1} (BOT) Claimed a Trophy!`,
              detail: `${newTrophies}/${curState.targetTrophies} Trophies · Pedestal Moved!`,
              color: '#FFCC00',
            });
            onUpdateMatch(boughtState);
            scheduleTimer(() => {
              setEventBanner(null);
              stepMovePawn(boughtState, remaining, true);
            }, 1400);
            return;
          }

          setStepsLeft(remaining);
          setTrophyPrompt({
            playerIndex: pIdx,
            nodeId: curState.trophyNodeId,
            isPassing: remaining > 0,
            remainingAfter: remaining,
          });
          onUpdateMatch({ ...curState, phase: 'TILE_EVENT', updatedAt: Date.now() });
          return;
        }
      }

      // Boost Shop Tile Check (-10C for +3 Turbo Steps)
      if (!skipSpecialCheckForCurrent && curNode.kind === 'shop') {
        const cost = curNode.shopCost ?? 10;
        const boost = curNode.shopBoostSteps ?? 3;
        if (player.coins >= cost) {
          if (player.isBot) {
            const shouldBotBuy = curState.winMode === 'race_to_end' || player.coins >= 22;
            if (shouldBotBuy) {
              audio.playPowerup();
              const players = curState.players.map((p) =>
                p.playerIndex === pIdx ? { ...p, coins: p.coins - cost } : p,
              );
              const boostedState: AdventureMatchState = {
                ...curState,
                players,
                updatedAt: Date.now(),
              };
              const newRemaining = remaining + boost;
              setStepsLeft(newRemaining);
              spawnFloatingDelta(curNode.x, curNode.y, `+${boost} TURBO!`, '#10B981');
              setEventBanner({
                title: `P${pIdx + 1} (BOT) Turbo Boost!`,
                detail: `Spent ${cost} Coins for +${boost} Extra Steps!`,
                color: '#34C759',
              });
              onUpdateMatch(boostedState);
              scheduleTimer(() => {
                setEventBanner(null);
                stepMovePawn(boostedState, newRemaining, true);
              }, 1150);
              return;
            }
          } else {
            setStepsLeft(remaining);
            setShopPrompt({
              playerIndex: pIdx,
              nodeId: curNode.id,
              cost,
              boostSteps: boost,
              remainingAfter: remaining,
            });
            onUpdateMatch({ ...curState, phase: 'TILE_EVENT', updatedAt: Date.now() });
            return;
          }
        }
      }

      if (remaining <= 0) {
        if (isRocketRidingRef.current) {
          isRocketRidingRef.current = false;
          setIsRocketRiding(false);
        }
        setStepsLeft(0);
        resolveLandingTile(curState);
        return;
      }

      // Single hop timing helper: faster turbo ride during Rocket Ship!
      const performHop = (targetNode: BoardNode, baseState: AdventureMatchState) => {
        const rocketActive = isRocketRidingRef.current;
        const hopMs = rocketActive ? 175 : 290;
        const stepDelayMs = rocketActive ? 225 : 365;
        if (rocketActive) {
          audio.playPowerup();
        } else {
          audio.playJump();
        }
        hopAnimRef.current = {
          playerIndex: pIdx,
          fromX: curNode.x,
          fromY: curNode.y,
          toX: targetNode.x,
          toY: targetNode.y,
          startAt: performance.now(),
          durationMs: hopMs,
        };
        camRef.current.autoFollow = true;
        camRef.current.targetX = targetNode.x;
        camRef.current.targetY = targetNode.y;
        setViewMode('player');
        setAutoFollowUi(true);

        const players = baseState.players.map((p) =>
          p.playerIndex === pIdx
            ? { ...p, currentNodeId: targetNode.id, tilesMoved: p.tilesMoved + 1 }
            : p,
        );
        let movedState: AdventureMatchState = {
          ...baseState,
          players,
          phase: 'MOVING',
          updatedAt: Date.now(),
        };

        // Rocket Ship ramming collision: hit any opponent passed through (-20 HP)
        if (rocketActive) {
          const hitVictims = movedState.players.filter(
            (op) =>
              op.playerIndex !== pIdx &&
              op.currentNodeId === targetNode.id &&
              !rocketHitSetRef.current.has(op.playerIndex),
          );
          if (hitVictims.length > 0) {
            for (const victim of hitVictims) {
              rocketHitSetRef.current.add(victim.playerIndex);
              const out = applyPlayerDamage(movedState, victim.playerIndex, 20, 0);
              movedState = out.nextState;
              audio.playHit();
              explosionsRef.current.push({
                x: targetNode.x,
                y: targetNode.y - 10,
                startAt: performance.now(),
                durationMs: 520,
                radius: 52,
                color: '#FF9500',
              });
              spawnFloatingDelta(
                targetNode.x,
                targetNode.y - 24,
                out.blocked
                  ? `P${victim.playerIndex + 1} BLOCKED!`
                  : out.knockedOut
                    ? `P${victim.playerIndex + 1} KO! -4 TILES`
                    : `RAM! P${victim.playerIndex + 1} -20 HP`,
                out.blocked ? '#38BDF8' : '#FF3B30',
              );
            }
          }
        }

        // Banana Bomb trap trigger when stepping onto a rival's placed trap
        const hitTrap = (movedState.traps ?? []).find(
          (t) => t.nodeId === targetNode.id && t.ownerIndex !== pIdx,
        );
        if (hitTrap) {
          const remainingTraps = (movedState.traps ?? []).filter((t) => t !== hitTrap);
          const out = applyPlayerDamage(
            { ...movedState, traps: remainingTraps },
            pIdx,
            20,
            4,
          );
          movedState = out.nextState;
          scheduleTimer(() => {
            audio.playHit();
            explosionsRef.current.push({
              x: targetNode.x,
              y: targetNode.y,
              startAt: performance.now(),
              durationMs: 520,
              radius: 58,
              color: '#FFCC00',
            });
            spawnFloatingDelta(
              targetNode.x,
              targetNode.y,
              out.blocked
                ? 'TRAP BLOCKED!'
                : out.knockedOut
                  ? `TRAP KO! -${out.droppedCoins}C`
                  : `TRAP! -20 HP -${out.droppedCoins}C`,
              out.blocked ? '#38BDF8' : '#FF3B30',
            );
          }, hopMs - 30);
        }

        onUpdateMatch(movedState);
        setStepsLeft(remaining - 1);

        scheduleTimer(() => {
          audio.playWoodTap();
          spawnDustPuff(targetNode.x, targetNode.y, rocketActive ? '#FDBA74' : '#FFFDF7');
        }, hopMs - 10);

        scheduleTimer(() => {
          // If knocked out by a trap, end turn immediately so pawn lands cleanly on respawn tile
          if (hitTrap && !isRocketRidingRef.current) {
            const afterVictim = getBoardPlayer(movedState, pIdx);
            if (afterVictim.currentNodeId !== targetNode.id) {
              setStepsLeft(0);
              advanceToNextTurn(movedState);
              return;
            }
          }
          stepMovePawn(movedState, remaining - 1, false);
        }, stepDelayMs);
      };

      if (curNode.nextNodeIds.length > 1) {
        const optionNodes = curNode.nextNodeIds.map((nid) => getBoardNode(curState.mapId, nid));
        const goalId =
          curState.winMode === 'race_to_end' ? curBoard.finishNodeId : curState.trophyNodeId;
        if (player.isBot) {
          let bestOpt = optionNodes[0];
          let bestDist = shortestStepsToTarget(curState.mapId, bestOpt.id, goalId);
          for (let i = 1; i < optionNodes.length; i++) {
            const d = shortestStepsToTarget(curState.mapId, optionNodes[i].id, goalId);
            if (d < bestDist) {
              bestDist = d;
              bestOpt = optionNodes[i];
            }
          }
          // Natural 0.9s pause before AI picks path at fork
          scheduleTimer(() => {
            performHop(bestOpt, curState);
          }, 900);
          return;
        }

        setStepsLeft(remaining);
        setJunctionOptions(optionNodes);
        camRef.current.autoFollow = true;
        camRef.current.targetX = curNode.x;
        camRef.current.targetY = curNode.y;
        setViewMode('player');
        onUpdateMatch({ ...curState, phase: 'JUNCTION_CHOICE', updatedAt: Date.now() });
        return;
      }

      const nextNode = getBoardNode(curState.mapId, curNode.nextNodeIds[0]);
      performHop(nextNode, curState);
    },
    [audio, advanceToNextTurn, onUpdateMatch, onFinishVictory, resolveLandingTile, scheduleTimer, spawnDustPuff, spawnFloatingDelta],
  );

  const handleChooseJunction = useCallback(
    (chosenNode: BoardNode) => {
      const curState = matchRef.current;
      if (curState.phase !== 'JUNCTION_CHOICE' || !junctionOptions) return;
      audio.unlock();
      audio.playJump();
      const pIdx = getActivePlayerIndex(curState);
      const ap = getBoardPlayer(curState, pIdx);
      const curNode = getBoardNode(curState.mapId, ap.currentNodeId);
      setJunctionOptions(null);

      hopAnimRef.current = {
        playerIndex: pIdx,
        fromX: curNode.x,
        fromY: curNode.y,
        toX: chosenNode.x,
        toY: chosenNode.y,
        startAt: performance.now(),
        durationMs: 450,
      };
      camRef.current.autoFollow = true;
      camRef.current.targetX = chosenNode.x;
      camRef.current.targetY = chosenNode.y;
      setViewMode('player');

      const players = curState.players.map((p) =>
        p.playerIndex === pIdx
          ? { ...p, currentNodeId: chosenNode.id, tilesMoved: p.tilesMoved + 1 }
          : p,
      );
      const nextState: AdventureMatchState = {
        ...curState,
        players,
        phase: 'MOVING',
        updatedAt: Date.now(),
      };
      const nextSteps = Math.max(0, stepsLeft - 1);
      setStepsLeft(nextSteps);
      onUpdateMatch(nextState);

      scheduleTimer(() => {
        audio.playWoodTap();
        spawnDustPuff(chosenNode.x, chosenNode.y);
      }, 440);

      scheduleTimer(() => {
        stepMovePawn(nextState, nextSteps, false);
      }, 600);
    },
    [audio, junctionOptions, onUpdateMatch, scheduleTimer, spawnDustPuff, stepMovePawn, stepsLeft],
  );

  const handleTrophyDecision = useCallback(
    (buy: boolean) => {
      if (!trophyPrompt) return;
      const curState = matchRef.current;
      const pIdx = trophyPrompt.playerIndex;
      const player = getBoardPlayer(curState, pIdx);
      const rem = trophyPrompt.remainingAfter;
      const node = getBoardNode(curState.mapId, player.currentNodeId);
      setTrophyPrompt(null);

      if (buy && player.coins >= TROPHY_COST) {
        audio.playGoal();
        const newTrophies = player.trophies + 1;
        const players = curState.players.map((p) =>
          p.playerIndex === pIdx
            ? { ...p, coins: p.coins - TROPHY_COST, trophies: newTrophies }
            : p,
        );
        const occupied = players.map((p) => p.currentNodeId);
        const nextTrophyId = pickNextTrophyNodeId(curState.mapId, curState.trophyNodeId, occupied);
        const boughtState: AdventureMatchState = {
          ...curState,
          players,
          trophyNodeId: nextTrophyId,
          updatedAt: Date.now(),
        };

        if (newTrophies >= curState.targetTrophies) {
          audio.playCupFanfare();
          const winState: AdventureMatchState = {
            ...boughtState,
            phase: 'VICTORY',
            winnerIndex: pIdx,
          };
          onUpdateMatch(winState);
          onFinishVictory(winState);
          return;
        }

        spawnFloatingDelta(node.x, node.y, '+1 TROPHY!', '#FFCC00');
        setEventBanner({
          title: `P${pIdx + 1} Won a Trophy!`,
          detail: `${newTrophies}/${curState.targetTrophies} Trophies · Pedestal relocated!`,
          color: '#FFCC00',
        });
        onUpdateMatch(boughtState);
        scheduleTimer(() => {
          setEventBanner(null);
          stepMovePawn(boughtState, rem, true);
        }, 1400);
      } else {
        audio.playUiClick();
        stepMovePawn({ ...curState, phase: 'MOVING' }, rem, true);
      }
    },
    [audio, onFinishVictory, onUpdateMatch, scheduleTimer, spawnFloatingDelta, stepMovePawn, trophyPrompt],
  );

  const handleShopDecision = useCallback(
    (buy: boolean) => {
      if (!shopPrompt) return;
      const curState = matchRef.current;
      const pIdx = shopPrompt.playerIndex;
      const player = getBoardPlayer(curState, pIdx);
      const { cost, boostSteps, remainingAfter } = shopPrompt;
      const node = getBoardNode(curState.mapId, player.currentNodeId);
      setShopPrompt(null);

      if (buy && player.coins >= cost) {
        audio.playPowerup();
        const players = curState.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, coins: p.coins - cost } : p,
        );
        const boostedState: AdventureMatchState = {
          ...curState,
          players,
          phase: 'MOVING',
          updatedAt: Date.now(),
        };
        const nextRem = remainingAfter + boostSteps;
        setStepsLeft(nextRem);
        spawnFloatingDelta(node.x, node.y, `+${boostSteps} TURBO!`, '#10B981');
        onUpdateMatch(boostedState);
        scheduleTimer(() => {
          stepMovePawn(boostedState, nextRem, true);
        }, 550);
      } else {
        audio.playUiClick();
        stepMovePawn({ ...curState, phase: 'MOVING' }, remainingAfter, true);
      }
    },
    [audio, onUpdateMatch, scheduleTimer, shopPrompt, spawnFloatingDelta, stepMovePawn],
  );

  const handleWheelSpinStart = useCallback(() => {
    const curState = matchRef.current;
    if (curState.phase !== 'TURN_START' && curState.phase !== 'TURN_ORDER_ROLL') return;

    setIsWheelSpinning(true);
    setShowPayoutBanner(false);

    const pIdx = getActivePlayerIndex(curState);
    const ap = getBoardPlayer(curState, pIdx);
    const nd = getBoardNode(curState.mapId, ap.currentNodeId);
    camRef.current.autoFollow = true;
    camRef.current.targetX = nd.x;
    camRef.current.targetY = nd.y;
    setViewMode('player');
    setAutoFollowUi(true);

    if (curState.phase === 'TURN_START') {
      onUpdateMatch({
        ...curState,
        phase: 'ROLLING',
        lastMiniGamePayouts: undefined,
        updatedAt: Date.now(),
      });
    }
  }, [onUpdateMatch]);

  const handleWheelSettled = useCallback(
    (finalSpin: number) => {
      const latest = matchRef.current;
      const isRollOff = latest.phase === 'TURN_ORDER_ROLL';
      const pIdx = getActivePlayerIndex(latest);
      const ap = getBoardPlayer(latest, pIdx);
      const nd = getBoardNode(latest.mapId, ap.currentNodeId);

      setIsWheelSpinning(false);

      if (isRollOff) {
        spawnFloatingDelta(nd.x, nd.y, `ROLLED ${finalSpin}!`, '#FFCC00');
        const updatedPlayers = latest.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, turnOrderRoll: finalSpin } : p,
        );
        const nextRollCursor = latest.turnOrderIndex + 1;

        if (nextRollCursor < latest.playerCount) {
          onUpdateMatch({
            ...latest,
            players: updatedPlayers,
            turnOrderIndex: nextRollCursor,
            phase: 'TURN_ORDER_ROLL',
            updatedAt: Date.now(),
          });
        } else {
          // Final player settled: sort Highest -> Lowest
          const ranked = [...updatedPlayers].sort(
            (a, b) => (b.turnOrderRoll ?? 0) - (a.turnOrderRoll ?? 0),
          );
          const sortedOrder = ranked.map((p) => p.playerIndex);
          const summary = ranked
            .map((p, rankIdx) => `${rankIdx + 1}st: P${p.playerIndex + 1} (${p.turnOrderRoll})`)
            .join(' · ');

          const orderedRollState: AdventureMatchState = {
            ...latest,
            players: updatedPlayers,
            turnOrder: sortedOrder,
            updatedAt: Date.now(),
          };
          onUpdateMatch(orderedRollState);

          audio.playGoal();
          setEventBanner({
            title: 'TURN ORDER DECIDED!',
            detail: summary,
            color: '#FFCC00',
          });
          scheduleTimer(() => {
            setEventBanner(null);
            const startRoundState: AdventureMatchState = {
              ...orderedRollState,
              turnOrderIndex: 0,
              phase: 'TURN_START',
              updatedAt: Date.now(),
            };
            onUpdateMatch(startRoundState);
            const firstPlayer = getBoardPlayer(startRoundState, sortedOrder[0]);
            const fn = getBoardNode(startRoundState.mapId, firstPlayer.currentNodeId);
            camRef.current.autoFollow = true;
            camRef.current.targetX = fn.x;
            camRef.current.targetY = fn.y;
            setViewMode('player');
            setAutoFollowUi(true);
          }, 1500);
        }
        return;
      }

      // Standard Turn Move (1-9 steps)
      setStepsLeft(finalSpin);
      const updatedPlayers = latest.players.map((p) =>
        p.playerIndex === pIdx ? { ...p, rollsCount: p.rollsCount + 1 } : p,
      );
      const startMoveState: AdventureMatchState = {
        ...latest,
        players: updatedPlayers,
        phase: 'MOVING',
        updatedAt: Date.now(),
      };
      onUpdateMatch(startMoveState);
      stepMovePawn(startMoveState, finalSpin, true);
    },
    [audio, onUpdateMatch, scheduleTimer, spawnFloatingDelta, stepMovePawn],
  );

  // ===== ADVENTURE MODE 10-ITEM HANDLERS =====
  const launchGrenadeAtWorldPoint = useCallback(
    (
      baseState: AdventureMatchState,
      shooterIdx: number,
      targetX: number,
      targetY: number,
    ) => {
      const origin = getPawnRestingWorldPos(baseState, shooterIdx);
      audio.unlock();
      audio.playJump();

      aimRef.current.active = false;
      setAimingGrenade(null);
      setIsBotUsingItem(true);

      const flightMs = 520;
      grenadeFlightRef.current = {
        fromX: origin.x,
        fromY: origin.y - 26,
        toX: targetX,
        toY: targetY,
        startAt: performance.now(),
        durationMs: flightMs,
      };
      camRef.current.autoFollow = false;
      camRef.current.targetX = targetX;
      camRef.current.targetY = targetY;

      scheduleTimer(() => {
        grenadeFlightRef.current = null;
        audio.playHit();
        explosionsRef.current.push({
          x: targetX,
          y: targetY,
          startAt: performance.now(),
          durationMs: 650,
          radius: GRENADE_BLAST_RADIUS,
          color: '#FF3B30',
        });
        spawnDustPuff(targetX, targetY, '#FFCC00');
        spawnDustPuff(targetX, targetY, '#FCA5A5');

        let latest = matchRef.current;
        const hitList: { playerIndex: number; outcome: DamageOutcome }[] = [];
        for (const p of latest.players) {
          if (p.playerIndex === shooterIdx) continue;
          const pos = getPawnRestingWorldPos(latest, p.playerIndex);
          if (Math.hypot(pos.x - targetX, pos.y - targetY) <= GRENADE_BLAST_RADIUS) {
            const outcome = applyPlayerDamage(latest, p.playerIndex, 30, 0);
            latest = outcome.nextState;
            hitList.push({ playerIndex: p.playerIndex, outcome });
          }
        }

        if (hitList.length > 0) {
          const hitNames = hitList
            .map((h) =>
              h.outcome.blocked
                ? `P${h.playerIndex + 1} Shielded`
                : h.outcome.knockedOut
                  ? `P${h.playerIndex + 1} KO!`
                  : `P${h.playerIndex + 1} -30 HP`,
            )
            .join(' · ');
          for (const h of hitList) {
            const pPos = getPawnRestingWorldPos(latest, h.playerIndex);
            spawnFloatingDelta(
              pPos.x,
              pPos.y,
              h.outcome.blocked ? 'BLOCKED!' : h.outcome.knockedOut ? 'KO! -4 TILES' : '-30 HP!',
              h.outcome.blocked ? '#38BDF8' : '#FF3B30',
            );
          }
          setEventBanner({
            title: `💣 P${shooterIdx + 1} Direct Hit!`,
            detail: hitNames,
            color: '#FF3B30',
          });
        } else {
          spawnFloatingDelta(targetX, targetY, 'MISS!', '#FFFDF7');
          setEventBanner({
            title: `💣 P${shooterIdx + 1} Grenade Missed!`,
            detail: 'No rivals in the blast zone.',
            color: '#FF9500',
          });
        }

        onUpdateMatch(latest);
        scheduleTimer(() => {
          setEventBanner(null);
          setIsBotUsingItem(false);
          recenterCamera();
        }, 1450);
      }, flightMs);
    },
    [audio, onUpdateMatch, recenterCamera, scheduleTimer, spawnDustPuff, spawnFloatingDelta],
  );

  const handleUpdateGrenadeAim = useCallback((normX: number, normY: number) => {
    const ar = aimRef.current;
    if (!ar.active) return;
    const dist = Math.hypot(normX, normY);
    const clamped = dist > 1 ? 1 / dist : 1;
    ar.aimX = ar.originX + normX * clamped * GRENADE_MAX_RANGE;
    ar.aimY = ar.originY + normY * clamped * GRENADE_MAX_RANGE;

    const cur = matchRef.current;
    let locked = 0;
    for (const p of cur.players) {
      if (p.playerIndex === ar.playerIndex) continue;
      const pos = getPawnRestingWorldPos(cur, p.playerIndex);
      if (Math.hypot(pos.x - ar.aimX, pos.y - ar.aimY) <= GRENADE_BLAST_RADIUS) {
        locked++;
      }
    }
    if (locked !== ar.lockedCount) {
      ar.lockedCount = locked;
      setAimingGrenade((prev) => (prev ? { ...prev, lockedCount: locked } : null));
    }

    // Gently bias camera between shooter and reticle so targets stay clearly framed
    camRef.current.targetX = ar.originX + (ar.aimX - ar.originX) * 0.55;
    camRef.current.targetY = ar.originY + (ar.aimY - ar.originY) * 0.55;
  }, []);

  const handleFireGrenade = useCallback(() => {
    if (!aimingGrenade || !aimRef.current.active) return;
    const cur = matchRef.current;
    const consumed = consumePlayerItem(cur, aimingGrenade.playerIndex, aimingGrenade.itemIndex);
    onUpdateMatch(consumed);
    launchGrenadeAtWorldPoint(
      consumed,
      aimingGrenade.playerIndex,
      aimRef.current.aimX,
      aimRef.current.aimY,
    );
  }, [aimingGrenade, launchGrenadeAtWorldPoint, onUpdateMatch]);

  const handleCancelGrenadeAim = useCallback(() => {
    aimRef.current.active = false;
    setAimingGrenade(null);
    recenterCamera();
  }, [recenterCamera]);

  const executeInstantOrTargetItem = useCallback(
    (
      baseState: AdventureMatchState,
      pIdx: number,
      itemId: AdventureItemId,
      itemIndex: number,
      targetIdx?: number,
    ) => {
      const def = ADVENTURE_ITEMS[itemId];
      const consumed = consumePlayerItem(baseState, pIdx, itemIndex);
      const actor = getBoardPlayer(consumed, pIdx);
      const actorNode = getBoardNode(consumed.mapId, actor.currentNodeId);
      const curBoard = ADVENTURE_BOARDS[consumed.mapId];

      setShowPayoutBanner(false);
      setTargetingItem(null);
      setIsBotUsingItem(true);

      const finishItemBeat = (nextState: AdventureMatchState, delayMs = 780) => {
        onUpdateMatch(nextState);
        scheduleTimer(() => {
          setEventBanner(null);
          setIsBotUsingItem(false);
          recenterCamera();
        }, delayMs);
      };

      if (itemId === 'medkit') {
        audio.playPowerup();
        const maxHp = actor.maxHp ?? ADVENTURE_MAX_HP;
        const nextHp = Math.min(maxHp, (actor.hp ?? maxHp) + 35);
        const players = consumed.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, hp: nextHp } : p,
        );
        spawnFloatingDelta(actorNode.x, actorNode.y, '+35 HP!', '#34C759');
        setEventBanner({
          title: `🩹 P${pIdx + 1} Used Medkit!`,
          detail: `Healed to ${nextHp}/${maxHp} HP`,
          color: '#34C759',
        });
        finishItemBeat({ ...consumed, players, updatedAt: Date.now() });
        return;
      }

      if (itemId === 'mega_potion') {
        audio.playGoal();
        const maxHp = actor.maxHp ?? ADVENTURE_MAX_HP;
        const nextHp = Math.min(maxHp, (actor.hp ?? maxHp) + 60);
        const players = consumed.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, hp: nextHp, shield: true } : p,
        );
        spawnFloatingDelta(actorNode.x, actorNode.y, '+60 HP + SHIELD!', '#10B981');
        setEventBanner({
          title: `🧪 P${pIdx + 1} Drank Mega Elixir!`,
          detail: `${nextHp}/${maxHp} HP & Energy Shield ON!`,
          color: '#34C759',
        });
        finishItemBeat({ ...consumed, players, updatedAt: Date.now() });
        return;
      }

      if (itemId === 'shield_bubble') {
        audio.playPowerup();
        const players = consumed.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, shield: true } : p,
        );
        spawnFloatingDelta(actorNode.x, actorNode.y, 'SHIELD ON!', '#38BDF8');
        setEventBanner({
          title: `🛡️ P${pIdx + 1} Shield Bubble!`,
          detail: 'Blocks the next attack or trap hit!',
          color: '#007AFF',
        });
        finishItemBeat({ ...consumed, players, updatedAt: Date.now() });
        return;
      }

      if (itemId === 'coin_magnet') {
        audio.playCoin();
        const rivals = consumed.players.filter((p) => p.playerIndex !== pIdx && p.coins > 0);
        rivals.sort((a, b) => b.coins - a.coins);
        const richest = rivals[0];
        if (!richest) {
          setEventBanner({
            title: `🧲 P${pIdx + 1} Coin Magnet!`,
            detail: 'No rivals had coins to steal!',
            color: '#FFCC00',
          });
          finishItemBeat(consumed);
          return;
        }
        const stolen = Math.min(6, richest.coins);
        const players = consumed.players.map((p) => {
          if (p.playerIndex === richest.playerIndex) return { ...p, coins: p.coins - stolen };
          if (p.playerIndex === pIdx) return { ...p, coins: p.coins + stolen };
          return p;
        });
        spawnFloatingDelta(actorNode.x, actorNode.y, `+${stolen}C STOLEN!`, '#FFCC00');
        setEventBanner({
          title: `🧲 P${pIdx + 1} Magnet Steal!`,
          detail: `Pulled ${stolen} Coins from P${richest.playerIndex + 1}!`,
          color: '#FFCC00',
        });
        finishItemBeat({ ...consumed, players, updatedAt: Date.now() });
        return;
      }

      if (itemId === 'banana_trap') {
        audio.playWoodTap();
        const trap: AdventureBoardTrap = {
          id: `trap_${Date.now()}_${pIdx}`,
          nodeId: actor.currentNodeId,
          ownerIndex: pIdx,
          itemId: 'banana_trap',
        };
        const nextTraps = [...(consumed.traps ?? []), trap];
        spawnFloatingDelta(actorNode.x, actorNode.y, 'TRAP SET!', '#FFCC00');
        setEventBanner({
          title: `🍌 P${pIdx + 1} Placed Banana Bomb!`,
          detail: 'Next rival on this spot loses -20 HP & -4 C!',
          color: '#FFCC00',
        });
        finishItemBeat({ ...consumed, traps: nextTraps, updatedAt: Date.now() });
        return;
      }

      if (itemId === 'rocket_ship') {
        audio.playPowerup();
        isRocketRidingRef.current = true;
        rocketHitSetRef.current = new Set();
        setIsRocketRiding(true);
        setIsBotUsingItem(false);
        setStepsLeft(10);
        spawnFloatingDelta(actorNode.x, actorNode.y, '🚀 ROCKET +10!', '#FF9500');
        setEventBanner({
          title: `🚀 P${pIdx + 1} Rocket Ship!`,
          detail: 'Blasting forward 10 tiles & ramming rivals (-20 HP)!',
          color: '#FF9500',
        });
        const rideState: AdventureMatchState = {
          ...consumed,
          phase: 'MOVING',
          updatedAt: Date.now(),
        };
        onUpdateMatch(rideState);
        scheduleTimer(() => {
          setEventBanner(null);
          stepMovePawn(rideState, 10, true);
        }, 700);
        return;
      }

      if (typeof targetIdx !== 'number') {
        setIsBotUsingItem(false);
        return;
      }
      const targetPlayer = getBoardPlayer(consumed, targetIdx);
      const targetNode = getBoardNode(consumed.mapId, targetPlayer.currentNodeId);

      if (itemId === 'teleporter') {
        audio.playPowerup();
        warpFlashRef.current = { x: targetNode.x, y: targetNode.y, startAt: performance.now() };
        hopAnimRef.current = {
          playerIndex: pIdx,
          fromX: actorNode.x,
          fromY: actorNode.y,
          toX: targetNode.x,
          toY: targetNode.y,
          startAt: performance.now(),
          durationMs: 420,
        };
        camRef.current.autoFollow = false;
        camRef.current.targetX = targetNode.x;
        camRef.current.targetY = targetNode.y;
        const players = consumed.players.map((p) =>
          p.playerIndex === pIdx ? { ...p, currentNodeId: targetNode.id } : p,
        );
        const warpedState = { ...consumed, players, updatedAt: Date.now() };
        spawnFloatingDelta(targetNode.x, targetNode.y, 'TELEPORT!', '#38BDF8');

        if (consumed.winMode === 'race_to_end' && targetNode.id === curBoard.finishNodeId) {
          onUpdateMatch(warpedState);
          scheduleTimer(() => {
            setIsBotUsingItem(false);
            audio.playCupFanfare();
            const winState: AdventureMatchState = {
              ...warpedState,
              phase: 'VICTORY',
              winnerIndex: pIdx,
              updatedAt: Date.now(),
            };
            onUpdateMatch(winState);
            onFinishVictory(winState);
          }, 560);
          return;
        }
        setEventBanner({
          title: `🌀 P${pIdx + 1} Teleported!`,
          detail: `Warped right to P${targetIdx + 1}'s tile!`,
          color: '#007AFF',
        });
        finishItemBeat(warpedState);
        return;
      }

      if (itemId === 'lightning_zap') {
        audio.playHit();
        lightningRef.current = {
          x: targetNode.x,
          y: targetNode.y,
          startAt: performance.now(),
          durationMs: 560,
        };
        camRef.current.autoFollow = false;
        camRef.current.targetX = targetNode.x;
        camRef.current.targetY = targetNode.y;
        const out = applyPlayerDamage(consumed, targetIdx, 25, 4);
        spawnFloatingDelta(
          targetNode.x,
          targetNode.y,
          out.blocked
            ? 'ZAP BLOCKED!'
            : out.knockedOut
              ? `ZAP KO! -${out.droppedCoins}C`
              : `⚡ -25 HP -${out.droppedCoins}C`,
          out.blocked ? '#38BDF8' : '#FFCC00',
        );
        setEventBanner({
          title: `⚡ P${pIdx + 1} Zapped P${targetIdx + 1}!`,
          detail: out.blocked
            ? 'Blocked by Energy Shield!'
            : out.knockedOut
              ? `KO! Knocked back 4 tiles & dropped ${out.droppedCoins} C`
              : `-25 HP & -${out.droppedCoins} Coins!`,
          color: '#FFCC00',
        });
        finishItemBeat(out.nextState);
        return;
      }

      if (itemId === 'swap_wand') {
        audio.playPowerup();
        warpFlashRef.current = { x: targetNode.x, y: targetNode.y, startAt: performance.now() };
        const actorNodeId = actor.currentNodeId;
        const targetNodeId = targetPlayer.currentNodeId;
        const players = consumed.players.map((p) => {
          if (p.playerIndex === pIdx) return { ...p, currentNodeId: targetNodeId };
          if (p.playerIndex === targetIdx) return { ...p, currentNodeId: actorNodeId };
          return p;
        });
        spawnFloatingDelta(targetNode.x, targetNode.y, 'SWAP!', '#E879F9');
        spawnFloatingDelta(actorNode.x, actorNode.y, 'SWAP!', '#E879F9');
        setEventBanner({
          title: `${def.emoji} P${pIdx + 1} Swapped Spots!`,
          detail: `Traded tiles with P${targetIdx + 1}!`,
          color: '#A855F7',
        });
        finishItemBeat({ ...consumed, players, updatedAt: Date.now() });
      }
    },
    [audio, onFinishVictory, onUpdateMatch, recenterCamera, scheduleTimer, spawnFloatingDelta, stepMovePawn],
  );

  const handleUseItem = useCallback(
    (itemId: AdventureItemId, itemIndex: number) => {
      const cur = matchRef.current;
      if (cur.phase !== 'TURN_START' || isWheelSpinning || isRocketRiding) return;
      const pIdx = getActivePlayerIndex(cur);
      const def = ADVENTURE_ITEMS[itemId];
      audio.unlock();
      audio.playUiClick();
      setShowPayoutBanner(false);

      if (def.kind === 'aim') {
        const origin = getPawnRestingWorldPos(cur, pIdx);
        // Pre-aim toward nearest opponent within range if one exists
        let initAimX = origin.x + 150;
        let initAimY = origin.y;
        let bestDist = Infinity;
        for (const op of cur.players) {
          if (op.playerIndex === pIdx) continue;
          const opPos = getPawnRestingWorldPos(cur, op.playerIndex);
          const d = Math.hypot(opPos.x - origin.x, opPos.y - origin.y);
          if (d < bestDist) {
            bestDist = d;
            if (d <= GRENADE_MAX_RANGE) {
              initAimX = opPos.x;
              initAimY = opPos.y;
            } else {
              initAimX = origin.x + ((opPos.x - origin.x) / d) * GRENADE_MAX_RANGE * 0.85;
              initAimY = origin.y + ((opPos.y - origin.y) / d) * GRENADE_MAX_RANGE * 0.85;
            }
          }
        }
        let locked = 0;
        for (const op of cur.players) {
          if (op.playerIndex === pIdx) continue;
          const opPos = getPawnRestingWorldPos(cur, op.playerIndex);
          if (Math.hypot(opPos.x - initAimX, opPos.y - initAimY) <= GRENADE_BLAST_RADIUS) locked++;
        }
        aimRef.current = {
          active: true,
          playerIndex: pIdx,
          originX: origin.x,
          originY: origin.y,
          aimX: initAimX,
          aimY: initAimY,
          lockedCount: locked,
        };
        camRef.current.autoFollow = false;
        camRef.current.targetX = origin.x + (initAimX - origin.x) * 0.55;
        camRef.current.targetY = origin.y + (initAimY - origin.y) * 0.55;
        camRef.current.targetZoom = Math.min(camRef.current.zoom, 0.72);
        setAutoFollowUi(false);
        setAimingGrenade({ playerIndex: pIdx, itemIndex, lockedCount: locked });
        return;
      }

      if (def.kind === 'target') {
        setTargetingItem({
          itemId: itemId as 'teleporter' | 'lightning_zap' | 'swap_wand',
          itemIndex,
        });
        return;
      }

      executeInstantOrTargetItem(cur, pIdx, itemId, itemIndex);
    },
    [audio, executeInstantOrTargetItem, isRocketRiding, isWheelSpinning],
  );

  // Smart Bot AI Item Usage once per turn before wheel auto-spins
  useEffect(() => {
    if (
      match.phase !== 'TURN_START' ||
      !activePlayer.isBot ||
      isWheelSpinning ||
      isRocketRiding ||
      isBotUsingItem ||
      showPayoutBanner ||
      showPauseMenu ||
      eventBanner ||
      trophyPrompt ||
      shopPrompt ||
      aimingGrenade ||
      targetingItem
    ) {
      return;
    }
    const items = activePlayer.items ?? [];
    if (items.length === 0) return;

    const turnKey = `${match.roundNumber}-${activePlayerIndex}`;
    if (botItemTurnKeyRef.current === turnKey) return;
    botItemTurnKeyRef.current = turnKey;

    const hp = activePlayer.hp ?? ADVENTURE_MAX_HP;
    const rivals = match.players.filter((p) => p.playerIndex !== activePlayerIndex);
    const botPos = getPawnRestingWorldPos(match, activePlayerIndex);

    let chosenIdx = -1;
    let chosenId: AdventureItemId | null = null;
    const tryPick = (id: AdventureItemId, ok: boolean) => {
      if (chosenIdx >= 0 || !ok) return;
      const idx = items.indexOf(id);
      if (idx >= 0) {
        chosenIdx = idx;
        chosenId = id;
      }
    };

    const nearRival = rivals.find((r) => {
      const rp = getPawnRestingWorldPos(match, r.playerIndex);
      return Math.hypot(rp.x - botPos.x, rp.y - botPos.y) <= GRENADE_MAX_RANGE;
    });
    const richestRival = [...rivals].sort((a, b) => b.coins - a.coins)[0];
    const leadRival = [...rivals].sort(
      (a, b) =>
        b.trophies - a.trophies ||
        getRaceProgressPct(match.mapId, b.currentNodeId) -
          getRaceProgressPct(match.mapId, a.currentNodeId),
    )[0];
    const myPct = getRaceProgressPct(match.mapId, activePlayer.currentNodeId);

    tryPick('mega_potion', hp <= 55);
    tryPick('medkit', hp <= 65);
    tryPick('shield_bubble', !activePlayer.shield);
    tryPick('rocket_ship', true);
    tryPick('grenade_launcher', Boolean(nearRival));
    tryPick('lightning_zap', Boolean(leadRival));
    tryPick('coin_magnet', Boolean(richestRival && richestRival.coins >= 4));
    tryPick('banana_trap', !(match.traps ?? []).some((t) => t.nodeId === activePlayer.currentNodeId));
    tryPick(
      'teleporter',
      Boolean(leadRival && getRaceProgressPct(match.mapId, leadRival.currentNodeId) > myPct + 8),
    );
    tryPick(
      'swap_wand',
      Boolean(leadRival && getRaceProgressPct(match.mapId, leadRival.currentNodeId) > myPct + 12),
    );

    if (chosenIdx < 0 || !chosenId) return;
    setIsBotUsingItem(true);

    const pickIdx = chosenIdx;
    const pickId = chosenId as AdventureItemId;
    scheduleTimer(() => {
      const cur = matchRef.current;
      if (cur.phase !== 'TURN_START') {
        setIsBotUsingItem(false);
        return;
      }
      if (pickId === 'grenade_launcher' && nearRival) {
        const consumed = consumePlayerItem(cur, activePlayerIndex, pickIdx);
        onUpdateMatch(consumed);
        const rp = getPawnRestingWorldPos(consumed, nearRival.playerIndex);
        launchGrenadeAtWorldPoint(consumed, activePlayerIndex, rp.x, rp.y);
      } else if (pickId === 'lightning_zap' && leadRival) {
        executeInstantOrTargetItem(cur, activePlayerIndex, pickId, pickIdx, leadRival.playerIndex);
      } else if ((pickId === 'teleporter' || pickId === 'swap_wand') && leadRival) {
        executeInstantOrTargetItem(cur, activePlayerIndex, pickId, pickIdx, leadRival.playerIndex);
      } else {
        executeInstantOrTargetItem(cur, activePlayerIndex, pickId, pickIdx);
      }
    }, 550);
  }, [
    activePlayer,
    activePlayerIndex,
    aimingGrenade,
    eventBanner,
    executeInstantOrTargetItem,
    isBotUsingItem,
    isRocketRiding,
    isWheelSpinning,
    launchGrenadeAtWorldPoint,
    match,
    onUpdateMatch,
    scheduleTimer,
    shopPrompt,
    showPauseMenu,
    showPayoutBanner,
    targetingItem,
    trophyPrompt,
  ]);

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    if (Math.hypot(dx, dy) > 1.5) {
      camRef.current.autoFollow = false;
      setAutoFollowUi(false);
      setViewMode('player');
    }
    camRef.current.targetX = Math.max(
      120,
      Math.min(board.worldWidth - 120, camRef.current.targetX - dx / camRef.current.zoom),
    );
    camRef.current.targetY = Math.max(
      100,
      Math.min(board.worldHeight - 100, camRef.current.targetY - dy / camRef.current.zoom),
    );
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    if ((e.currentTarget as HTMLCanvasElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);
    }
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(0.14, Math.min(1.85, +(camRef.current.targetZoom + delta).toFixed(2)));
    camRef.current.targetZoom = next;
    if (viewMode !== 'player') setViewMode('player');
  };

  const junctionScreenArrows = useMemo(() => {
    if (match.phase !== 'JUNCTION_CHOICE' || !junctionOptions) return [];
    const curNode = getBoardNode(match.mapId, activePlayer.currentNodeId);
    const goalId =
      match.winMode === 'race_to_end' ? board.finishNodeId : match.trophyNodeId;
    return junctionOptions.map((opt) => {
      const dx = opt.x - curNode.x;
      const dy = opt.y - curNode.y;
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const goalNear = shortestStepsToTarget(match.mapId, opt.id, goalId) <= 4;
      return {
        node: opt,
        angleDeg,
        label:
          opt.id === goalId || goalNear
            ? match.winMode === 'race_to_end'
              ? 'Finish Path'
              : 'Trophy Path'
            : opt.kind === 'shop'
              ? 'Boost Shop'
              : opt.kind === 'coin_bonus'
                ? `+${opt.coinDelta ?? 3} Coins`
                : opt.kind === 'warp'
                  ? 'Portal'
                  : 'Path',
      };
    });
  }, [
    match.phase,
    match.mapId,
    match.winMode,
    match.trophyNodeId,
    board.finishNodeId,
    junctionOptions,
    activePlayer.currentNodeId,
  ]);

  const junctionOptionsRef = useRef(junctionScreenArrows);
  junctionOptionsRef.current = junctionScreenArrows;

  const stepsLeftRef = useRef(stepsLeft);
  stepsLeftRef.current = stepsLeft;

  // Continuous 60fps 2.5D Illustrated Board Canvas Renderer + Frustum Culling + Direct DOM Projection
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let stageW = container.clientWidth;
    let stageH = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.35);

    const resize = () => {
      stageW = Math.max(240, container.clientWidth);
      stageH = Math.max(200, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);
      canvas.style.width = `${stageW}px`;
      canvas.style.height = `${stageH}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let raf = 0;
    const renderFrame = () => {
      const now = performance.now();
      const timeSec = now / 1000;
      const curState = matchRef.current;
      const curBoard = ADVENTURE_BOARDS[curState.mapId];
      const boardCache = getBoardRenderCache(curBoard);
      const curActiveIdx = getActivePlayerIndex(curState);

      const cam = camRef.current;
      cam.x += (cam.targetX - cam.x) * 0.16;
      cam.y += (cam.targetY - cam.y) * 0.16;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.16;

      // Update live screen positions of any on-board fork arrows cleanly
      const jOpts = junctionOptionsRef.current;
      if (jOpts.length > 0) {
        for (let i = 0; i < jOpts.length; i++) {
          const el = arrowBtnRefs.current[i];
          if (!el) continue;
          const nd = jOpts[i].node;
          const sx = stageW / 2 + (nd.x - cam.x) * cam.zoom;
          const sy = stageH / 2 + (nd.y - cam.y) * cam.zoom;
          el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -60%)`;
        }
      }

      const halfVisW = stageW / (2 * Math.max(0.1, cam.zoom)) + 200;
      const halfVisH = stageH / (2 * Math.max(0.1, cam.zoom)) + 200;
      const view: ViewBounds = {
        minX: cam.x - halfVisW,
        maxX: cam.x + halfVisW,
        minY: cam.y - halfVisH,
        maxY: cam.y + halfVisH,
      };
      const lowDetail = cam.zoom < 0.45;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = curBoard.waterBg;
      ctx.fillRect(0, 0, stageW, stageH);

      ctx.save();
      ctx.translate(stageW / 2, stageH / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // PASS 1: Frustum-Culled Terrain, Bridges, Precomputed Paths, Tiles & Landmarks
      drawCartoonTerrain(ctx, curBoard, timeSec, view, lowDetail);

      for (const br of curBoard.bridges) {
        const bMinX = Math.min(br.fromX, br.toX) - 70;
        const bMaxX = Math.max(br.fromX, br.toX) + 70;
        const bMinY = Math.min(br.fromY, br.toY) - 70;
        const bMaxY = Math.max(br.fromY, br.toY) + 70;
        if (bMaxX < view.minX || bMinX > view.maxX || bMaxY < view.minY || bMinY > view.maxY) {
          continue;
        }
        drawBoardBridge(ctx, br);
      }

      ctx.lineCap = 'round';
      for (const seg of boardCache.roadSegments) {
        if (seg.maxX < view.minX || seg.minX > view.maxX || seg.maxY < view.minY || seg.minY > view.maxY) {
          continue;
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.quadraticCurveTo(seg.ctrlX, seg.ctrlY, seg.x2, seg.y2);
        ctx.stroke();

        ctx.strokeStyle = curBoard.roadColor;
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.quadraticCurveTo(seg.ctrlX, seg.ctrlY, seg.x2, seg.y2);
        ctx.stroke();

        if (!lowDetail) {
          ctx.save();
          ctx.translate(seg.midX, seg.midY);
          ctx.rotate(seg.ang);
          ctx.fillStyle = curBoard.roadHighlight;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-6, -6.5);
          ctx.lineTo(-2.5, 0);
          ctx.lineTo(-6, 6.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const lm of boardCache.sortedLandmarks) {
        if (
          lm.x + 110 < view.minX ||
          lm.x - 110 > view.maxX ||
          lm.y + 110 < view.minY ||
          lm.y - 110 > view.maxY
        ) {
          continue;
        }
        drawBoardLandmark(ctx, lm, timeSec);
      }

      const isRaceMode = curState.winMode === 'race_to_end';
      for (const n of curBoard.nodes) {
        const isTrophyNode = !isRaceMode && n.id === curState.trophyNodeId;
        const isFinishNode = isRaceMode && n.id === curBoard.finishNodeId;
        if (
          !isTrophyNode &&
          !isFinishNode &&
          (n.x + 80 < view.minX || n.x - 80 > view.maxX || n.y + 80 < view.minY || n.y - 80 > view.maxY)
        ) {
          continue;
        }
        const warpIdx = boardCache.warpIdxMap.get(n.id) ?? 0;
        drawSteppingStoneTile(
          ctx,
          n,
          isTrophyNode,
          isFinishNode,
          timeSec,
          warpIdx,
          lowDetail && !isTrophyNode && !isFinishNode,
        );
      }

      // Draw placed Banana Bomb traps on board nodes
      for (const trap of curState.traps ?? []) {
        const tNode = getBoardNode(curState.mapId, trap.nodeId);
        if (
          tNode.x + 60 < view.minX ||
          tNode.x - 60 > view.maxX ||
          tNode.y + 60 < view.minY ||
          tNode.y - 60 > view.maxY
        ) {
          continue;
        }
        drawCanvasTrap(ctx, tNode.x, tNode.y, timeSec);
      }

      const wf = warpFlashRef.current;
      if (wf && now - wf.startAt < 750) {
        const p = (now - wf.startAt) / 750;
        ctx.strokeStyle = `rgba(34, 211, 238, ${1 - p})`;
        ctx.lineWidth = 8 * (1 - p);
        ctx.beginPath();
        ctx.arc(wf.x, wf.y, 18 + p * 90, 0, Math.PI * 2);
        ctx.stroke();
      } else if (wf && now - wf.startAt >= 750) {
        warpFlashRef.current = null;
      }

      // Dust Puff Landing Particles (right on tile surface beneath pawns)
      dustPuffsRef.current = dustPuffsRef.current.filter((dp) => now < dp.startAt + dp.durationMs);
      for (const dp of dustPuffsRef.current) {
        const t = (now - dp.startAt) / dp.durationMs;
        const px = dp.x + dp.vx * t;
        const py = dp.y + dp.vy * t;
        ctx.fillStyle = dp.color;
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - t));
        ctx.beginPath();
        ctx.arc(px, py, dp.radius * (1 + t * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // PASS 2: ALL Stickman Pawns (sorted strictly by Y-coordinate so lower pawns overlap higher cleanly)
      const nodeOccupants = new Map<string, BoardPlayerState[]>();
      for (const pl of curState.players) {
        const list = nodeOccupants.get(pl.currentNodeId) ?? [];
        list.push(pl);
        nodeOccupants.set(pl.currentNodeId, list);
      }

      const pawnDraws: {
        player: BoardPlayerState;
        x: number;
        y: number;
        hopProg: number;
        isActive: boolean;
      }[] = [];

      for (const pl of curState.players) {
        const anim = hopAnimRef.current;
        if (anim && anim.playerIndex === pl.playerIndex && now < anim.startAt + anim.durationMs) {
          const t = Math.min(1, (now - anim.startAt) / anim.durationMs);
          const x = anim.fromX + (anim.toX - anim.fromX) * t;
          const y = anim.fromY + (anim.toY - anim.fromY) * t;
          pawnDraws.push({
            player: pl,
            x,
            y,
            hopProg: t,
            isActive: pl.playerIndex === curActiveIdx,
          });
        } else {
          const node = getBoardNode(curState.mapId, pl.currentNodeId);
          const sibs = nodeOccupants.get(pl.currentNodeId) ?? [pl];
          const slotIdx = sibs.findIndex((s) => s.playerIndex === pl.playerIndex);
          const angleOffset = sibs.length > 1 ? (slotIdx / sibs.length) * Math.PI * 2 : 0;
          const spread = sibs.length > 1 ? 18 : 0;
          pawnDraws.push({
            player: pl,
            x: node.x + Math.cos(angleOffset) * spread,
            y: node.y + Math.sin(angleOffset) * spread * 0.55 - 4,
            hopProg: 0,
            isActive: pl.playerIndex === curActiveIdx,
          });
        }
      }

      pawnDraws.sort((a, b) => a.y - b.y);
      for (const pd of pawnDraws) {
        const isRocket = isRocketRidingRef.current && pd.isActive;
        drawCanvasStickmanPawn(
          ctx,
          pd.x,
          pd.y,
          pd.player.color,
          `P${pd.player.playerIndex + 1}`,
          pd.player.isBot,
          pd.isActive,
          pd.hopProg,
          timeSec,
          pd.player.headgear,
          pd.player.aura,
          pd.player.weapon,
          curState.phase === 'TURN_ORDER_ROLL' ? pd.player.turnOrderRoll : undefined,
        );
        drawCanvasPawnExtras(
          ctx,
          pd.x,
          pd.y,
          pd.player.hp ?? ADVENTURE_MAX_HP,
          pd.player.maxHp ?? ADVENTURE_MAX_HP,
          Boolean(pd.player.shield),
          isRocket,
          timeSec,
        );
      }

      // Live Grenade Aim Overlay (range ring, parabolic arc, blast radius, lock badge)
      const ar = aimRef.current;
      if (ar.active) {
        drawCanvasGrenadeAimOverlay(
          ctx,
          ar.originX,
          ar.originY,
          ar.aimX,
          ar.aimY,
          ar.lockedCount,
          timeSec,
        );
      }

      // Flying Grenade Projectile along parabolic arc
      const gf = grenadeFlightRef.current;
      if (gf && now < gf.startAt + gf.durationMs) {
        const t = Math.min(1, (now - gf.startAt) / gf.durationMs);
        const mx = (gf.fromX + gf.toX) / 2;
        const dist = Math.hypot(gf.toX - gf.fromX, gf.toY - gf.fromY);
        const my = (gf.fromY + gf.toY) / 2 - Math.max(70, dist * 0.42);
        const u = 1 - t;
        const gx = u * u * gf.fromX + 2 * u * t * mx + t * t * gf.toX;
        const gy = u * u * gf.fromY + 2 * u * t * my + t * t * gf.toY;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(t * Math.PI * 6);
        ctx.fillStyle = '#111111';
        ctx.strokeStyle = '#FFCC00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣', 0, 1);
        ctx.restore();
      }

      // Explosion Shockwave Rings
      explosionsRef.current = explosionsRef.current.filter((ex) => now < ex.startAt + ex.durationMs);
      for (const ex of explosionsRef.current) {
        const t = (now - ex.startAt) / ex.durationMs;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.fillStyle = t < 0.35 ? '#FFFDF7' : ex.color;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.radius * (0.25 + t * 0.95), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFCC00';
        ctx.lineWidth = 8 * (1 - t);
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.radius * (0.3 + t * 1.15), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Lightning Bolt Strike FX
      const lx = lightningRef.current;
      if (lx && now < lx.startAt + lx.durationMs) {
        const t = (now - lx.startAt) / lx.durationMs;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = '#FFCC00';
        ctx.lineWidth = 10 * (1 - t * 0.5);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(lx.x - 18, lx.y - 320);
        ctx.lineTo(lx.x + 20, lx.y - 210);
        ctx.lineTo(lx.x - 16, lx.y - 115);
        ctx.lineTo(lx.x + 12, lx.y - 52);
        ctx.lineTo(lx.x, lx.y - 6);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4 * (1 - t * 0.5);
        ctx.stroke();
        ctx.restore();
      } else if (lx && now >= lx.startAt + lx.durationMs) {
        lightningRef.current = null;
      }

      // PASS 3: Rising Animated Floating Numbers & Compact Step Counter Pill during movement
      floatingTextsRef.current = floatingTextsRef.current.filter(
        (ft) => now < ft.startAt + ft.durationMs,
      );
      for (const ft of floatingTextsRef.current) {
        const t = (now - ft.startAt) / ft.durationMs;
        const fy = ft.y - t * 52;
        const alpha = t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 26px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.strokeText(ft.text, ft.x, fy);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, fy);
        ctx.restore();
      }

      const curSteps = stepsLeftRef.current;
      if (curState.phase === 'MOVING' && curSteps > 0) {
        const activeDraw = pawnDraws.find((d) => d.player.playerIndex === curActiveIdx);
        if (activeDraw) {
          const bounceY = Math.abs(Math.sin(timeSec * 8)) * 5;
          const sideOffsetX = activeDraw.x > curBoard.worldWidth * 0.8 ? -54 : 54;
          drawCanvasStepPill(
            ctx,
            activeDraw.x + sideOffsetX,
            activeDraw.y - 44 - bounceY,
            curSteps,
            activeDraw.player.color,
          );
        }
      }

      ctx.restore();
      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // Unified Corner Layout matching Mini-Games (GameStage & Party3DBase):
  // 2P: P1 = Bottom-Left, P2 = Top-Right
  // 3P/4P: P1 = Bottom-Left, P2 = Bottom-Right, P3 = Top-Right, P4 = Top-Left
  const cornerSlots =
    match.playerCount === 2
      ? [
          {
            badge: 'bottom-2.5 left-2.5 short-landscape:bottom-2 short-landscape:left-2',
            wheel:
              'bottom-[76px] sm:bottom-[86px] left-2.5 landscape:bottom-2 landscape:top-auto short-landscape:left-[122px] tablet-landscape:left-[152px] xl:landscape:left-[160px]',
            isTop: false,
            arrow: '↙BL',
          },
          {
            badge: 'top-2.5 right-2.5 short-landscape:top-2 short-landscape:right-2',
            wheel:
              'top-[86px] sm:top-[82px] right-2.5 landscape:top-2 landscape:bottom-auto short-landscape:right-[122px] tablet-landscape:right-[152px] xl:landscape:right-[160px]',
            isTop: true,
            arrow: '↗TR',
          },
        ]
      : [
          {
            badge: 'bottom-2.5 left-2.5 short-landscape:bottom-2 short-landscape:left-2',
            wheel:
              'bottom-[76px] sm:bottom-[86px] left-2.5 landscape:bottom-2 landscape:top-auto short-landscape:left-[122px] tablet-landscape:left-[152px] xl:landscape:left-[160px]',
            isTop: false,
            arrow: '↙BL',
          },
          {
            badge: 'bottom-2.5 right-2.5 short-landscape:bottom-2 short-landscape:right-2',
            wheel:
              'bottom-[76px] sm:bottom-[86px] right-2.5 landscape:bottom-2 landscape:top-auto short-landscape:right-[122px] tablet-landscape:right-[152px] xl:landscape:right-[160px]',
            isTop: false,
            arrow: '↘BR',
          },
          {
            badge: 'top-2.5 right-2.5 short-landscape:top-2 short-landscape:right-2',
            wheel:
              'top-[86px] sm:top-[82px] right-2.5 landscape:top-2 landscape:bottom-auto short-landscape:right-[122px] tablet-landscape:right-[152px] xl:landscape:right-[160px]',
            isTop: true,
            arrow: '↗TR',
          },
          {
            badge: 'top-2.5 left-2.5 short-landscape:top-2 short-landscape:left-2',
            wheel:
              'top-[86px] sm:top-[82px] left-2.5 landscape:top-2 landscape:bottom-auto short-landscape:left-[122px] tablet-landscape:left-[152px] xl:landscape:left-[160px]',
            isTop: true,
            arrow: '↖TL',
          },
        ];

  const activeSlot = cornerSlots[activePlayerIndex] ?? cornerSlots[0];

  const usedRolls = useMemo(
    () =>
      match.phase === 'TURN_ORDER_ROLL'
        ? match.players
            .map((p) => p.turnOrderRoll)
            .filter((r): r is number => typeof r === 'number' && r > 0)
        : [],
    [match.phase, match.players],
  );

  const showPhysicsWheel =
    (match.phase === 'TURN_START' ||
      match.phase === 'TURN_ORDER_ROLL' ||
      isWheelSpinning) &&
    !trophyPrompt &&
    !shopPrompt &&
    !eventBanner &&
    !aimingGrenade &&
    !targetingItem &&
    !isRocketRiding;

  const isWheelFacingTop = tabletopFlip && activeSlot.isTop;
  const activeItems = activePlayer.items ?? [];
  const showItemDock =
    match.phase === 'TURN_START' &&
    !activePlayer.isBot &&
    !isWheelSpinning &&
    !trophyPrompt &&
    !shopPrompt &&
    !eventBanner &&
    !aimingGrenade &&
    !targetingItem &&
    !isRocketRiding &&
    activeItems.length > 0;

  const stepsLabel = stepsLeft === 1 ? '1 LEFT' : `${stepsLeft} LEFT`;
  const isRace = match.winMode === 'race_to_end';

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-30 overflow-hidden select-none bg-sky-400"
    >
      {/* FULL-SCREEN LUSH 2.5D CANVAS */}
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => {
          adjustZoom(e.deltaY < 0 ? 0.08 : -0.08);
        }}
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* ON-BOARD CLICKABLE DIRECTIONAL FORK ARROWS */}
      {match.phase === 'JUNCTION_CHOICE' && junctionScreenArrows.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
          {junctionScreenArrows.map((opt, idx) => (
            <button
              key={opt.node.id}
              ref={(el) => {
                arrowBtnRefs.current[idx] = el;
              }}
              onClick={() => handleChooseJunction(opt.node)}
              style={{ left: 0, top: 0 }}
              className="pointer-events-auto absolute flex flex-col items-center cursor-pointer group"
              aria-label={`Choose ${opt.label}`}
            >
              <div className="w-16 h-16 short-landscape:w-12 short-landscape:h-12 rounded-full bg-[#FFCC00] hover:bg-amber-300 border-[4px] border-[#111111] shadow-[0_6px_0_#111111] flex items-center justify-center animate-bounce group-hover:scale-110 transition-transform">
                <div style={{ transform: `rotate(${opt.angleDeg}deg)` }}>
                  <ArrowRight className="w-9 h-9 short-landscape:w-6 short-landscape:h-6 text-[#111111] stroke-[3.5]" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 4-CORNER STICKMAN PARTY PLAYER BADGES (with HP Bar + Shield + Top 180deg Flip) */}
      {match.players.map((pl) => {
        const isActive = pl.playerIndex === activePlayerIndex;
        const isYellow = pl.playerIndex === 3;
        const inkText = isYellow ? '#111111' : '#FFFFFF';
        const slot = cornerSlots[pl.playerIndex] ?? cornerSlots[0];
        const faceTopPlayer = tabletopFlip && slot.isTop;
        const racePct = isRace ? getRaceProgressPct(match.mapId, pl.currentNodeId) : 0;
        const maxHp = pl.maxHp ?? ADVENTURE_MAX_HP;
        const curHp = Math.max(0, Math.min(maxHp, pl.hp ?? maxHp));
        const hpPct = (curHp / maxHp) * 100;

        return (
          <div
            key={pl.playerIndex}
            className={`absolute ${slot.badge} z-20 rounded-2xl border-[3px] border-[#111111] shadow-[0_4px_0_#111111] px-2.5 sm:px-3 py-1.5 short-landscape:px-2 short-landscape:py-1 flex flex-col gap-1 transition-transform ${
              faceTopPlayer ? 'rotate-180' : ''
            } ${isActive ? 'scale-105 ring-4 ring-[#FFCC00]' : 'opacity-90'}`}
            style={{ backgroundColor: pl.color, color: inkText }}
          >
            <div className="flex items-center gap-2 short-landscape:gap-1.5">
              <div className="relative w-8 h-8 sm:w-9 sm:h-9 short-landscape:w-7 short-landscape:h-7 rounded-full bg-white border-[2.5px] border-[#111111] flex items-center justify-center shrink-0">
                <StickmanIcon
                  color={pl.color}
                  size={24}
                  pose={isActive ? 'cheer' : 'idle'}
                  isBot={pl.isBot}
                  headgear={pl.headgear}
                  aura={pl.aura}
                  weapon={pl.weapon}
                />
                {pl.shield && (
                  <span
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#38BDF8] border-[1.5px] border-[#111111] flex items-center justify-center"
                    title="Energy Shield Active"
                  >
                    <Shield className="w-2.5 h-2.5 text-[#111111] fill-white" />
                  </span>
                )}
              </div>

              <div className="leading-tight pr-0.5">
                <div className="font-display font-bold text-xs sm:text-sm short-landscape:text-[11px] flex items-center gap-1 leading-none">
                  <span>P{pl.playerIndex + 1}</span>
                  {pl.isBot && (
                    <span className="px-1 py-0.5 rounded bg-[#111111] text-[#38BDF8] text-[9px] short-landscape:text-[8px] font-mono leading-none">
                      BOT
                    </span>
                  )}
                  {(pl.items?.length ?? 0) > 0 && (
                    <span className="px-1 py-0.5 rounded-full bg-[#FFFDF7] text-[#111111] border border-[#111111] text-[9px] font-mono font-black leading-none">
                      🎒{pl.items.length}
                    </span>
                  )}
                  {match.phase === 'TURN_ORDER_ROLL' && typeof pl.turnOrderRoll === 'number' && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#FFCC00] text-[#111111] border border-[#111111] text-[10px] font-mono font-black leading-none">
                      #{pl.turnOrderRoll}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 short-landscape:gap-1.5 mt-1 short-landscape:mt-0.5 font-mono font-black text-xs sm:text-sm short-landscape:text-[10.5px] tabular-nums leading-none">
                  {isRace ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Flag className="w-3 h-3 fill-white text-[#111111]" />
                      <span>{racePct}%</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5">
                      <Trophy className="w-3 h-3 fill-amber-300 text-[#111111]" />
                      <span>{pl.trophies}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-0.5">
                    <Coins className="w-3 h-3 fill-yellow-300 text-[#111111]" />
                    <span>{pl.coins}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Compact HP Bar */}
            <div className="flex items-center gap-1 leading-none">
              <Heart className="w-2.5 h-2.5 fill-rose-200 text-[#111111] shrink-0" />
              <div className="flex-1 h-2 rounded-full bg-[#111111]/75 border border-[#111111] overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor:
                      hpPct > 55 ? '#34C759' : hpPct > 28 ? '#FFCC00' : '#FF3B30',
                  }}
                />
              </div>
              <span className="font-mono font-black text-[9px] tabular-nums">{curHp}</span>
            </div>
          </div>
        );
      })}

      {/* UNIFIED CLEAN TOP-CENTER CONTROL DOCK (Icon-Only Toolbar + Turn Strip) */}
      <div className="pointer-events-none absolute top-2.5 short-landscape:top-1.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 short-landscape:gap-1">
        <div className="pointer-events-auto flex flex-col items-center rounded-2xl bg-[#FFFDF7] border-[3px] border-[#111111] shadow-[0_4px_0_#111111] overflow-hidden">
          <div className="flex items-center gap-0.5 px-1.5 py-1 short-landscape:px-1 short-landscape:py-0.5">
            <button
              onClick={() => {
                audio.playUiClick();
                setShowPauseMenu(true);
              }}
              className="w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl hover:bg-amber-100 text-[#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
              aria-label="Pause and Menu"
              title="Menu & Save"
            >
              <Pause className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
            </button>

            <div className="w-[2px] h-4 bg-[#111111]/15 mx-0.5" aria-hidden="true" />

            <button
              onClick={() => {
                audio.playUiClick();
                recenterCamera();
              }}
              className={`w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                autoFollowUi && viewMode === 'player'
                  ? 'bg-[#FFCC00] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label="Recenter Camera"
              title="Follow Active Player"
            >
              <LocateFixed className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
            </button>

            <button
              onClick={toggleFinishCamera}
              className={`w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                viewMode === 'finish'
                  ? 'bg-[#FF9500] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label={isRace ? 'View Finish Line' : 'View Trophy'}
              title={isRace ? 'Jump to Finish' : 'Jump to Trophy'}
            >
              {isRace ? (
                <Flag className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
              ) : (
                <Trophy className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
              )}
            </button>

            <button
              onClick={toggleOverviewCamera}
              className={`w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                viewMode === 'overview'
                  ? 'bg-[#34C759] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label="Map Overview"
              title="Full Map View"
            >
              <MapIcon className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
            </button>

            <div className="w-[2px] h-4 bg-[#111111]/15 mx-0.5" aria-hidden="true" />

            <button
              onClick={onToggleMute}
              className="w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl hover:bg-amber-100 text-[#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
              aria-label="Toggle Sound"
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 text-[#FF3B30] stroke-[2.5]" />
              ) : (
                <Volume2 className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 text-[#111111] stroke-[2.5]" />
              )}
            </button>
          </div>

          <div
            className="w-full px-3 short-landscape:px-2 py-1 short-landscape:py-0.5 border-t-[2.5px] border-[#111111] flex items-center justify-center"
            style={{
              backgroundColor: activePlayer.color,
              color: activePlayer.playerIndex === 3 ? '#111111' : '#FFFFFF',
            }}
          >
            <div
              className={`flex items-center justify-center gap-1.5 font-display font-bold text-[11px] short-landscape:text-[10px] whitespace-nowrap transition-transform ${
                tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
              }`}
            >
              {activePlayer.isBot && <Bot className="w-3.5 h-3.5 short-landscape:w-3 short-landscape:h-3" />}
              <span>
                {match.phase === 'TURN_ORDER_ROLL'
                  ? `ROLL ORDER · P${activePlayer.playerIndex + 1}`
                  : `R${match.roundNumber} · P${activePlayer.playerIndex + 1}'S TURN`}
                {match.phase === 'MOVING' && stepsLeft > 0 ? ` · ${stepsLabel}` : ''}
              </span>
            </div>
          </div>
        </div>

        {eventBanner && (
          <button
            type="button"
            onClick={() => setEventBanner(null)}
            className={`pointer-events-auto cursor-pointer px-5 py-2.5 short-landscape:px-4 short-landscape:py-1.5 rounded-2xl border-[3.5px] border-[#111111] shadow-[0_5px_0_#111111] text-center animate-pop-in ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
            style={{
              backgroundColor: eventBanner.color,
              color:
                eventBanner.color === '#FFCC00' || eventBanner.color === '#34C759'
                  ? '#111111'
                  : '#FFFFFF',
            }}
            aria-label="Dismiss event banner"
          >
            <div className="font-display text-lg short-landscape:text-base font-bold leading-none">{eventBanner.title}</div>
            <div className="text-xs short-landscape:text-[11px] font-bold mt-0.5">{eventBanner.detail}</div>
          </button>
        )}
      </div>

      {/* ZOOM CONTROLS: Bottom-Center Pill in Portrait, Vertical Side Rail in Landscape */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 landscape:bottom-auto landscape:left-2.5 landscape:top-1/2 landscape:-translate-y-1/2 landscape:translate-x-0 landscape:flex-col z-20 rounded-2xl bg-[#FFFDF7] border-[3px] border-[#111111] shadow-[0_4px_0_#111111] p-1 flex items-center gap-0.5">
        <button
          onClick={() => adjustZoom(0.14)}
          className="w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl hover:bg-amber-100 text-[#111111] active:bg-amber-200 flex items-center justify-center cursor-pointer order-3 landscape:order-1"
          aria-label="Zoom In"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
        </button>
        <div className="w-[2px] h-4 landscape:w-4 landscape:h-[2px] bg-[#111111]/15 order-2" aria-hidden="true" />
        <button
          onClick={() => adjustZoom(-0.14)}
          className="w-8 h-8 short-landscape:w-7 short-landscape:h-7 rounded-xl hover:bg-amber-100 text-[#111111] active:bg-amber-200 flex items-center justify-center cursor-pointer order-1 landscape:order-3"
          aria-label="Zoom Out"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4 short-landscape:w-3.5 short-landscape:h-3.5 stroke-[2.5]" />
        </button>
      </div>

      {/* MINI-GAME PAYOUT CELEBRATION BANNER (Auto-advances cleanly without OK button) */}
      {showPayoutBanner && match.lastMiniGamePayouts && match.lastMiniGamePayouts.length > 0 && (
        <div
          onClick={() => setShowPayoutBanner(false)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setShowPayoutBanner(false);
          }}
          className="absolute inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 top-28 sm:top-24 short-landscape:top-16 z-30 w-auto sm:w-full max-w-md bg-[#0F172A]/92 backdrop-blur-md text-white border border-white/20 rounded-3xl p-4 short-landscape:p-3 shadow-[0_18px_40px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.2)] animate-pop-in cursor-pointer overflow-hidden"
        >
          <div className="flex items-center justify-center gap-2 mb-2.5 short-landscape:mb-1.5">
            <Coins className="w-5 h-5 text-[#FDE047]" />
            <span className="font-display text-lg short-landscape:text-base font-bold tracking-tight">
              Round {match.roundNumber - 1} Mini-Game Rewards
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {match.lastMiniGamePayouts.map((pay) => {
              const pl = getBoardPlayer(match, pay.playerIndex);
              if (!pl) return null;
              const awardedDef = pay.itemAwarded ? ADVENTURE_ITEMS[pay.itemAwarded] : null;
              return (
                <div
                  key={pay.playerIndex}
                  className="p-2 short-landscape:p-1.5 rounded-2xl border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] flex flex-col items-center gap-0.5"
                  style={{
                    backgroundColor: pl.color,
                    color: pl.playerIndex === 3 ? '#111111' : '#FFFFFF',
                  }}
                >
                  <span className="text-[10px] font-mono font-bold opacity-90">#{pay.placement}</span>
                  <span className="font-display font-bold text-sm">P{pl.playerIndex + 1}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-[#111111] font-mono font-bold text-[11px] shadow-sm">
                    +{pay.coinsAwarded} C
                  </span>
                  {awardedDef && (
                    <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-[#FDE047] text-[#111111] font-display font-bold text-[10px] leading-none whitespace-nowrap shadow-sm">
                      {awardedDef.emoji} {awardedDef.shortName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {/* Smooth auto-continue bar */}
          <div className="mt-3 h-1 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#FDE047] to-[#34C759] origin-left"
              style={{
                animation: 'clashpop-shrink 2.6s linear forwards',
              }}
            />
          </div>
        </div>
      )}

      {/* ONE SHARED CENTERED UPRIGHT WHEEL (Visible clearly to every player — zero corner/mirrored duplicates!) */}
      {showPhysicsWheel && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-3 pt-16 pb-10">
          <div
            className="pointer-events-auto relative flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 rounded-[32px] px-4 py-3.5 sm:px-6 sm:py-5 border border-white/18 shadow-[0_24px_60px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.22)] animate-pop-in"
            style={{
              background:
                'radial-gradient(circle at 50% 30%, rgba(30,41,59,0.92), rgba(9,13,22,0.94))',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div className="flex flex-col items-center gap-1.5">
              <div
                className="px-3.5 py-1 rounded-full border border-white/25 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.14em] shadow-md flex items-center gap-1.5"
                style={{
                  backgroundColor: activePlayer.color,
                  color: activePlayer.playerIndex === 3 ? '#111111' : '#FFFFFF',
                }}
              >
                <span>
                  {isWheelSpinning
                    ? `P${activePlayer.playerIndex + 1} SPINNING · WATCH`
                    : activePlayer.isBot
                      ? `P${activePlayer.playerIndex + 1} (BOT) · ROLLING`
                      : `P${activePlayer.playerIndex + 1}'S SPIN · DRAG WHEEL`}
                </span>
              </div>

              <PhysicsNumberWheel
                key={`${match.roundNumber}-${match.phase}-${activePlayerIndex}`}
                playerIndex={activePlayerIndex}
                playerColor={activePlayer.color}
                isBot={activePlayer.isBot}
                isRollOff={match.phase === 'TURN_ORDER_ROLL'}
                headgear={activePlayer.headgear}
                aura={activePlayer.aura}
                weapon={activePlayer.weapon}
                usedRolls={usedRolls}
                autoSpinDelayMs={
                  activePlayer.isBot && !isBotUsingItem
                    ? showPayoutBanner
                      ? 950
                      : 420
                    : undefined
                }
                flippedForTopPlayer={false}
                disabled={showPauseMenu || isBotUsingItem || isRocketRiding}
                audio={audio}
                onSpinStart={handleWheelSpinStart}
                onSpinSettled={handleWheelSettled}
              />
            </div>

            {/* Active Player Item Dock neatly docked beside the shared wheel */}
            {showItemDock && (
              <div className="bg-[#0B1220]/90 border border-white/15 rounded-2xl p-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] flex flex-col gap-1.5 max-w-[160px] short-landscape:max-w-[138px]">
                <div className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-center text-slate-300 pb-1 border-b border-white/12">
                  P{activePlayer.playerIndex + 1} Items
                </div>
                <div className="flex flex-col gap-1.5">
                  {activeItems.map((itemId, idx) => {
                    const def = ADVENTURE_ITEMS[itemId];
                    if (!def) return null;
                    return (
                      <button
                        key={`${itemId}-${idx}`}
                        onClick={() => handleUseItem(itemId, idx)}
                        title={def.description}
                        className="w-full px-2.5 py-1.5 short-landscape:py-1 rounded-xl border border-black/30 shadow-[0_3px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] active:translate-y-0.5 flex items-center gap-1.5 cursor-pointer text-left transition-transform hover:scale-[1.03]"
                        style={{
                          backgroundColor: def.colorHex,
                          color:
                            def.colorHex === '#FFCC00' ||
                            def.colorHex === '#FACC15' ||
                            def.colorHex === '#EAB308' ||
                            def.colorHex === '#34C759' ||
                            def.colorHex === '#38BDF8'
                              ? '#111111'
                              : '#FFFFFF',
                        }}
                      >
                        <span className="text-base short-landscape:text-sm leading-none shrink-0">
                          {def.emoji}
                        </span>
                        <div className="leading-none min-w-0">
                          <div className="font-display font-bold text-[11px] short-landscape:text-[10px] truncate">
                            {def.shortName}
                          </div>
                          <div className="font-mono font-black text-[8px] opacity-90 whitespace-nowrap">
                            {def.badgeText}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GRENADE LAUNCHER INTERACTIVE AIM JOYSTICK HUD */}
      {aimingGrenade && (
        <div
          className={`fixed bottom-4 short-landscape:bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 short-landscape:gap-2.5 bg-[#FFFDF7] border-[4px] border-[#111111] rounded-3xl px-4 py-3 short-landscape:px-3 short-landscape:py-2 shadow-[0_8px_0_#111111] animate-pop-in ${
            isWheelFacingTop ? 'rotate-180' : ''
          }`}
        >
          <GrenadeAimJoystick flipped={isWheelFacingTop} onChange={handleUpdateGrenadeAim} />
          <div className="flex flex-col gap-1.5 min-w-[126px] short-landscape:min-w-[116px]">
            <div className="leading-tight">
              <div className="font-display font-bold text-sm short-landscape:text-xs text-[#111111] flex items-center gap-1">
                <span>💣</span>
                <span>Aim Grenade</span>
              </div>
              <div
                className={`text-[10px] font-mono font-black ${
                  aimingGrenade.lockedCount > 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {aimingGrenade.lockedCount > 0
                  ? `LOCKED ${aimingGrenade.lockedCount} (-30 HP)!`
                  : 'Drag stick to aim'}
              </div>
            </div>
            <button
              onClick={handleFireGrenade}
              className="w-full min-h-[42px] short-landscape:min-h-[36px] px-4 py-2 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white font-display font-bold text-base short-landscape:text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              FIRE!
            </button>
            <button
              onClick={handleCancelGrenadeAim}
              className="w-full px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#111111] font-display font-bold text-xs border-[2.5px] border-[#111111] flex items-center justify-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* TARGET PICKER MODAL (Teleporter / Lightning Zap / Swap Wand) */}
      {targetingItem && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/65 flex items-center justify-center p-4 short-landscape:p-2">
          <div
            className={`w-full max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in max-h-[92dvh] overflow-y-auto ${
              isWheelFacingTop ? 'rotate-180' : ''
            }`}
          >
            {(() => {
              const def = ADVENTURE_ITEMS[targetingItem.itemId];
              const rivals = match.players.filter((p) => p.playerIndex !== activePlayerIndex);
              return (
                <>
                  <div
                    className="px-4 py-3 short-landscape:py-2 border-b-[4px] border-[#111111] flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: def.colorHex,
                      color:
                        def.colorHex === '#FACC15' || def.colorHex === '#FFCC00'
                          ? '#111111'
                          : '#FFFFFF',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{def.emoji}</span>
                      <div>
                        <div className="font-display text-lg font-bold leading-none">
                          {def.name}
                        </div>
                        <div className="text-[11px] font-bold opacity-90">
                          Pick a player target
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setTargetingItem(null)}
                      className="w-8 h-8 rounded-full bg-white text-[#111111] border-[2.5px] border-[#111111] flex items-center justify-center cursor-pointer"
                      aria-label="Cancel target picker"
                    >
                      <X className="w-4 h-4 stroke-[3]" />
                    </button>
                  </div>
                  <div className="p-4 short-landscape:p-3 space-y-2">
                    {rivals.map((rp) => {
                      const pct = getRaceProgressPct(match.mapId, rp.currentNodeId);
                      const maxHp = rp.maxHp ?? ADVENTURE_MAX_HP;
                      const hp = rp.hp ?? maxHp;
                      return (
                        <button
                          key={rp.playerIndex}
                          onClick={() =>
                            executeInstantOrTargetItem(
                              matchRef.current,
                              activePlayerIndex,
                              targetingItem.itemId,
                              targetingItem.itemIndex,
                              rp.playerIndex,
                            )
                          }
                          className="w-full p-2.5 rounded-2xl border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center justify-between gap-2 cursor-pointer transition-transform hover:scale-[1.02]"
                          style={{
                            backgroundColor: rp.color,
                            color: rp.playerIndex === 3 ? '#111111' : '#FFFFFF',
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-9 h-9 rounded-full bg-white border-2 border-[#111111] flex items-center justify-center shrink-0">
                              <StickmanIcon
                                color={rp.color}
                                size={24}
                                isBot={rp.isBot}
                                headgear={rp.headgear}
                              />
                            </div>
                            <div className="text-left leading-tight">
                              <div className="font-display font-bold text-base flex items-center gap-1">
                                <span>P{rp.playerIndex + 1}</span>
                                {rp.isBot && (
                                  <span className="px-1 py-0.5 rounded bg-[#111111] text-[#38BDF8] text-[9px] font-mono">
                                    BOT
                                  </span>
                                )}
                                {rp.shield && <span className="text-xs">🛡️</span>}
                              </div>
                              <div className="text-[11px] font-mono font-black">
                                ❤️ {hp}/{maxHp} · 🪙 {rp.coins}
                              </div>
                            </div>
                          </div>
                          <div className="px-2.5 py-1 rounded-full bg-[#FFFDF7] text-[#111111] border-2 border-[#111111] font-mono font-black text-xs">
                            {isRace ? `${pct}%` : `🏆${rp.trophies}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* PAUSE / SAVE & EXIT MODAL */}
      {showPauseMenu && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/65 flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-xs landscape:max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl p-5 short-landscape:p-4 space-y-3 short-landscape:space-y-2 text-center shadow-[0_8px_0_#111111] animate-pop-in max-h-[92dvh] overflow-y-auto">
            <div>
              <div className="text-xs font-mono font-bold uppercase text-amber-700">
                {board.name} · Round {match.roundNumber}
              </div>
              <h3 className="font-display text-3xl short-landscape:text-2xl font-bold leading-tight">
                Adventure Paused
              </h3>
              <p className="text-xs font-bold text-zinc-600 mt-0.5 short-landscape:hidden">
                {isRace
                  ? 'First player to reach the FINISH line wins!'
                  : `First to ${match.targetTrophies} Trophies wins`}
              </p>
            </div>

            <button
              onClick={() => {
                audio.playUiClick();
                setShowPauseMenu(false);
              }}
              className="w-full min-h-[48px] short-landscape:min-h-[42px] py-3 short-landscape:py-2 rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-lg short-landscape:text-base border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Resume Board</span>
            </button>

            <button
              onClick={() => {
                audio.playUiClick();
                recenterCamera();
                setShowPauseMenu(false);
              }}
              className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
              <span>Recenter Camera</span>
            </button>

            <button
              onClick={() => {
                audio.playUiClick();
                setShowPauseMenu(false);
                onExitAndSave(match);
              }}
              className="w-full min-h-[48px] short-landscape:min-h-[42px] py-3 short-landscape:py-2 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white font-display font-bold text-base short-landscape:text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Save & Exit to Menu</span>
            </button>
          </div>
        </div>
      )}

      {/* MOVING TROPHY PEDESTAL PURCHASE POPUP */}
      {trophyPrompt && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/70 flex items-center justify-center p-4 short-landscape:p-2">
          <div
            className={`w-full max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in max-h-[92dvh] overflow-y-auto ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
          >
            <div className="px-5 py-4 short-landscape:px-4 short-landscape:py-2.5 bg-[#FFCC00] border-b-[4px] border-[#111111] flex items-center gap-3">
              <div className="w-12 h-12 short-landscape:w-10 short-landscape:h-10 rounded-2xl bg-white border-[3px] border-[#111111] flex items-center justify-center shadow-[0_3px_0_#111111]">
                <Crown className="w-7 h-7 short-landscape:w-5 short-landscape:h-5 fill-[#FFCC00] text-[#111111]" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold uppercase text-amber-950">
                  Trophy Pedestal!
                </div>
                <h3 className="font-display text-2xl short-landscape:text-xl font-bold leading-none">
                  Claim Trophy?
                </h3>
              </div>
            </div>

            <div className="p-5 short-landscape:p-3.5 space-y-4 short-landscape:space-y-2.5 text-center">
              <p className="text-sm short-landscape:text-xs font-bold text-zinc-700">
                Trade <strong className="text-[#FF9500]">{TROPHY_COST} Coins</strong> for{' '}
                <strong>+1 Trophy</strong>! The pedestal will relocate afterward.
              </p>

              <div className="flex gap-2.5">
                <button
                  onClick={() => handleTrophyDecision(false)}
                  className="px-4 py-3 short-landscape:py-2 min-h-[48px] short-landscape:min-h-[42px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 cursor-pointer"
                >
                  Skip
                </button>
                <button
                  onClick={() => handleTrophyDecision(true)}
                  className="relative overflow-hidden flex-1 py-3 short-landscape:py-2 min-h-[48px] short-landscape:min-h-[42px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-lg short-landscape:text-base border-[3px] border-[#111111] shadow-[0_5px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                  <Play className="w-5 h-5 fill-current relative z-10" />
                  <span className="relative z-10">Buy (-15 Coins)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TURBO BOOST SHOP POPUP */}
      {shopPrompt && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/70 flex items-center justify-center p-4 short-landscape:p-2">
          <div
            className={`w-full max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in max-h-[92dvh] overflow-y-auto ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
          >
            <div className="px-5 py-4 short-landscape:px-4 short-landscape:py-2.5 bg-[#34C759] border-b-[4px] border-[#111111] flex items-center gap-3">
              <div className="w-12 h-12 short-landscape:w-10 short-landscape:h-10 rounded-2xl bg-white border-[3px] border-[#111111] flex items-center justify-center shadow-[0_3px_0_#111111]">
                <Zap className="w-7 h-7 short-landscape:w-5 short-landscape:h-5 fill-[#FFCC00] text-[#111111]" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold uppercase text-emerald-950">
                  Island Boost Shop!
                </div>
                <h3 className="font-display text-2xl short-landscape:text-xl font-bold leading-none">
                  Turbo Dash +{shopPrompt.boostSteps}?
                </h3>
              </div>
            </div>

            <div className="p-5 short-landscape:p-3.5 space-y-4 short-landscape:space-y-2.5 text-center">
              <p className="text-sm short-landscape:text-xs font-bold text-zinc-700">
                Spend <strong className="text-[#FF9500]">{shopPrompt.cost} Coins</strong> to sprint{' '}
                <strong>+{shopPrompt.boostSteps} extra steps</strong> ahead right now!
              </p>

              <div className="flex gap-2.5">
                <button
                  onClick={() => handleShopDecision(false)}
                  className="px-4 py-3 short-landscape:py-2 min-h-[48px] short-landscape:min-h-[42px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 cursor-pointer"
                >
                  Save Coins
                </button>
                <button
                  onClick={() => handleShopDecision(true)}
                  className="relative overflow-hidden flex-1 py-3 short-landscape:py-2 min-h-[48px] short-landscape:min-h-[42px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#111111] font-display font-bold text-lg short-landscape:text-base border-[3px] border-[#111111] shadow-[0_5px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                  <Zap className="w-5 h-5 fill-current relative z-10" />
                  <span className="relative z-10">Boost (-{shopPrompt.cost} C)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
