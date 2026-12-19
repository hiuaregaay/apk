import {
  drawCharacter25D,
  drawSoftShadow,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface HexTile {
  id: number;
  cx: number;
  cy: number;
  q: number;
  r: number;
  state: 'solid' | 'cracking' | 'falling' | 'gone';
  crackTimer: number;
  crackDuration: number;
  fallY: number;
  fallVy: number;
  fallRot: number;
  fallScale: number;
  wobblePhase: number;
  colorIndex: number;
}

interface HexPlayer {
  index: number;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  alive: boolean;
  eliminatedAt: number | null;
  dashTimer: number;
  dashCd: number;
  jumpCd: number;
  boostTimer: number;
  bumps: number;
  orbs: number;
  fallScale: number;
  offTileTimer: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  alpha: number;
}

interface PowerOrb {
  x: number;
  y: number;
  tileId: number;
  life: number;
  bobOffset: number;
}

interface ArenaPalette {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  sunColor: string;
  tiles: { top: string; light: string; side: string; rim: string }[];
  crackGlow: string;
  cloudFill: string;
  cloudShadow: string;
}

const ARENA_PALETTES: ArenaPalette[] = [
  // 0: Sky Honeycomb (Bright sunlit comic sky!)
  {
    skyTop: '#0284C7',
    skyMid: '#38BDF8',
    skyBot: '#BAE6FD',
    sunColor: 'rgba(254, 240, 138, 0.42)',
    tiles: [
      { top: '#FACC15', light: '#FEF08A', side: '#B45309', rim: '#FEF9C3' },
      { top: '#38BDF8', light: '#BAE6FD', side: '#0369A1', rim: '#E0F2FE' },
      { top: '#FB7185', light: '#FECDD3', side: '#BE123C', rim: '#FFE4E6' },
      { top: '#4ADE80', light: '#BBF7D0', side: '#15803D', rim: '#DCFCE7' },
    ],
    crackGlow: '#EF4444',
    cloudFill: '#FFFFFF',
    cloudShadow: '#CBD5E1',
  },
  // 1: Sunset Citrine
  {
    skyTop: '#7C2D12',
    skyMid: '#EA580C',
    skyBot: '#FDE68A',
    sunColor: 'rgba(254, 243, 199, 0.48)',
    tiles: [
      { top: '#F59E0B', light: '#FDE68A', side: '#92400E', rim: '#FEF3C7' },
      { top: '#EC4899', light: '#FBCFE8', side: '#9D174D', rim: '#FCE7F3' },
      { top: '#A855F7', light: '#E9D5FF', side: '#6B21A8', rim: '#F3E8FF' },
      { top: '#FB923C', light: '#FED7AA', side: '#9A3412', rim: '#FFEDD5' },
    ],
    crackGlow: '#FEF08A',
    cloudFill: '#FFF7ED',
    cloudShadow: '#FDBA74',
  },
  // 2: Arctic Glacier
  {
    skyTop: '#0F172A',
    skyMid: '#1E3A8A',
    skyBot: '#67E8F9',
    sunColor: 'rgba(165, 243, 252, 0.36)',
    tiles: [
      { top: '#67E8F9', light: '#CFFAFE', side: '#0E7490', rim: '#ECFEFF' },
      { top: '#93C5FD', light: '#DBEAFE', side: '#1D4ED8', rim: '#EFF6FF' },
      { top: '#E2E8F0', light: '#FFFFFF', side: '#475569', rim: '#F8FAFC' },
      { top: '#A78BFA', light: '#DDD6FE', side: '#5B21B6', rim: '#EDE9FE' },
    ],
    crackGlow: '#F43F5E',
    cloudFill: '#F0F9FF',
    cloudShadow: '#93C5FD',
  },
];

export class HexDropGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private tiles: HexTile[] = [];
  private players: HexPlayer[] = [];
  private clouds: Cloud[] = [];
  private orbs: PowerOrb[] = [];
  private palette: ArenaPalette;

  private readonly hexR = 38;
  private readonly isoY = 0.72; // slight 2.5D squash for rich tabletop depth
  private readonly cx = 450;
  private readonly cy = 285;

  private timeElapsed = 0;
  private timeRemaining: number;
  private safeTimer = 2.2;
  private orbTimer = 4.0;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'GET READY! TILES LOCK IN 2s';
  private bannerTimer = 2.2;
  private shakeTimer = 0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.palette = ARENA_PALETTES[ctx.match.arenaIndex % ARENA_PALETTES.length];
    this.initClouds();
    this.initHexGrid();
    this.spawnPlayers();
  }

  private initClouds(): void {
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random() * this.worldWidth,
        y: 65 + Math.random() * (this.worldHeight - 130),
        scale: 0.75 + Math.random() * 0.9,
        speed: 10 + Math.random() * 14,
        alpha: 0.45 + Math.random() * 0.4,
      });
    }
  }

  private initHexGrid(): void {
    this.tiles = [];
    const gridRadius = 4; // 61 juicy large hexagons!
    const sqrt3 = Math.sqrt(3);
    const gap = 3;
    const crackDur =
      this.ctx.match.difficulty === 'mayhem'
        ? 0.95
        : this.ctx.match.difficulty === 'chill'
        ? 1.85
        : 1.35;

    let id = 0;
    for (let q = -gridRadius; q <= gridRadius; q++) {
      const r1 = Math.max(-gridRadius, -q - gridRadius);
      const r2 = Math.min(gridRadius, -q + gridRadius);
      for (let r = r1; r <= r2; r++) {
        // Pointy-top hex axial -> pixel with slight 2.5D vertical compression
        const px = this.cx + (this.hexR + gap) * (sqrt3 * q + (sqrt3 / 2) * r);
        const py = this.cy + (this.hexR + gap) * (1.5 * r) * this.isoY;
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
        this.tiles.push({
          id: id++,
          cx: px,
          cy: py,
          q,
          r,
          state: 'solid',
          crackTimer: 0,
          crackDuration: crackDur,
          fallY: 0,
          fallVy: 0,
          fallRot: 0,
          fallScale: 1,
          wobblePhase: Math.random() * Math.PI * 2,
          colorIndex: ring % this.palette.tiles.length,
        });
      }
    }
  }

  private spawnPlayers(): void {
    // 4 symmetric corners on ring 2 so everyone starts with room to maneuver!
    const targetCorners: [number, number][] = [
      [-2, 2],  // P1 Blue (Bottom-Left)
      [2, 2],   // P2 Red (Bottom-Right — clamped inside hex ring)
      [2, -2],  // P3 Green (Top-Right)
      [-2, -2], // P4 Yellow (Top-Left)
    ];

    const findNearestTile = (q: number, r: number): HexTile => {
      let best = this.tiles[0];
      let bestD = Infinity;
      for (const t of this.tiles) {
        const d = Math.abs(t.q - q) + Math.abs(t.r - r);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    };

    this.players = this.ctx.profiles.map((prof, i) => {
      const [tq, tr] = targetCorners[i] ?? [0, 0];
      // Adjust exact corner coords onto valid ring-2 hexes
      let tile: HexTile;
      if (i === 1) tile = findNearestTile(0, 2);
      else if (i === 3) tile = findNearestTile(0, -2);
      else tile = findNearestTile(tq, tr);
      if (this.ctx.profiles.length === 2 && i === 1) {
        tile = findNearestTile(2, 0);
      }
      if (this.ctx.profiles.length === 2 && i === 0) {
        tile = findNearestTile(-2, 0);
      }

      return {
        index: prof.index,
        x: tile.cx,
        y: tile.cy,
        z: 0,
        vz: 0,
        vx: 0,
        vy: 0,
        fx: tile.cx < this.cx ? 1 : -1,
        fy: tile.cy < this.cy ? 0.5 : -0.5,
        alive: true,
        eliminatedAt: null,
        dashTimer: 0,
        dashCd: 0,
        jumpCd: 0,
        boostTimer: 0,
        bumps: 0,
        orbs: 0,
        fallScale: 1,
        offTileTimer: 0,
      };
    });
  }

  private getTileUnder(x: number, y: number): HexTile | null {
    let closest: HexTile | null = null;
    let bestD = this.hexR * 1.18;
    for (const t of this.tiles) {
      if (t.state === 'falling' || t.state === 'gone') continue;
      const dx = x - t.cx;
      const dy = (y - t.cy) / this.isoY;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        closest = t;
      }
    }
    return closest;
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    this.shakeTimer = Math.max(0, this.shakeTimer - dt * 4);

    // Drift background clouds
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > this.worldWidth + 130) c.x = -130;
    }

    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.05);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.safeTimer > 0) {
      this.safeTimer = Math.max(0, this.safeTimer - dt);
      if (this.safeTimer <= 0) {
        this.bannerText = 'GO! KEEP MOVING!';
        this.bannerTimer = 1.4;
      } else {
        this.bannerText = `SAFE START: ${Math.ceil(this.safeTimer)}...`;
      }
    } else if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Spawn golden Wing Boost Orbs on solid tiles
    this.orbTimer -= dt;
    if (this.orbTimer <= 0 && this.orbs.length < 2) {
      this.orbTimer = 5.5 + Math.random() * 2.5;
      const solidTiles = this.tiles.filter((t) => t.state === 'solid');
      if (solidTiles.length > 0) {
        const pick = solidTiles[Math.floor(Math.random() * solidTiles.length)];
        this.orbs.push({
          x: pick.cx,
          y: pick.cy,
          tileId: pick.id,
          life: 10,
          bobOffset: Math.random() * Math.PI * 2,
        });
      }
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      const host = this.tiles[o.tileId];
      if (o.life <= 0 || !host || host.state === 'falling' || host.state === 'gone') {
        this.orbs.splice(i, 1);
      }
    }

    // Update players
    for (const p of this.players) {
      if (!p.alive) {
        p.y += 220 * dt;
        p.fallScale = Math.max(0.1, p.fallScale - dt * 1.4);
        continue;
      }

      const inp = inputs[p.index];
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.jumpCd = Math.max(0, p.jumpCd - dt);
      p.boostTimer = Math.max(0, p.boostTimer - dt);

      const moveLen = Math.hypot(inp.moveX, inp.moveY);
      if (moveLen > 0.1) {
        p.fx = inp.moveX / moveLen;
        p.fy = inp.moveY / moveLen;
      }

      // Action 1: Dash!
      if (inp.action1Pressed && p.dashCd <= 0) {
        p.dashTimer = 0.18;
        p.dashCd = 0.95;
        p.vx = p.fx * 470;
        p.vy = p.fy * 370;
        this.ctx.audio.playDash();
        this.ctx.particles.ring(p.x, p.y, this.ctx.profiles[p.index].color.lightHex, 36);
      }

      // Action 2: Hop!
      if (inp.action2Pressed && p.z <= 0 && p.jumpCd <= 0) {
        p.vz = p.boostTimer > 0 ? 410 : 340;
        p.jumpCd = 0.45;
        this.ctx.audio.playJump();
        this.ctx.particles.burst(p.x, p.y + 8, '#FFFFFF', 6, 90, 4);
      }

      // Smooth steering
      const baseSpeed = p.boostTimer > 0 ? 315 : 250;
      if (p.dashTimer <= 0) {
        p.vx += (inp.moveX * baseSpeed - p.vx) * Math.min(1, dt * 12);
        p.vy += (inp.moveY * baseSpeed * 0.88 - p.vy) * Math.min(1, dt * 12);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Vertical jump arc physics
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= 980 * dt;
        if (p.z <= 0) {
          p.z = 0;
          p.vz = 0;
          this.ctx.particles.burst(p.x, p.y + 6, '#E2E8F0', 5, 75, 4);
        }
      }

      // Pick up Wing Boost Orbs
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        if (Math.hypot(p.x - o.x, p.y - o.y) < 30 && p.z < 36) {
          p.boostTimer = 5.0;
          p.orbs += 1;
          this.orbs.splice(i, 1);
          this.ctx.audio.playPowerup();
          this.ctx.particles.burst(o.x, o.y, '#FACC15', 14, 150, 5);
          this.ctx.particles.popText(p.x, p.y - 32, 'SPEED BOOST!', '#FDE047');
        }
      }

      // When grounded, trigger hex tile cracking (only after safe start) or fall with brief coyote grace!
      if (p.z <= 1) {
        const tile = this.getTileUnder(p.x, p.y);
        if (tile) {
          p.offTileTimer = 0;
          if (this.safeTimer <= 0 && tile.state === 'solid') {
            tile.state = 'cracking';
            tile.crackTimer = tile.crackDuration;
            this.ctx.audio.playWoodTap();
          }
        } else if (this.safeTimer > 0) {
          // Gently keep players on the island during safe start countdown
          const dx = this.cx - p.x;
          const dy = this.cy - p.y;
          const len = Math.hypot(dx, dy) || 1;
          p.x += (dx / len) * 180 * dt;
          p.y += (dy / len) * 180 * dt;
          p.vx *= 0.6;
          p.vy *= 0.6;
        } else {
          p.offTileTimer += dt;
          if (p.offTileTimer > 0.2) {
            // Fell off the island!
            p.alive = false;
            p.eliminatedAt = this.timeElapsed;
            this.shakeTimer = 0.55;
            this.ctx.audio.playEliminate();
            this.ctx.particles.burst(p.x, p.y, '#FFFFFF', 14, 160, 6);
            this.ctx.particles.popText(p.x, p.y - 24, 'FALL!', '#FB7185');
          }
        }
      }
    }

    // Solid shoulder-bump collisions between living players!
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.alive) continue;
        if (Math.abs(a.z - b.z) > 28) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 36 && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (36 - d) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;

          const aDash = a.dashTimer > 0;
          const bDash = b.dashTimer > 0;
          const knock = aDash || bDash ? 360 : 140;
          a.vx -= nx * (bDash ? knock : knock * 0.6);
          a.vy -= ny * (bDash ? knock * 0.8 : knock * 0.5);
          b.vx += nx * (aDash ? knock : knock * 0.6);
          b.vy += ny * (aDash ? knock * 0.8 : knock * 0.5);
          if (aDash) a.bumps += 1;
          if (bDash) b.bumps += 1;
          if (aDash || bDash) {
            this.shakeTimer = Math.max(this.shakeTimer, 0.35);
            this.ctx.audio.playHit();
            this.ctx.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FACC15', 10, 150, 5);
          }
        }
      }
    }

    // Update hex tiles lifecycle
    for (const t of this.tiles) {
      if (t.state === 'cracking') {
        t.crackTimer -= dt;
        if (t.crackTimer <= 0) {
          t.state = 'falling';
          t.fallVy = -45;
          this.ctx.particles.burst(t.cx, t.cy, this.palette.tiles[t.colorIndex].top, 6, 110, 4);
        }
      } else if (t.state === 'falling') {
        t.fallVy += 680 * dt;
        t.fallY += t.fallVy * dt;
        t.fallRot += (t.id % 2 === 0 ? 1 : -1) * dt * 2.1;
        t.fallScale = Math.max(0, t.fallScale - dt * 0.72);
        if (t.fallY > 360 || t.fallScale <= 0.05) {
          t.state = 'gone';
        }
      }
    }

    this.ctx.particles.update(dt);

    // Check round end
    const alivePlayers = this.players.filter((p) => p.alive);
    if (alivePlayers.length <= 1 || this.timeRemaining <= 0) {
      this.finishRound();
    }

    const focusTargets = alivePlayers.map((p) => ({ x: p.x, y: p.y }));
    this.ctx.camera.update(focusTargets, this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.92, 1.05);
  }

  private drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, yScale: number): void {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6; // pointy top
      const vx = cx + Math.cos(a) * r;
      const vy = cy + Math.sin(a) * r * yScale;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
  }

  private drawHexTile(ctx: CanvasRenderingContext2D, t: HexTile): void {
    if (t.state === 'gone') return;
    const pal = this.palette.tiles[t.colorIndex];
    const isCracking = t.state === 'cracking';
    const isFalling = t.state === 'falling';
    const ratio = isCracking ? Math.max(0, t.crackTimer / t.crackDuration) : 1;

    const wobX = isCracking ? Math.sin(this.timeElapsed * 55 + t.wobblePhase) * (1 - ratio) * 4.5 : 0;
    const wobY = isCracking ? (1 - ratio) * 4 : 0;

    ctx.save();
    ctx.translate(t.cx + wobX, t.cy + t.fallY + wobY);
    if (isFalling) {
      ctx.rotate(t.fallRot);
      ctx.scale(t.fallScale, t.fallScale);
      ctx.globalAlpha = Math.max(0, t.fallScale);
    }

    const r = this.hexR;
    const slabH = 16;

    // 3D Extruded Bottom/Side Slab (pointy-top bottom 3 faces)
    const pts: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push([Math.cos(a) * r, Math.sin(a) * r * this.isoY]);
    }

    ctx.fillStyle = isCracking && ratio < 0.45 ? '#991B1B' : pal.side;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[3][0], pts[3][1]);
    ctx.lineTo(pts[3][0], pts[3][1] + slabH);
    ctx.lineTo(pts[2][0], pts[2][1] + slabH);
    ctx.lineTo(pts[1][0], pts[1][1] + slabH);
    ctx.lineTo(pts[0][0], pts[0][1] + slabH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top glossy hexagon face
    const flash = isCracking && Math.sin(this.timeElapsed * 36) > 0;
    const tg = ctx.createLinearGradient(-r * 0.5, -r * this.isoY, r * 0.5, r * this.isoY);
    if (flash) {
      tg.addColorStop(0, '#FFFFFF');
      tg.addColorStop(1, '#FCA5A5');
    } else {
      tg.addColorStop(0, pal.light);
      tg.addColorStop(0.55, pal.top);
      tg.addColorStop(1, pal.side);
    }
    this.drawHexPath(ctx, 0, 0, r, this.isoY);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    // Inner glossy bevel rim
    this.drawHexPath(ctx, 0, -1, r * 0.78, this.isoY);
    ctx.strokeStyle = flash ? '#EF4444' : pal.rim;
    ctx.globalAlpha = isFalling ? ctx.globalAlpha * 0.6 : 0.62;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.globalAlpha = isFalling ? Math.max(0, t.fallScale) : 1;

    // Specular shine streak
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * this.isoY * 0.35, r * 0.26, r * 0.1, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Branching warning cracks when stepped on!
    if (isCracking) {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(-18, -10);
      ctx.moveTo(-4, -2);
      ctx.lineTo(14, -9);
      ctx.moveTo(-4, -2);
      ctx.lineTo(6, 13);
      ctx.moveTo(14, -9);
      ctx.lineTo(22, 3);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCloud(ctx: CanvasRenderingContext2D, c: Cloud): void {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.globalAlpha = c.alpha;

    // Cloud bottom shade
    ctx.fillStyle = this.palette.cloudShadow;
    ctx.beginPath();
    ctx.ellipse(0, 12, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy cloud puffs
    ctx.fillStyle = this.palette.cloudFill;
    ctx.beginPath();
    ctx.arc(-28, 4, 20, 0, Math.PI * 2);
    ctx.arc(0, -6, 26, 0, Math.PI * 2);
    ctx.arc(28, 4, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    // Rich sky gradient filling entire viewport
    const sky = ctx.createLinearGradient(0, 0, 0, viewportH);
    sky.addColorStop(0, this.palette.skyTop);
    sky.addColorStop(0.58, this.palette.skyMid);
    sky.addColorStop(1, this.palette.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewportW, viewportH);

    // Subtle sunlit radial glow
    const sun = ctx.createRadialGradient(
      viewportW * 0.5,
      viewportH * 0.25,
      20,
      viewportW * 0.5,
      viewportH * 0.3,
      viewportW * 0.65,
    );
    sun.addColorStop(0, this.palette.sunColor);
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.shakeTimer * 10,
        (Math.random() - 0.5) * this.shakeTimer * 10,
      );
    }
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Drifting sky clouds far below the floating hex island
    for (const c of this.clouds) {
      this.drawCloud(ctx, c);
    }

    // Painter-sorted falling tiles behind intact board
    const fallingTiles = this.tiles.filter((t) => t.state === 'falling').sort((a, b) => a.cy - b.cy);
    for (const t of fallingTiles) {
      this.drawHexTile(ctx, t);
    }

    // Painter-sorted intact & cracking hex tiles (front rows overlap rear side slabs cleanly!)
    const solidTiles = this.tiles
      .filter((t) => t.state === 'solid' || t.state === 'cracking')
      .sort((a, b) => a.cy - b.cy);
    for (const t of solidTiles) {
      this.drawHexTile(ctx, t);
    }

    // Golden Wing Boost Orbs
    for (const o of this.orbs) {
      const bob = Math.sin(this.timeElapsed * 6 + o.bobOffset) * 5;
      drawSoftShadow(ctx, o.x, o.y + 4, 15, 7, 0.35);

      const glow = ctx.createRadialGradient(o.x, o.y - 12 + bob, 2, o.x, o.y - 12 + bob, 22);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(o.x, o.y - 12 + bob, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y - 24 + bob);
      ctx.lineTo(o.x + 12, o.y - 12 + bob);
      ctx.lineTo(o.x, o.y + bob);
      ctx.lineTo(o.x - 12, o.y - 12 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(o.x - 3, o.y - 15 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Players sorted by depth
    const sortedPlayers = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sortedPlayers) {
      if (p.fallScale <= 0.12) continue;
      // Airborne contact shadow
      if (p.alive) {
        const sFactor = Math.max(0.45, 1 - p.z * 0.008);
        drawSoftShadow(ctx, p.x, p.y + 8, 22 * sFactor, 11 * sFactor, 0.4 * sFactor);
      }

      drawCharacter25D(ctx, {
        x: p.x,
        y: p.y - p.z * 0.85,
        vx: p.vx,
        vy: p.vy,
        facingX: p.fx,
        facingY: p.fy,
        time: this.timeElapsed,
        characterId: this.ctx.profiles[p.index].characterId,
        color: this.ctx.profiles[p.index].color,
        dashing: p.dashTimer > 0,
        shielded: p.boostTimer > 0,
        carryLabel: p.boostTimer > 0 ? 'BOOST' : undefined,
        carryColor: '#FACC15',
        scale: p.alive ? 1.05 : p.fallScale,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const alive = this.players.filter((p) => p.alive);
    let winners: number[];
    let reason: string;

    if (alive.length === 1) {
      winners = [alive[0].index];
      reason = `${this.ctx.profiles[winners[0]].color.label} Last Standing!`;
    } else if (alive.length > 1) {
      const topScore = Math.max(...alive.map((p) => p.orbs * 10 + p.bumps * 5));
      winners = alive.filter((p) => p.orbs * 10 + p.bumps * 5 === topScore).map((p) => p.index);
      reason = winners.length === 1 ? `${this.ctx.profiles[winners[0]].color.label} Rules the Skies!` : 'Shared Sky Victory!';
    } else {
      const latest = Math.max(...this.players.map((p) => p.eliminatedAt ?? 0));
      winners = this.players.filter((p) => (p.eliminatedAt ?? 0) === latest).map((p) => p.index);
      reason = winners.length === 1 ? `${this.ctx.profiles[winners[0]].color.label} Survived Longest!` : 'Photo-Finish Tie!';
    }

    const sorted = [...this.players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      const ta = a.eliminatedAt ?? 9999;
      const tb = b.eliminatedAt ?? 9999;
      if (ta !== tb) return tb - ta;
      return b.orbs * 10 + b.bumps * 5 - (a.orbs * 10 + a.bumps * 5);
    });

    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.alive ? 100 + p.orbs * 10 + p.bumps * 5 : Math.floor((p.eliminatedAt ?? 0) * 2) + p.orbs * 10,
        alive: p.alive,
        placement: idx + 1,
        statText: p.alive ? `Survived · ${p.orbs} Orbs` : `Fell @ ${Math.round(p.eliminatedAt ?? 0)}s`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: p.alive,
        hp: p.alive ? 100 : 0,
        score: p.orbs * 10 + p.bumps * 5,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.alive ? (p.boostTimer > 0 ? 'BOOST' : 'UP') : 'OUT',
      })),
    };
  }

  public isRoundOver(): RoundResult | null {
    return this.result;
  }

  public dispose(): void {
    this.ctx.particles.clear();
  }
}
