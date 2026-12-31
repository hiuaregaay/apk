import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

type ItemKind =
  | 'dough'
  | 'tomato'
  | 'chopped_tomato'
  | 'cheese'
  | 'pepperoni'
  | 'raw_cheese'
  | 'raw_pep'
  | 'raw_supreme'
  | 'cooked_cheese'
  | 'cooked_pep'
  | 'cooked_supreme'
  | 'burnt';

type RecipeType = 'Cheese' | 'Pepperoni' | 'Supreme';

interface ChefPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  holding: ItemKind | null;
  dashCooldown: number;
  dashTimer: number;
  slipTimer: number;
  interactCooldown: number;
  served: number;
  preps: number;
}

interface CounterStation {
  id: string;
  kind: 'bin' | 'board' | 'assembly' | 'oven' | 'serve' | 'trash';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
  binItem?: ItemKind;
  item?: ItemKind | null;
  items?: ItemKind[]; // assembly toppings
  progress: number;
  burntTimer: number;
}

interface GreaseSpill {
  x: number;
  y: number;
  r: number;
}

const ITEM_META: Record<ItemKind, { short: string; color: string }> = {
  dough: { short: 'DOUGH', color: '#fde68a' },
  tomato: { short: 'TOMATO', color: '#ef4444' },
  chopped_tomato: { short: 'SAUCE', color: '#f87171' },
  cheese: { short: 'CHEESE', color: '#facc15' },
  pepperoni: { short: 'PEPP', color: '#dc2626' },
  raw_cheese: { short: 'RAW CHZ', color: '#fde047' },
  raw_pep: { short: 'RAW PEP', color: '#fb923c' },
  raw_supreme: { short: 'RAW SUP', color: '#f43f5e' },
  cooked_cheese: { short: 'CHZ PIE', color: '#f59e0b' },
  cooked_pep: { short: 'PEP PIE', color: '#ea580c' },
  cooked_supreme: { short: 'SUP PIE', color: '#e11d48' },
  burnt: { short: 'BURNT', color: '#334155' },
};

