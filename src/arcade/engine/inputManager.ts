import { PlayerInputState } from '../types';

interface KeyMapping {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  act1: string[];
  act2: string[];
}

// Guaranteed zero-overlap keyboard bindings for 4 simultaneous players
const PLAYER_KEY_MAPS: KeyMapping[] = [
  {
    up: ['KeyW'],
    down: ['KeyS'],
    left: ['KeyA'],
    right: ['KeyD'],
    act1: ['KeyQ'],
    act2: ['KeyE'],
  },
  {
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    act1: ['Period', 'Enter'],
    act2: ['Slash', 'ShiftRight'],
  },
  {
    up: ['KeyI'],
    down: ['KeyK'],
    left: ['KeyJ'],
    right: ['KeyL'],
    act1: ['KeyU'],
    act2: ['KeyO'],
  },
  {
    up: ['KeyT', 'Numpad8'],
    down: ['KeyG', 'Numpad5'],
    left: ['KeyF', 'Numpad4'],
    right: ['KeyH', 'Numpad6'],
    act1: ['KeyR', 'Numpad7'],
    act2: ['KeyV', 'Numpad9'],
  },
];

export class InputManager {
  private keys = new Set<string>();
  private touchMove: { x: number; y: number }[] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private touchAct1 = [false, false, false, false];
  private touchAct2 = [false, false, false, false];
  private pulseAct1Until = [0, 0, 0, 0];
  private pulseAct2Until = [0, 0, 0, 0];
  private prevAct1 = [false, false, false, false];
  private prevAct2 = [false, false, false, false];

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
  };

  public setTouchMove(playerIdx: number, x: number, y: number): void {
    if (playerIdx >= 0 && playerIdx < 4) {
      this.touchMove[playerIdx].x = x;
      this.touchMove[playerIdx].y = y;
    }
  }

  public setTouchAction(playerIdx: number, btn: 1 | 2, held: boolean): void {
    if (playerIdx < 0 || playerIdx >= 4) return;
    if (btn === 1) this.touchAct1[playerIdx] = held;
    else this.touchAct2[playerIdx] = held;
  }

  public triggerTouchPulse(playerIdx: number, btn: 1 | 2, durationMs = 110): void {
    if (playerIdx < 0 || playerIdx >= 4) return;
    const until = performance.now() + durationMs;
    if (btn === 1) this.pulseAct1Until[playerIdx] = until;
    else this.pulseAct2Until[playerIdx] = until;
  }

  public clearAll(): void {
    this.keys.clear();
    for (let i = 0; i < 4; i++) {
      this.touchMove[i] = { x: 0, y: 0 };
      this.touchAct1[i] = false;
      this.touchAct2[i] = false;
      this.pulseAct1Until[i] = 0;
      this.pulseAct2Until[i] = 0;
      this.prevAct1[i] = false;
      this.prevAct2[i] = false;
    }
  }

  public sampleAll(): PlayerInputState[] {
    const now = performance.now();
    const out: PlayerInputState[] = [];
    for (let i = 0; i < 4; i++) {
      const m = PLAYER_KEY_MAPS[i];
      const hasAny = (list: string[]) => list.some((k) => this.keys.has(k));

      let mx = (hasAny(m.right) ? 1 : 0) - (hasAny(m.left) ? 1 : 0) + this.touchMove[i].x;
      let my = (hasAny(m.down) ? 1 : 0) - (hasAny(m.up) ? 1 : 0) + this.touchMove[i].y;
      const len = Math.hypot(mx, my);
      const deadzone = 0.06;
      if (len < deadzone) {
        mx = 0;
        my = 0;
      } else {
        const clamped = Math.min(1, (len - deadzone) / (1 - deadzone));
        mx = (mx / len) * clamped;
        my = (my / len) * clamped;
      }

      const a1Held = hasAny(m.act1) || this.touchAct1[i] || now < this.pulseAct1Until[i];
      const a2Held = hasAny(m.act2) || this.touchAct2[i] || now < this.pulseAct2Until[i];

      out.push({
        moveX: mx,
        moveY: my,
        action1Held: a1Held,
        action1Pressed: a1Held && !this.prevAct1[i],
        action2Held: a2Held,
        action2Pressed: a2Held && !this.prevAct2[i],
      });

      this.prevAct1[i] = a1Held;
      this.prevAct2[i] = a2Held;
    }
    return out;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
