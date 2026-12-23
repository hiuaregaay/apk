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
  Trophy,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
  ZoomOut,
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
import { drawSoftShadow } from '../engine/canvas25d';
import {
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
      durationMs: 1400,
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

      // Hold 1.4 seconds on tile events so floating numbers + banners are clear
      const finishTileBeat = (updatedState: AdventureMatchState, delayMs = 1400) => {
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
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 1400);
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
            durationMs: 450,
          };
          scheduleTimer(() => {
            audio.playWoodTap();
            spawnDustPuff(backNode.x, backNode.y, '#FCA5A5');
          }, 440);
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
          finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 1400);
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
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 1400);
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
          durationMs: 480,
        };
        scheduleTimer(() => {
          audio.playWoodTap();
          spawnDustPuff(dest.x, dest.y, '#A5F3FC');
        }, 470);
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
        finishTileBeat({ ...stateAfterMove, players, phase: 'TILE_EVENT', updatedAt: Date.now() }, 1400);
        return;
      }

      scheduleTimer(() => {
        advanceToNextTurn({ ...stateAfterMove, phase: 'TILE_EVENT', updatedAt: Date.now() });
      }, 480);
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
        setStepsLeft(0);
        resolveLandingTile(curState);
        return;
      }

      // Single hop timing helper: 450ms jump arc + land tap + dust puff + 150ms pause = 600ms per step
      const performHop = (targetNode: BoardNode, baseState: AdventureMatchState) => {
        audio.playJump();
        hopAnimRef.current = {
          playerIndex: pIdx,
          fromX: curNode.x,
          fromY: curNode.y,
          toX: targetNode.x,
          toY: targetNode.y,
          startAt: performance.now(),
          durationMs: 450,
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
        const movedState: AdventureMatchState = {
          ...baseState,
          players,
          phase: 'MOVING',
          updatedAt: Date.now(),
        };
        onUpdateMatch(movedState);
        setStepsLeft(remaining - 1);

        scheduleTimer(() => {
          audio.playWoodTap();
          spawnDustPuff(targetNode.x, targetNode.y);
        }, 440);

        scheduleTimer(() => {
          stepMovePawn(movedState, remaining - 1, false);
        }, 600);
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
    [audio, onUpdateMatch, onFinishVictory, resolveLandingTile, scheduleTimer, spawnDustPuff, spawnFloatingDelta],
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
          { badge: 'bottom-2.5 left-2.5', wheel: 'bottom-[76px] sm:bottom-[86px] left-2.5', isTop: false, arrow: '↙BL' },
          { badge: 'top-2.5 right-2.5', wheel: 'top-[86px] sm:top-[82px] right-2.5', isTop: true, arrow: '↗TR' },
        ]
      : [
          { badge: 'bottom-2.5 left-2.5', wheel: 'bottom-[76px] sm:bottom-[86px] left-2.5', isTop: false, arrow: '↙BL' },
          { badge: 'bottom-2.5 right-2.5', wheel: 'bottom-[76px] sm:bottom-[86px] right-2.5', isTop: false, arrow: '↘BR' },
          { badge: 'top-2.5 right-2.5', wheel: 'top-[86px] sm:top-[82px] right-2.5', isTop: true, arrow: '↗TR' },
          { badge: 'top-2.5 left-2.5', wheel: 'top-[86px] sm:top-[82px] left-2.5', isTop: true, arrow: '↖TL' },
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
    !eventBanner;

  const isWheelFacingTop = tabletopFlip && activeSlot.isTop;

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
              <div className="w-16 h-16 rounded-full bg-[#FFCC00] hover:bg-amber-300 border-[4px] border-[#111111] shadow-[0_6px_0_#111111] flex items-center justify-center animate-bounce group-hover:scale-110 transition-transform">
                <div style={{ transform: `rotate(${opt.angleDeg}deg)` }}>
                  <ArrowRight className="w-9 h-9 text-[#111111] stroke-[3.5]" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 4-CORNER STICKMAN PARTY PLAYER BADGES (Top Players Rotated 180deg to Face Players) */}
      {match.players.map((pl) => {
        const isActive = pl.playerIndex === activePlayerIndex;
        const isYellow = pl.playerIndex === 3;
        const inkText = isYellow ? '#111111' : '#FFFFFF';
        const slot = cornerSlots[pl.playerIndex] ?? cornerSlots[0];
        const faceTopPlayer = tabletopFlip && slot.isTop;
        const racePct = isRace ? getRaceProgressPct(match.mapId, pl.currentNodeId) : 0;

        return (
          <div
            key={pl.playerIndex}
            className={`absolute ${slot.badge} z-20 rounded-2xl border-[3px] border-[#111111] shadow-[0_4px_0_#111111] px-2.5 sm:px-3 py-1.5 flex items-center gap-2 transition-transform ${
              faceTopPlayer ? 'rotate-180' : ''
            } ${isActive ? 'scale-105 ring-4 ring-[#FFCC00]' : 'opacity-90'}`}
            style={{ backgroundColor: pl.color, color: inkText }}
          >
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white border-[2.5px] border-[#111111] flex items-center justify-center shrink-0">
              <StickmanIcon
                color={pl.color}
                size={24}
                pose={isActive ? 'cheer' : 'idle'}
                isBot={pl.isBot}
                headgear={pl.headgear}
                aura={pl.aura}
                weapon={pl.weapon}
              />
            </div>

            <div className="leading-tight pr-0.5">
              <div className="font-display font-bold text-xs sm:text-sm flex items-center gap-1 leading-none">
                <span>P{pl.playerIndex + 1}</span>
                {pl.isBot && (
                  <span className="px-1 py-0.5 rounded bg-[#111111] text-[#38BDF8] text-[9px] font-mono leading-none">
                    BOT
                  </span>
                )}
                {match.phase === 'TURN_ORDER_ROLL' && typeof pl.turnOrderRoll === 'number' && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FFCC00] text-[#111111] border border-[#111111] text-[10px] font-mono font-black leading-none">
                    #{pl.turnOrderRoll}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1 font-mono font-black text-xs sm:text-sm tabular-nums leading-none">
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
        );
      })}

      {/* UNIFIED CLEAN TOP-CENTER CONTROL DOCK (Icon-Only Toolbar + Turn Strip) */}
      <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
        <div className="pointer-events-auto flex flex-col items-center rounded-2xl bg-[#FFFDF7] border-[3px] border-[#111111] shadow-[0_4px_0_#111111] overflow-hidden">
          <div className="flex items-center gap-0.5 px-1.5 py-1">
            <button
              onClick={() => {
                audio.playUiClick();
                setShowPauseMenu(true);
              }}
              className="w-8 h-8 rounded-xl hover:bg-amber-100 text-[#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
              aria-label="Pause and Menu"
              title="Menu & Save"
            >
              <Pause className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="w-[2px] h-4 bg-[#111111]/15 mx-0.5" aria-hidden="true" />

            <button
              onClick={() => {
                audio.playUiClick();
                recenterCamera();
              }}
              className={`w-8 h-8 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                autoFollowUi && viewMode === 'player'
                  ? 'bg-[#FFCC00] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label="Recenter Camera"
              title="Follow Active Player"
            >
              <LocateFixed className="w-4 h-4 stroke-[2.5]" />
            </button>

            <button
              onClick={toggleFinishCamera}
              className={`w-8 h-8 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                viewMode === 'finish'
                  ? 'bg-[#FF9500] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label={isRace ? 'View Finish Line' : 'View Trophy'}
              title={isRace ? 'Jump to Finish' : 'Jump to Trophy'}
            >
              {isRace ? (
                <Flag className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <Trophy className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>

            <button
              onClick={toggleOverviewCamera}
              className={`w-8 h-8 rounded-xl active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                viewMode === 'overview'
                  ? 'bg-[#34C759] text-[#111111]'
                  : 'hover:bg-amber-100 text-[#111111]'
              }`}
              aria-label="Map Overview"
              title="Full Map View"
            >
              <MapIcon className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="w-[2px] h-4 bg-[#111111]/15 mx-0.5" aria-hidden="true" />

            <button
              onClick={onToggleMute}
              className="w-8 h-8 rounded-xl hover:bg-amber-100 text-[#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
              aria-label="Toggle Sound"
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#FF3B30] stroke-[2.5]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#111111] stroke-[2.5]" />
              )}
            </button>
          </div>

          <div
            className="w-full px-3 py-1 border-t-[2.5px] border-[#111111] flex items-center justify-center"
            style={{
              backgroundColor: activePlayer.color,
              color: activePlayer.playerIndex === 3 ? '#111111' : '#FFFFFF',
            }}
          >
            <div
              className={`flex items-center justify-center gap-1.5 font-display font-bold text-[11px] whitespace-nowrap transition-transform ${
                tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
              }`}
            >
              {activePlayer.isBot && <Bot className="w-3.5 h-3.5" />}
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
          <div
            className={`px-5 py-2.5 rounded-2xl border-[3.5px] border-[#111111] shadow-[0_5px_0_#111111] text-center animate-pop-in ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
            style={{
              backgroundColor: eventBanner.color,
              color:
                eventBanner.color === '#FFCC00' || eventBanner.color === '#34C759'
                  ? '#111111'
                  : '#FFFFFF',
            }}
          >
            <div className="font-display text-lg font-bold leading-none">{eventBanner.title}</div>
            <div className="text-xs font-bold mt-0.5">{eventBanner.detail}</div>
          </div>
        )}
      </div>

      {/* CLEAN BOTTOM-CENTER ZOOM CONTROLS */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 rounded-2xl bg-[#FFFDF7] border-[3px] border-[#111111] shadow-[0_4px_0_#111111] p-1 flex items-center gap-0.5">
        <button
          onClick={() => adjustZoom(-0.14)}
          className="w-8 h-8 rounded-xl hover:bg-amber-100 text-[#111111] active:bg-amber-200 flex items-center justify-center cursor-pointer"
          aria-label="Zoom Out"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4 stroke-[2.5]" />
        </button>
        <div className="w-[2px] h-4 bg-[#111111]/15" aria-hidden="true" />
        <button
          onClick={() => adjustZoom(0.14)}
          className="w-8 h-8 rounded-xl hover:bg-amber-100 text-[#111111] active:bg-amber-200 flex items-center justify-center cursor-pointer"
          aria-label="Zoom In"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4 stroke-[2.5]" />
        </button>
      </div>

      {/* MINI-GAME PAYOUT CELEBRATION BANNER */}
      {showPayoutBanner && match.lastMiniGamePayouts && match.lastMiniGamePayouts.length > 0 && (
        <div className="absolute inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 top-28 sm:top-24 z-30 w-auto sm:w-full max-w-md bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl p-4 shadow-[0_7px_0_#111111] animate-pop-in">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#FF9500]" />
              <span className="font-display text-lg font-bold">
                Round {match.roundNumber - 1} Mini-Game Coins!
              </span>
            </div>
            <button
              onClick={() => setShowPayoutBanner(false)}
              className="px-3 py-1 rounded-full bg-[#FFCC00] border-2 border-[#111111] font-display font-bold text-xs cursor-pointer"
            >
              OK
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {match.lastMiniGamePayouts.map((pay) => {
              const pl = getBoardPlayer(match, pay.playerIndex);
              if (!pl) return null;
              return (
                <div
                  key={pay.playerIndex}
                  className="p-2 rounded-2xl border-[2.5px] border-[#111111] flex flex-col items-center gap-0.5"
                  style={{
                    backgroundColor: pl.color,
                    color: pl.playerIndex === 3 ? '#111111' : '#FFFFFF',
                  }}
                >
                  <span className="text-[10px] font-mono font-bold">#{pay.placement}</span>
                  <span className="font-display font-bold text-sm">P{pl.playerIndex + 1}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-[#111111] border border-[#111111] font-mono font-bold text-[11px]">
                    +{pay.coinsAwarded} C
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* REAL-PHYSICS 1–9 PEG & FLAPPER WHEEL ANCHORED & ORIENTED TO ACTIVE PLAYER */}
      {showPhysicsWheel && (
        <div className={`absolute z-20 ${activeSlot.wheel}`}>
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
              activePlayer.isBot ? (showPayoutBanner ? 1800 : 750) : undefined
            }
            flippedForTopPlayer={isWheelFacingTop}
            disabled={showPauseMenu}
            audio={audio}
            onSpinStart={handleWheelSpinStart}
            onSpinSettled={handleWheelSettled}
          />
        </div>
      )}

      {/* PAUSE / SAVE & EXIT MODAL */}
      {showPauseMenu && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl p-5 space-y-3 text-center shadow-[0_8px_0_#111111] animate-pop-in">
            <div>
              <div className="text-xs font-mono font-bold uppercase text-amber-700">
                {board.name} · Round {match.roundNumber}
              </div>
              <h3 className="font-display text-3xl font-bold leading-tight">
                Adventure Paused
              </h3>
              <p className="text-xs font-bold text-zinc-600 mt-0.5">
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
              className="w-full min-h-[48px] py-3 rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-lg border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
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
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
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
              className="w-full min-h-[48px] py-3 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white font-display font-bold text-base border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Save & Exit to Menu</span>
            </button>
          </div>
        </div>
      )}

      {/* MOVING TROPHY PEDESTAL PURCHASE POPUP */}
      {trophyPrompt && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/70 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
          >
            <div className="px-5 py-4 bg-[#FFCC00] border-b-[4px] border-[#111111] flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border-[3px] border-[#111111] flex items-center justify-center shadow-[0_3px_0_#111111]">
                <Crown className="w-7 h-7 fill-[#FFCC00] text-[#111111]" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold uppercase text-amber-950">
                  Trophy Pedestal!
                </div>
                <h3 className="font-display text-2xl font-bold leading-none">
                  Claim Trophy?
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-4 text-center">
              <p className="text-sm font-bold text-zinc-700">
                Trade <strong className="text-[#FF9500]">{TROPHY_COST} Coins</strong> for{' '}
                <strong>+1 Trophy</strong>! The pedestal will relocate afterward.
              </p>

              <div className="flex gap-2.5">
                <button
                  onClick={() => handleTrophyDecision(false)}
                  className="px-4 py-3 min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 cursor-pointer"
                >
                  Skip
                </button>
                <button
                  onClick={() => handleTrophyDecision(true)}
                  className="relative overflow-hidden flex-1 py-3 min-h-[48px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-lg border-[3px] border-[#111111] shadow-[0_5px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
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
        <div className="fixed inset-0 z-40 bg-[#0F172A]/70 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm bg-[#FFFDF7] text-[#111111] border-[4px] border-[#111111] rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in ${
              tabletopFlip && activeSlot.isTop ? 'rotate-180' : ''
            }`}
          >
            <div className="px-5 py-4 bg-[#34C759] border-b-[4px] border-[#111111] flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border-[3px] border-[#111111] flex items-center justify-center shadow-[0_3px_0_#111111]">
                <Zap className="w-7 h-7 fill-[#FFCC00] text-[#111111]" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold uppercase text-emerald-950">
                  Island Boost Shop!
                </div>
                <h3 className="font-display text-2xl font-bold leading-none">
                  Turbo Dash +{shopPrompt.boostSteps}?
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-4 text-center">
              <p className="text-sm font-bold text-zinc-700">
                Spend <strong className="text-[#FF9500]">{shopPrompt.cost} Coins</strong> to sprint{' '}
                <strong>+{shopPrompt.boostSteps} extra steps</strong> ahead right now!
              </p>

              <div className="flex gap-2.5">
                <button
                  onClick={() => handleShopDecision(false)}
                  className="px-4 py-3 min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#111111] font-display font-bold text-sm border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-1 cursor-pointer"
                >
                  Save Coins
                </button>
                <button
                  onClick={() => handleShopDecision(true)}
                  className="relative overflow-hidden flex-1 py-3 min-h-[48px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#111111] font-display font-bold text-lg border-[3px] border-[#111111] shadow-[0_5px_0_#111111] active:translate-y-1 flex items-center justify-center gap-2 cursor-pointer"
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