export class PizzaPanicGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private chefs: ChefPlayer[] = [];
  private stations: CounterStation[] = [];
  private spills: GreaseSpill[] = [];
  private orders: RecipeType[] = [];
  private cart = { x: 460, y: 290, vx: 115, active: false };

  private teamScore = 0;
  private targetScore = 5;
  private spillTimer = 6;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'COOK & SERVE TOGETHER!';
  private bannerTimer = 2.0;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.targetScore = ctx.match.playerCount >= 4 ? 7 : ctx.match.playerCount === 3 ? 6 : 5;
    if (ctx.match.difficulty === 'mayhem') this.targetScore += 2;
    else if (ctx.match.difficulty === 'chill') this.targetScore = Math.max(3, this.targetScore - 1);

    this.initKitchen();
    this.initChefs();
    this.pushOrder();
    this.pushOrder();
    this.pushOrder();
  }

  private pushOrder(): void {
    const recipes: RecipeType[] = ['Cheese', 'Pepperoni', 'Supreme'];
    this.orders.push(recipes[Math.floor(Math.random() * recipes.length)]);
  }

  private initKitchen(): void {
    const aIdx = this.ctx.match.arenaIndex;
    this.cart.active = aIdx === 1;

    // Top row: Ingredient Bins
    this.stations = [
      { id: 'bin_dough', kind: 'bin', x: 90, y: 52, w: 115, h: 66, label: 'DOUGH', color: '#fde68a', binItem: 'dough', progress: 0, burntTimer: 0 },
      { id: 'bin_tomato', kind: 'bin', x: 240, y: 52, w: 115, h: 66, label: 'TOMATO', color: '#f87171', binItem: 'tomato', progress: 0, burntTimer: 0 },
      { id: 'bin_cheese', kind: 'bin', x: 390, y: 52, w: 115, h: 66, label: 'CHEESE', color: '#facc15', binItem: 'cheese', progress: 0, burntTimer: 0 },
      { id: 'bin_pep', kind: 'bin', x: 540, y: 52, w: 115, h: 66, label: 'PEPPERONI', color: '#fb7185', binItem: 'pepperoni', progress: 0, burntTimer: 0 },
      { id: 'trash', kind: 'trash', x: 710, y: 52, w: 110, h: 66, label: 'TRASH', color: '#64748b', progress: 0, burntTimer: 0 },

      // Left / Right Prep Cutting Boards
      { id: 'board1', kind: 'board', x: 75, y: 195, w: 86, h: 86, label: 'CHOP', color: '#a3e635', item: null, progress: 0, burntTimer: 0 },
      { id: 'board2', kind: 'board', x: 75, y: 310, w: 86, h: 86, label: 'CHOP', color: '#a3e635', item: null, progress: 0, burntTimer: 0 },

      // Center Assembly Counters
      { id: 'asm1', kind: 'assembly', x: 330, y: 245, w: 110, h: 90, label: 'PREP', color: '#38bdf8', items: [], progress: 0, burntTimer: 0 },
      { id: 'asm2', kind: 'assembly', x: 480, y: 245, w: 110, h: 90, label: 'PREP', color: '#38bdf8', items: [], progress: 0, burntTimer: 0 },

      // Right Brick Ovens
      { id: 'oven1', kind: 'oven', x: 755, y: 185, w: 92, h: 92, label: 'OVEN 1', color: '#f97316', item: null, progress: 0, burntTimer: 0 },
      { id: 'oven2', kind: 'oven', x: 755, y: 305, w: 92, h: 92, label: 'OVEN 2', color: '#f97316', item: null, progress: 0, burntTimer: 0 },

      // Bottom Serving Window
      { id: 'serve', kind: 'serve', x: 345, y: 465, w: 230, h: 68, label: 'SERVE WINDOW', color: '#fbbf24', progress: 0, burntTimer: 0 },
    ];

    if (aIdx === 2) {
      this.spills.push({ x: 260, y: 380, r: 28 }, { x: 650, y: 210, r: 28 });
    }
  }

  private initChefs(): void {
    const spawns: [number, number][] = [
      [255, 410],
      [645, 410],
      [645, 195],
      [255, 195],
    ];
    this.chefs = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      holding: null,
      dashCooldown: 0,
      dashTimer: 0,
      slipTimer: 0,
      interactCooldown: 0,
      served: 0,
      preps: 0,
    }));
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Grease spill spawning (Arena 2 or Mayhem)
    if (this.ctx.match.arenaIndex === 2 || this.ctx.match.difficulty === 'mayhem') {
      this.spillTimer -= dt;
      if (this.spillTimer <= 0 && this.spills.length < 3) {
        this.spillTimer = 8.5;
        this.spills.push({
          x: 215 + Math.random() * 480,
          y: 165 + Math.random() * 250,
          r: 26,
        });
      }
    }

    // Roving Waiter Cart (Arena 1)
    if (this.cart.active) {
      this.cart.x += this.cart.vx * dt;
      if (this.cart.x > 690) {
        this.cart.x = 690;
        this.cart.vx = -120;
      } else if (this.cart.x < 220) {
        this.cart.x = 220;
        this.cart.vx = 120;
      }
      this.cart.y = 392;
    }

    // Update Stations (auto-chop if chef nearby + ovens cooking)
    const bakeSpeed = this.ctx.match.arenaIndex === 2 ? 0.34 : 0.26;
    for (const st of this.stations) {
      if (st.kind === 'board' && st.item === 'tomato') {
        const scx = st.x + st.w / 2;
        const scy = st.y + st.h / 2;
        const chefNear = this.chefs.some((c) => Math.hypot(c.x - scx, c.y - scy) < 88);
        if (chefNear) {
          st.progress += dt * 0.72;
          if (st.progress >= 1) {
            st.item = 'chopped_tomato';
            st.progress = 0;
            this.ctx.audio.playCoin();
            this.ctx.particles.popText(scx, scy - 26, 'SAUCE READY!', '#a3e635');
          }
        }
      } else if (st.kind === 'oven' && st.item) {
        if (st.item.startsWith('raw_')) {
          st.progress += dt * bakeSpeed;
          if (st.progress >= 1) {
            st.progress = 1;
            st.burntTimer = 0;
            if (st.item === 'raw_cheese') st.item = 'cooked_cheese';
            else if (st.item === 'raw_pep') st.item = 'cooked_pep';
            else st.item = 'cooked_supreme';
            this.ctx.audio.playPowerup();
            this.ctx.particles.popText(st.x + st.w / 2, st.y - 12, 'BAKED!', '#fde047');
          }
        } else if (st.item.startsWith('cooked_')) {
          st.burntTimer += dt;
          if (st.burntTimer > 9.5) {
            st.item = 'burnt';
            st.progress = 0;
            this.ctx.audio.playExplosion();
            this.ctx.particles.burst(st.x + st.w / 2, st.y + st.h / 2, '#475569', 14, 150, 5);
            this.ctx.particles.popText(st.x + st.w / 2, st.y - 10, 'BURNT!', '#ef4444');
          }
        }
      }
    }

    const r = 18;
    for (const c of this.chefs) {
      c.dashCooldown = Math.max(0, c.dashCooldown - dt);
      c.dashTimer = Math.max(0, c.dashTimer - dt);
      c.slipTimer = Math.max(0, c.slipTimer - dt);
      c.interactCooldown = Math.max(0, c.interactCooldown - dt);

      const inp = inputs[c.index];
      if (c.slipTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          c.facingX = inp.moveX / len;
          c.facingY = inp.moveY / len;
        }
        const spd = 250 * (c.dashTimer > 0 ? 1.85 : 1);
        c.vx += (inp.moveX * spd - c.vx) * Math.min(1, dt * 14);
        c.vy += (inp.moveY * spd - c.vy) * Math.min(1, dt * 14);

        const nearGrease = this.spills.some((sp) => Math.hypot(c.x - sp.x, c.y - sp.y) < sp.r + 22);
        if ((inp.action2Pressed || inp.action2Held || (nearGrease && Math.hypot(inp.moveX, inp.moveY) > 0.8)) && c.dashCooldown <= 0) {
          c.dashCooldown = 1.1;
          c.dashTimer = 0.24;
          c.vx = c.facingX * 480;
          c.vy = c.facingY * 480;
          this.ctx.audio.playDash();
          this.ctx.particles.burst(c.x, c.y, '#ffffff', 6, 120, 4);
        }

        if (inp.action1Pressed || c.interactCooldown <= 0) {
          const did = this.interactNearest(c);
          if (did) c.interactCooldown = 0.55;
        }
      } else {
        c.vx *= 0.92;
        c.vy *= 0.92;
      }

      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Kitchen walls
      c.x = Math.max(52, Math.min(this.worldWidth - 52, c.x));
      c.y = Math.max(40, Math.min(this.worldHeight - 40, c.y));

      // Station collision push-out
      for (const st of this.stations) {
        const nearX = Math.max(st.x, Math.min(c.x, st.x + st.w));
        const nearY = Math.max(st.y, Math.min(c.y, st.y + st.h));
        const dx = c.x - nearX;
        const dy = c.y - nearY;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          c.x = nearX + (dx / d) * r;
          c.y = nearY + (dy / d) * r;
        }
      }

      // Cart collision
      if (this.cart.active) {
        const dx = c.x - this.cart.x;
        const dy = c.y - this.cart.y;
        const d = Math.hypot(dx, dy);
        if (d < r + 24 && d > 0.01) {
          c.vx = (dx / d) * 320;
          c.vy = (dy / d) * 320;
          c.x = this.cart.x + (dx / d) * (r + 24);
          c.y = this.cart.y + (dy / d) * (r + 24);
          this.ctx.audio.playHit();
        }
      }

      // Grease spill check (dash cleans it!)
      for (let i = this.spills.length - 1; i >= 0; i--) {
        const sp = this.spills[i];
        if (Math.hypot(c.x - sp.x, c.y - sp.y) < sp.r + 10) {
          if (c.dashTimer > 0) {
            this.spills.splice(i, 1);
            this.ctx.audio.playPaintSplash();
            this.ctx.particles.popText(sp.x, sp.y, 'MOPPED!', '#38bdf8');
          } else if (c.slipTimer <= 0) {
            c.slipTimer = 0.55;
            this.ctx.audio.playHit();
            this.ctx.particles.popText(c.x, c.y - 16, 'SLIP!', '#facc15');
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);

    if (this.teamScore >= this.targetScore || this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  private interactNearest(chef: ChefPlayer): boolean {
    let best: CounterStation | null = null;
    let bestDist = 82;
    for (const st of this.stations) {
      const scx = st.x + st.w / 2;
      const scy = st.y + st.h / 2;
      const nearX = Math.max(st.x, Math.min(chef.x, st.x + st.w));
      const nearY = Math.max(st.y, Math.min(chef.y, st.y + st.h));
      const edgeDist = Math.hypot(chef.x - nearX, chef.y - nearY);
      const centerBonus = edgeDist < 38 ? Math.hypot(chef.x - scx, chef.y - scy) * 0.2 : edgeDist;
      if (edgeDist < 38 && centerBonus < bestDist) {
        bestDist = centerBonus;
        best = st;
      }
    }
    if (!best) return false;

    const scx = best.x + best.w / 2;
    const scy = best.y + best.h / 2;

    if (best.kind === 'trash') {
      if (chef.holding === 'burnt') {
        chef.holding = null;
        this.ctx.audio.playUiClick();
        this.ctx.particles.popText(scx, scy - 16, 'TOSSED', '#94a3b8');
        return true;
      }
      return false;
    }

    if (best.kind === 'bin' && best.binItem) {
      if (!chef.holding) {
        chef.holding = best.binItem;
        this.ctx.audio.playUiClick();
        this.ctx.particles.popText(chef.x, chef.y - 24, `+${ITEM_META[best.binItem].short}`, best.color);
        return true;
      }
      return false;
    }

    if (best.kind === 'board') {
      if (!best.item && chef.holding === 'tomato') {
        best.item = 'tomato';
        best.progress = 0;
        chef.holding = null;
        this.ctx.audio.playUiClick();
        return true;
      } else if (best.item === 'chopped_tomato' && !chef.holding) {
        chef.holding = 'chopped_tomato';
        best.item = null;
        chef.preps += 1;
        this.ctx.audio.playCoin();
        return true;
      }
      return false;
    }

    if (best.kind === 'assembly') {
      const items = best.items ?? [];
      best.items = items;
      if (!chef.holding) {
        const hasDough = items.includes('dough');
        const hasSauce = items.includes('chopped_tomato');
        const hasCheese = items.includes('cheese');
        const hasPep = items.includes('pepperoni');
        if (hasDough && hasSauce && hasCheese) {
          chef.holding = hasPep ? 'raw_pep' : 'raw_cheese';
          if (items.length >= 4) chef.holding = 'raw_supreme';
          best.items = [];
          chef.preps += 1;
          this.ctx.audio.playPowerup();
          this.ctx.particles.popText(scx, scy - 20, 'ASSEMBLED!', '#38bdf8');
          return true;
        }
        return false;
      }

      const valid = ['dough', 'chopped_tomato', 'cheese', 'pepperoni'].includes(chef.holding);
      if (valid && items.length < 4 && !items.includes(chef.holding)) {
        items.push(chef.holding);
        chef.holding = null;
        this.ctx.audio.playUiClick();
        const hasDough = items.includes('dough');
        const hasSauce = items.includes('chopped_tomato');
        const hasCheese = items.includes('cheese');
        if (hasDough && hasSauce && hasCheese) {
          this.ctx.particles.popText(scx, scy - 20, 'READY TO BAKE!', '#fde047');
        }
        return true;
      }
      return false;
    }

    if (best.kind === 'oven') {
      if (!best.item && chef.holding && chef.holding.startsWith('raw_')) {
        best.item = chef.holding;
        best.progress = 0;
        best.burntTimer = 0;
        chef.holding = null;
        this.ctx.audio.playBombPlace();
        return true;
      } else if (best.item && !chef.holding && (best.item.startsWith('cooked_') || best.item === 'burnt')) {
        chef.holding = best.item;
        best.item = null;
        best.progress = 0;
        best.burntTimer = 0;
        this.ctx.audio.playCoin();
        return true;
      }
      return false;
    }

    if (best.kind === 'serve' && chef.holding && chef.holding.startsWith('cooked_')) {
      const servedType: RecipeType =
        chef.holding === 'cooked_cheese'
          ? 'Cheese'
          : chef.holding === 'cooked_pep'
          ? 'Pepperoni'
          : 'Supreme';
      chef.holding = null;
      const orderIdx = this.orders.indexOf(servedType);
      if (orderIdx !== -1) {
        this.orders.splice(orderIdx, 1);
        this.pushOrder();
      } else {
        this.orders.shift();
        this.pushOrder();
      }
      this.teamScore += 1;
      chef.served += 1;
      this.ctx.audio.playGoal();
      this.ctx.particles.burst(scx, scy, '#fde047', 18, 220, 5, 'square');
      this.ctx.particles.popText(scx, scy - 24, `${servedType.toUpperCase()} SERVED! +1`, '#4ade80');
      this.bannerText = `PIZZAS SERVED: ${this.teamScore} / ${this.targetScore}`;
      this.bannerTimer = 1.6;
      return true;
    }
    return false;
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#FFE8D6';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Kitchen Floor & Border
    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#F5B422', '#B45309', '#232A32', 18);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, 'kitchen', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Grease spills
    for (const sp of this.spills) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 180, 34, 0.72)';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.72, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Stations
    for (const st of this.stations) {
      const scx = st.x + st.w / 2;
      const scy = st.y + st.h / 2;
      const topCol =
        st.kind === 'oven'
          ? '#EA580C'
          : st.kind === 'serve'
          ? '#F5B422'
          : st.kind === 'board'
          ? '#D97706'
          : '#64748B';
      const sideCol = st.kind === 'oven' ? '#9A3412' : '#334155';
      drawBlock25D(ctx, st.x, st.y, st.w, st.h, 12, topCol, sideCol, '#232A32', 10);

      // Station top detail
      ctx.save();
      ctx.fillStyle = st.color;
      ctx.font = '800 11px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.label, scx, st.y + 16);

      if (st.kind === 'oven') {
        const glow = st.item?.startsWith('raw_') ? '#fb923c' : st.item?.startsWith('cooked_') ? '#fde047' : '#1e293b';
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(scx, scy + 8, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (st.kind === 'assembly') {
        const list = st.items ?? [];
        list.forEach((it, idx) => {
          ctx.fillStyle = ITEM_META[it].color;
          ctx.beginPath();
          ctx.arc(scx - 24 + idx * 16, scy + 10, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }

      if (st.item) {
        const meta = ITEM_META[st.item];
        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.roundRect(scx - 32, scy + 2, 64, 20, 6);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(meta.short, scx, scy + 12);
      }

      if (st.progress > 0 && st.progress < 1) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(scx - 28, st.y - 10, 56, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(scx - 27, st.y - 9, 54 * st.progress, 5);
      }
      ctx.restore();
    }

    // Waiter Cart
    if (this.cart.active) {
      drawCylinder25D(ctx, this.cart.x, this.cart.y, 24, 12, '#cbd5e1', '#475569');
      drawSoftShadow(ctx, this.cart.x, this.cart.y + 18, 22, 10, 0.25);
    }

    // Chefs sorted by Y
    const sorted = [...this.chefs].sort((a, b) => a.y - b.y);
    for (const c of sorted) {
      const prof = this.ctx.profiles[c.index];
      const carryMeta = c.holding ? ITEM_META[c.holding] : null;
      drawCharacter25D(ctx, {
        x: c.x,
        y: c.y,
        vx: c.vx,
        vy: c.vy,
        facingX: c.facingX,
        facingY: c.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        dashing: c.dashTimer > 0,
        stunned: c.slipTimer > 0,
        chefHat: true,
        carryLabel: carryMeta?.short,
        carryColor: carryMeta?.color,
        scale: 1.04,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const won = this.teamScore >= this.targetScore;
    const sorted = [...this.chefs].sort((a, b) => b.served - a.served || b.preps - a.preps);
    this.result = {
      winnerIndices: won ? this.chefs.map((c) => c.index) : [],
      isCoopWin: won,
      reason: won
        ? `Kitchen Cleared! ${this.teamScore} Pizzas Served!`
        : `Time Up! Served ${this.teamScore} / ${this.targetScore} Pizzas`,
      entries: sorted.map((c, idx) => ({
        playerIndex: c.index,
        roundScore: this.teamScore * 100 + c.served * 40 + c.preps * 10,
        alive: won,
        placement: idx + 1,
        statText: `${c.served} Served · ${c.preps} Preps`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      coopProgress: { score: this.teamScore, target: this.targetScore, label: 'Pizzas' },
      orders: this.orders.slice(0, 3),
      players: this.chefs.map((c) => ({
        index: c.index,
        label: this.ctx.profiles[c.index].color.label,
        hex: this.ctx.profiles[c.index].color.hex,
        alive: true,
        hp: 100,
        score: c.served,
        roundWins: this.ctx.roundWins[c.index] ?? 0,
        statusTag: c.holding ? ITEM_META[c.holding].short : `${c.served} Pies`,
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
