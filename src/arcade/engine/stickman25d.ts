import { CharacterId } from '../types';

export interface StickmanDrawOptions {
  x: number;
  y: number;
  z?: number;
  r?: number;
  facing: number;
  speed: number;
  walkPhase: number;
  hex: string;
  darkHex: string;
  lightHex: string;
  characterId?: CharacterId;
  label?: string;
  actionTimer?: number; // > 0 means punch/kick/shove thrust
  hurtTimer?: number;
  invuln?: number;
  stunTimer?: number;
  hasCrown?: boolean;
  winterHat?: boolean;
  prop?: 'none' | 'bomb' | 'roller' | 'relic' | 'shield' | 'torch' | 'sword';
  elapsed: number;
  tilt?: number;
}

/**
 * Renders a vibrant overhead 3D-shaded articulated stickman (head, shoulders,
 * swinging arms/hands, pumping running shoes, expressive slanted eyes, headgear,
 * grounded elliptical drop shadow) — inspired by Stickman Party's signature top-down look.
 */
export function drawTopDownStickman(
  ctx: CanvasRenderingContext2D,
  opts: StickmanDrawOptions,
): void {
  const {
    x,
    y,
    z = 0,
    r = 18,
    facing,
    speed,
    walkPhase,
    hex,
    darkHex,
    lightHex,
    characterId = 'volt_knight',
    label,
    actionTimer = 0,
    hurtTimer = 0,
    invuln = 0,
    stunTimer = 0,
    hasCrown = false,
    winterHat = false,
    prop = 'none',
    elapsed,
    tilt = 0,
  } = opts;

  const isFlashing = invuln > 0 && Math.floor(elapsed * 18) % 2 === 0;
  const bodyHex = hurtTimer > 0 ? '#FFFFFF' : isFlashing ? '#F8FAFC' : hex;
  const shadeHex = hurtTimer > 0 ? '#CBD5E1' : darkHex;
  const hiHex = hurtTimer > 0 ? '#FFFFFF' : lightHex;

  // 1. Multi-layer soft ambient occlusion + directional shadow (grounds character in 3D!)
  const shadowScale = Math.max(0.42, 1 - z * 0.008);
  ctx.save();
  ctx.fillStyle = `rgba(6, 10, 18, ${Math.max(0.1, 0.22 - z * 0.003)})`;
  ctx.beginPath();
  ctx.ellipse(
    x + 5 + z * 0.16,
    y + 9 + z * 0.06,
    r * 1.12 * shadowScale,
    r * 0.8 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.fillStyle = `rgba(6, 10, 18, ${Math.max(0.14, 0.34 - z * 0.004)})`;
  ctx.beginPath();
  ctx.ellipse(
    x + 3 + z * 0.12,
    y + 6 + z * 0.05,
    r * 0.88 * shadowScale,
    r * 0.62 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  // Movement gait ratios
  const moveAmt = Math.min(1, speed / 140);
  const stride = Math.sin(walkPhase) * moveAmt;
  const armSwing = Math.sin(walkPhase + Math.PI) * moveAmt;
  const bob = Math.abs(Math.cos(walkPhase)) * 2.5 * moveAmt;
  const kickThrust = actionTimer > 0 ? Math.sin(Math.min(1, actionTimer * 4) * Math.PI) : 0;

  ctx.save();
  ctx.translate(x, y - z - bob);
  if (tilt !== 0) ctx.rotate(tilt);

  // Rotate local coordinate space so +X is forward facing direction
  ctx.rotate(facing);

  const outline = '#232A32';

  // 2. Pumping Feet / Shoes underneath body (clearly animated stride!)
  const footLen = r * 0.44;
  const footW = r * 0.31;
  const drawFoot = (side: -1 | 1, strideOffset: number, extraThrust = 0) => {
    const fx = strideOffset * r * 0.68 + extraThrust * r * 0.65;
    const fy = side * r * 0.44;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = shadeHex;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, footLen, footW, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp white sneaker toe highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(footLen * 0.28, -footW * 0.1, footLen * 0.32, footW * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawFoot(-1, -stride, 0);
  drawFoot(1, stride, kickThrust);

  // 3. Rounded torso / shoulder capsule (pseudo-3D shaded oval)
  const shoulderW = r * 0.64;
  const shoulderH = r * 0.92;
  ctx.fillStyle = shadeHex;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(-2, 0, shoulderW, shoulderH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const torsoGrad = ctx.createRadialGradient(-2, -r * 0.25, r * 0.1, -2, 0, shoulderH);
  torsoGrad.addColorStop(0, hiHex);
  torsoGrad.addColorStop(0.5, bodyHex);
  torsoGrad.addColorStop(1, shadeHex);
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.ellipse(-2, -1.5, shoulderW * 0.92, shoulderH * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Swinging Stickman Arms & Spherical Hands
  const drawArm = (side: -1 | 1, swing: number, punch: number) => {
    const baseX = -1;
    const baseY = side * r * 0.78;
    const reach = r * (0.58 + punch * 0.72) + swing * r * 0.38;
    const handX = baseX + reach;
    const handY = baseY + side * r * (0.24 - punch * 0.14);

    // Arm capsule
    ctx.strokeStyle = outline;
    ctx.lineWidth = r * 0.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    ctx.strokeStyle = bodyHex;
    ctx.lineWidth = r * 0.3;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Hand sphere
    ctx.fillStyle = hiHex;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(handX, handY, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  drawArm(-1, armSwing, actionTimer > 0 ? 0.35 : 0);
  drawArm(1, -armSwing, kickThrust);

  // 5. Optional Held Props in Front of Character
  if (prop === 'roller') {
    ctx.save();
    ctx.translate(r * 1.15, 0);
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = bodyHex;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-5, -r * 0.95, 11, r * 1.9, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-3, -r * 0.8, 3, r * 1.6);
    ctx.restore();
  } else if (prop === 'sword') {
    ctx.save();
    ctx.translate(r * 0.78, r * 0.52);
    ctx.rotate(-0.35 + kickThrust * 0.9);
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(r * 1.25, 0);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-3, -7, 5, 14);
    ctx.restore();
  } else if (prop === 'relic') {
    const glow = ctx.createRadialGradient(r * 0.95, 0, 1, r * 0.95, 0, 18);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.5, 'rgba(253,224,71,0.55)');
    glow.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(r * 0.95, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 0.95 + 8, 0);
    ctx.lineTo(r * 0.95, -7);
    ctx.lineTo(r * 0.95 - 8, 0);
    ctx.lineTo(r * 0.95, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'bomb') {
    ctx.save();
    ctx.translate(r * 0.95, 0);
    ctx.fillStyle = '#18181B';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(r * 0.35, -r * 0.35, 3 + Math.sin(elapsed * 28) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. Glossy 3D Clay Sphere Head (chunky Stickman Party proportions!)
  const headR = r * 0.74;
  const headX = 1.8;
  const headGrad = ctx.createRadialGradient(
    headX - headR * 0.32,
    -headR * 0.34,
    headR * 0.06,
    headX,
    0,
    headR * 1.04,
  );
  headGrad.addColorStop(0, '#FFFFFF');
  headGrad.addColorStop(0.22, hiHex);
  headGrad.addColorStop(0.58, bodyHex);
  headGrad.addColorStop(0.92, shadeHex);
  headGrad.addColorStop(1, outline);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(headX, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft glossy rim reflection
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.ellipse(headX - headR * 0.28, -headR * 0.38, headR * 0.36, headR * 0.18, -0.52, 0, Math.PI * 2);
  ctx.fill();

  // 7. Bold expressive slanted glowing white eyes (iconic Stickman Party look!)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  const eyeX = headX + headR * 0.44;
  const eyeSep = headR * 0.35;
  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.translate(eyeX, side * eyeSep);
    ctx.rotate(side * -0.44);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.24, -headR * 0.08 * side);
    ctx.quadraticCurveTo(0, -headR * 0.22 * side, headR * 0.28, 0);
    ctx.quadraticCurveTo(0, headR * 0.18 * side, -headR * 0.24, -headR * 0.08 * side);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // 8. Costumes / Headgear (winter bobble hats for Sundae Rink, character silhouettes elsewhere!)
  if (winterHat) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(headX - 3, 0, headR * 0.72, Math.PI * 0.42, Math.PI * 1.58);
    ctx.fill();
    ctx.stroke();

    // Cute knitted cuff rim
    ctx.fillStyle = shadeHex;
    ctx.beginPath();
    ctx.ellipse(headX - 2, 0, headR * 0.22, headR * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy bobble puff
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(headX - headR * 0.92, 0, headR * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (characterId === 'blaze_fox') {
    ctx.fillStyle = bodyHex;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(headX - 4, s * headR * 0.65);
      ctx.lineTo(headX - 10, s * headR * 1.15);
      ctx.lineTo(headX + 4, s * headR * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (characterId === 'shadow_ninja') {
    // Trailing headband ribbons
    const flutter = Math.sin(elapsed * 14 + x * 0.05) * 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(headX - headR * 0.7, -3);
    ctx.quadraticCurveTo(headX - headR * 1.4, -7 + flutter, headX - headR * 1.9, -2 + flutter);
    ctx.moveTo(headX - headR * 0.7, 3);
    ctx.quadraticCurveTo(headX - headR * 1.35, 8 + flutter, headX - headR * 1.75, 5 + flutter);
    ctx.stroke();
  } else if (characterId === 'nova_bot') {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX - headR * 0.2, 0);
    ctx.lineTo(headX - headR * 0.95, 0);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(headX - headR * 1.0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (characterId === 'astro_bear') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(headX, 0, headR * 1.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // 9. Stun Stars orbiting above head
  if (stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const sa = elapsed * 8 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(sa) * (r * 0.9);
      const sy = y - z - r * 0.95 + Math.sin(sa) * 5;
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 10. Floating Golden Crown above Leader
  if (hasCrown) {
    const cy = y - z - r * 1.38 - Math.sin(elapsed * 6) * 2.5;
    ctx.save();
    ctx.translate(x, cy);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 5);
    ctx.lineTo(-10, -5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(0, -7);
    ctx.lineTo(4, 0);
    ctx.lineTo(10, -5);
    ctx.lineTo(9, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 11. Subtle tiny label below character (optional, clean)
  if (label) {
    ctx.font = '800 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = 'rgba(9,13,20,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(label, x, y - z + r + 15);
    ctx.fillText(label, x, y - z + r + 15);
  }
}

/**
 * Draws a beveled, extruded 2.5D rectangular wall/block/crate casting a realistic
 * directional drop shadow — the exact trick behind Stickman Party's 2D-that-looks-3D mazes!
 */
export function drawExtrudedBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  topColor: string,
  frontColor: string,
  sideColor: string,
  bevelHighlight = 'rgba(255,255,255,0.28)',
  outline = '#232A32',
): void {
  // Soft directional ambient drop shadow (down-right)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x + depth * 0.55, y + depth * 0.9, w, h, 4);
  ctx.fill();

  // Extruded front southern face
  ctx.fillStyle = frontColor;
  ctx.beginPath();
  ctx.roundRect(x, y + depth * 0.45, w, h, 3);
  ctx.fill();

  // Extruded eastern side face strip
  ctx.fillStyle = sideColor;
  ctx.fillRect(x + w - 4, y + depth * 0.2, 4, h + depth * 0.25);

  // Elevated top cap face shifted upward by depth
  const ty = y - depth * 0.42;
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.roundRect(x, ty, w, h, 4);
  ctx.fill();

  // Crisp top-left specular bevel rim
  ctx.strokeStyle = bevelHighlight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 3, ty + h - 4);
  ctx.lineTo(x + 3, ty + 3);
  ctx.lineTo(x + w - 3, ty + 3);
  ctx.stroke();

  // Crisp bold-ink outer frame
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(x, ty, w, h, 4);
  ctx.stroke();
}

/**
 * Draws a chunky, glossy 3D ice cream scoop obstacle (yellow, blue, lime, or
 * chocolate-drip pink with rainbow sprinkles!) inspired by the Sundae Rink screenshot.
 */
export function drawIceCreamScoop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
  withChocolate = false,
): void {
  // Grounded icy shadow
  ctx.fillStyle = 'rgba(12, 74, 110, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 10, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bumpy scalloped lower scoop skirt
  ctx.fillStyle = darkHex;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (r * 0.65), y + 8 + Math.sin(a) * (r * 0.52), r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main dome gradient
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.2, lightHex);
  grad.addColorStop(0.68, baseHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Bold-ink cartoon scoop outline
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  if (withChocolate) {
    // Glossy scalloped chocolate drizzle cap
    ctx.fillStyle = '#5C2C16';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      const rad = i % 2 === 0 ? r * 0.88 : r * 0.68;
      const px = x + Math.cos(a) * rad;
      const py = y - 3 + Math.sin(a) * (rad * 0.86);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Chocolate glossy sheen
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y - r * 0.32, r * 0.36, r * 0.18, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Rainbow sprinkles!
    const sprinkleCols = ['#FDE047', '#38BDF8', '#4ADE80', '#FB7185', '#FFFFFF'];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399;
      const d = (0.18 + (i % 5) * 0.13) * r;
      const sx = x + Math.cos(a) * d;
      const sy = y - 3 + Math.sin(a) * d * 0.84;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + 0.8);
      ctx.fillStyle = sprinkleCols[i % sprinkleCols.length];
      ctx.beginPath();
      ctx.roundRect(-4.5, -1.8, 9, 3.6, 1.8);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Creamy swirl highlight arcs
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, r * 0.56, Math.PI * 1.1, Math.PI * 1.72);
    ctx.stroke();
  }
}

/**
 * Draws an embossed stone skull tile (for Lava Skull Floor) that glows red-hot
 * and fractures before plunging into molten lava.
 */
export function drawSkullTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  state: 'solid' | 'warn' | 'falling' | 'gone',
  progress: number, // 0..1 crack/fall intensity
): void {
  if (state === 'gone') return;

  const sinkOffset = state === 'falling' ? progress * 44 : 0;
  const scale = state === 'falling' ? Math.max(0.28, 1 - progress * 0.65) : 1;
  const shakeX = state === 'warn' ? Math.sin(progress * 58) * 2.5 : 0;
  const shakeY = state === 'warn' ? Math.cos(progress * 49) * 1.8 : 0;

  ctx.save();
  ctx.translate(x + w / 2 + shakeX, y + h / 2 + sinkOffset + shakeY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = state === 'falling' ? Math.max(0, 1 - progress * 0.9) : 1;

  const hw = w / 2 - 2;
  const hh = h / 2 - 2;

  // Extruded stone side cliff underneath
  ctx.fillStyle = state === 'warn' ? '#7F1D1D' : '#443528';
  ctx.beginPath();
  ctx.roundRect(-hw, -hh + 8, hw * 2, hh * 2, 5);
  ctx.fill();

  // Outer carved bold-ink border frame
  ctx.fillStyle = state === 'warn' ? '#F25041' : '#C9AE82';
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 6);
  ctx.fill();
  ctx.stroke();

  // Recessed inner hazard face (warm sandstone or glowing molten orange!)
  const innerColor =
    state === 'warn'
      ? `rgb(${215 + Math.round(progress * 40)}, ${60 - Math.round(progress * 25)}, 28)`
      : state === 'falling'
        ? '#991B1B'
        : '#B55B34';
  ctx.fillStyle = innerColor;
  ctx.beginPath();
  ctx.roundRect(-hw + 5, -hh + 5, (hw - 5) * 2, (hh - 5) * 2, 3);
  ctx.fill();

  // Embossed subtle skull emblem in center
  ctx.fillStyle = state === 'warn' ? 'rgba(255,237,213,0.72)' : 'rgba(69,26,3,0.42)';
  ctx.beginPath();
  ctx.arc(0, -3, Math.min(w, h) * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-Math.min(w, h) * 0.11, 2, Math.min(w, h) * 0.22, Math.min(w, h) * 0.12);
  // Eye sockets
  ctx.fillStyle = innerColor;
  ctx.beginPath();
  ctx.arc(-4.2, -3.5, 2.8, 0, Math.PI * 2);
  ctx.arc(4.2, -3.5, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Glowing warning cracks
  if (state === 'warn' && progress > 0.25) {
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, -hh + 8);
    ctx.lineTo(-4, -2);
    ctx.lineTo(8, 6);
    ctx.lineTo(hw - 6, hh - 8);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a cute top-down pine tree (for Sundae Rink outer winter landscape).
 */
export function drawPineTree(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(12, 74, 110, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 8, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  const layers = [
    { rad: r, col: '#14532D' },
    { rad: r * 0.78, col: '#15803D' },
    { rad: r * 0.56, col: '#22C55E' },
    { rad: r * 0.34, col: '#E0F2FE' },
  ];
  layers.forEach((l, idx) => {
    ctx.fillStyle = l.col;
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12 + idx * 0.3;
      const rad = i % 2 === 0 ? l.rad : l.rad * 0.74;
      const px = x + Math.cos(a) * rad;
      const py = y - idx * 3 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

/**
 * Draws a cute bobbing penguin spectator standing outside the ice rink.
 */
export function drawPenguinSpectator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsed: number,
  phase: number,
): void {
  const wobble = Math.sin(elapsed * 4 + phase) * 0.14;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wobble);
  ctx.fillStyle = 'rgba(12,74,110,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#232A32';
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(0, 2, 6.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Orange beak
  ctx.fillStyle = '#F5B422';
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-3.5, 5.5);
  ctx.lineTo(3.5, 5.5);
  ctx.lineTo(0, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#232A32';
  ctx.beginPath();
  ctx.arc(-3, -1, 1.6, 0, Math.PI * 2);
  ctx.arc(3, -1, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a crisp soccer ball with tumbling pentagon patches and grounded shadow.
 */
export function drawSoccerBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  r: number,
  spinAngle: number,
): void {
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x + 3 + z * 0.12, y + 5, r * Math.max(0.5, 1 - z * 0.01), r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  const dy = y - z;
  const grad = ctx.createRadialGradient(x - r * 0.3, dy - r * 0.32, r * 0.1, x, dy, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.75, '#F1F5F9');
  grad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, dy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(x, dy);
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(spinAngle);
  ctx.fillStyle = '#232A32';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const patternCache = new Map<string, CanvasPattern | null>();

/**
 * Generates and caches a subtle realistic surface noise/grain pattern
 * (turf blades, sandstone grit, wood flecks, frost crystal sparkles).
 */
export function getSurfaceGrainPattern(
  ctx: CanvasRenderingContext2D,
  kind: 'turf' | 'stone' | 'ice' | 'wood',
): CanvasPattern | null {
  if (patternCache.has(kind)) return patternCache.get(kind) ?? null;
  if (typeof document === 'undefined') return null;

  const size = kind === 'wood' ? 256 : 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const o = off.getContext('2d');
  if (!o) return null;

  let seed = kind === 'turf' ? 17 : kind === 'stone' ? 43 : kind === 'ice' ? 79 : 113;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (kind === 'turf') {
    // Velvety mowed turf blades — whisper subtle so pitch lines stay razor sharp
    for (let i = 0; i < 160; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      o.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.038)' : 'rgba(5,46,22,0.055)';
      o.lineWidth = 1;
      o.beginPath();
      o.moveTo(px, py);
      o.lineTo(px + (rnd() - 0.5) * 2, py - (3 + rnd() * 4));
      o.stroke();
    }
  } else if (kind === 'stone') {
    // Seamless wrapped soft sandstone tonal washes (ZERO square seams & ZERO dots!)
    const drawWrappedGrad = (px: number, py: number, rad: number, bright: boolean) => {
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const cx = px + ox;
          const cy = py + oy;
          if (cx + rad < 0 || cx - rad > size || cy + rad < 0 || cy - rad > size) continue;
          const g = o.createRadialGradient(cx, cy, 2, cx, cy, rad);
          g.addColorStop(0, bright ? 'rgba(255,245,230,0.045)' : 'rgba(60,25,10,0.048)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          o.fillStyle = g;
          o.beginPath();
          o.arc(cx, cy, rad, 0, Math.PI * 2);
          o.fill();
        }
      }
    };
    for (let i = 0; i < 16; i++) {
      drawWrappedGrad(rnd() * size, rnd() * size, 18 + rnd() * 22, rnd() > 0.5);
    }
  } else if (kind === 'ice') {
    for (let i = 0; i < 45; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      o.strokeStyle = 'rgba(255,255,255,0.09)';
      o.lineWidth = 1.1;
      o.beginPath();
      o.moveTo(px, py);
      o.lineTo(px + 10 + rnd() * 18, py - 3 + rnd() * 6);
      o.stroke();
    }
  } else {
    // Rich wide-plank warm walnut grain (gentle organic curves, subtle seams — NO zebra stripes!)
    const plankH = 64;
    for (let y = 0; y < size; y += plankH) {
      // Subtle alternating plank warmth
      o.fillStyle = (y / plankH) % 2 === 0 ? 'rgba(255,235,205,0.04)' : 'rgba(30,12,4,0.05)';
      o.fillRect(0, y, size, plankH);

      // Gentle flowing wood grain fibers
      for (let k = 0; k < 14; k++) {
        const yy = y + 4 + (k / 14) * (plankH - 8);
        const amp = 1.4 + rnd() * 2.2;
        const ph = rnd() * Math.PI * 2;
        o.strokeStyle = k % 3 === 0 ? 'rgba(255,230,190,0.05)' : 'rgba(38,16,5,0.075)';
        o.lineWidth = 1 + rnd() * 0.8;
        o.beginPath();
        o.moveTo(0, yy);
        o.bezierCurveTo(
          size * 0.33,
          yy + Math.sin(ph) * amp,
          size * 0.66,
          yy - Math.cos(ph) * amp,
          size,
          yy,
        );
        o.stroke();
      }

      // Soft plank seam
      o.fillStyle = 'rgba(22,10,3,0.22)';
      o.fillRect(0, y, size, 1.5);
      o.fillStyle = 'rgba(255,235,200,0.08)';
      o.fillRect(0, y + 1.5, size, 1);
    }
  }

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(kind, pat);
  return pat;
}

/**
 * Draws a rich multi-strand twisted braided hemp rope between two vertical points (y1..y2).
 */
export function drawBraidedRope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number,
  width = 13,
): void {
  const top = Math.min(y1, y2);
  const bot = Math.max(y1, y2);
  const len = bot - top;

  // Drop shadow on water/ground below
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = width + 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 6, top + 8);
  ctx.lineTo(x + 6, bot + 8);
  ctx.stroke();

  // Base dark hemp outline
  ctx.strokeStyle = '#5C3A16';
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bot);
  ctx.stroke();

  // Twisted diagonal hemp coils
  const step = 13;
  for (let y = top; y < bot - 2; y += step) {
    const h = Math.min(step + 2, bot - y);
    const g = ctx.createLinearGradient(x - width / 2, y, x + width / 2, y + h);
    g.addColorStop(0, '#8A5A2B');
    g.addColorStop(0.32, '#E5B976');
    g.addColorStop(0.65, '#C48D47');
    g.addColorStop(1, '#6E421B');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y, width, h, width * 0.42);
    ctx.fill();
    // Twist crease
    ctx.strokeStyle = 'rgba(69,34,10,0.52)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.45, y + h * 0.25);
    ctx.lineTo(x + width * 0.45, y + h * 0.78);
    ctx.stroke();
    // Top fiber specular glint
    ctx.strokeStyle = 'rgba(255,244,214,0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.22, y + 3);
    ctx.lineTo(x + width * 0.14, y + h * 0.55);
    ctx.stroke();
  }
  if (len < 1) return;
}

/**
 * Draws an expressive sculpted top-down cartoon-3D hand with sleeve cuff, wrist, palm,
 * 4 rounded fingers, opposable thumb, knuckles, and nail highlights (for Red Hands!).
 */
export function drawSculptedHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 'up' | 'down',
  sleeveHex: string,
  sleeveDark: string,
  scale = 1,
  badgeText?: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (dir === 'down') ctx.rotate(Math.PI);

  // Soft cast shadow onto table
  ctx.fillStyle = 'rgba(15,8,2,0.34)';
  ctx.beginPath();
  ctx.ellipse(6, 12, 42, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jacket Sleeve extending behind wrist toward table edge
  const sleeveGrad = ctx.createLinearGradient(-34, 40, 34, 40);
  sleeveGrad.addColorStop(0, sleeveDark);
  sleeveGrad.addColorStop(0.45, sleeveHex);
  sleeveGrad.addColorStop(1, sleeveDark);
  ctx.fillStyle = sleeveGrad;
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-34, 40, 68, 260, 12);
  ctx.fill();
  ctx.stroke();

  // Crisp white shirt cuff
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-30, 30, 60, 22, 6);
  ctx.fill();
  ctx.stroke();

  // Warm sculpted peach skin gradient
  const skin = ctx.createRadialGradient(-10, -8, 6, 0, 2, 48);
  skin.addColorStop(0, '#FFE4CC');
  skin.addColorStop(0.62, '#F7BD96');
  skin.addColorStop(1, '#D1875D');
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3.4;

  // Opposable Thumb
  ctx.beginPath();
  ctx.ellipse(-34, 4, 13, 24, -0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4 Individual Sculpted Fingers
  const fingers = [
    { fx: -22, fy: -32, fw: 10.5, fh: 24, rot: -0.08 },
    { fx: -6, fy: -39, fw: 11, fh: 27, rot: -0.02 },
    { fx: 11, fy: -36, fw: 10.5, fh: 25, rot: 0.04 },
    { fx: 25, fy: -26, fw: 9, fh: 20, rot: 0.14 },
  ];
  fingers.forEach((f) => {
    ctx.save();
    ctx.translate(f.fx, f.fy);
    ctx.rotate(f.rot);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, 0, f.fw, f.fh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle shiny fingernail
    ctx.fillStyle = 'rgba(255,245,238,0.65)';
    ctx.beginPath();
    ctx.ellipse(0, -f.fh * 0.56, f.fw * 0.52, f.fw * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Rounded main palm body
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.roundRect(-30, -24, 60, 60, 24);
  ctx.fill();
  ctx.stroke();

  // Soft knuckle highlights
  ctx.fillStyle = 'rgba(255,245,238,0.42)';
  ctx.beginPath();
  ctx.ellipse(-10, -14, 16, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Subtle curved crease lines across palm
  ctx.strokeStyle = 'rgba(130,65,30,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 6, 18, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();

  if (badgeText) {
    ctx.save();
    ctx.font = '900 13px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(15,8,2,0.85)';
    ctx.lineWidth = 4;
    const by = dir === 'up' ? y + 66 * scale : y - 62 * scale;
    ctx.strokeText(badgeText, x, by);
    ctx.fillText(badgeText, x, by);
    ctx.restore();
  }
}

/**
 * Draws a hyper-tactile tumbling canyon boulder with cracked rock facets and cast shadow.
 */
export function drawRealisticBoulder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spinAngle: number,
): void {
  // Grounded ambient occlusion shadow
  ctx.fillStyle = 'rgba(15, 10, 8, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.22, y + r * 0.3, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
  grad.addColorStop(0, '#D6D3D1');
  grad.addColorStop(0.42, '#78716C');
  grad.addColorStop(0.82, '#44403C');
  grad.addColorStop(1, '#292524');

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spinAngle);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    const rad = r * (i % 2 === 0 ? 1.0 : 0.89);
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rock strata cracks
  ctx.strokeStyle = 'rgba(28,25,23,0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.2);
  ctx.lineTo(0, r * 0.05);
  ctx.lineTo(r * 0.42, -r * 0.32);
  ctx.moveTo(0, r * 0.05);
  ctx.lineTo(-r * 0.1, r * 0.5);
  ctx.stroke();

  // Specular rim chip
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.36, r * 0.32, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a forged cast-iron cannonball with metallic rim shine and hot warning aura.
 */
export function drawCannonball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  elapsed: number,
  glowHot = false,
): void {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, r * 1.0, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  if (glowHot) {
    const aura = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.55);
    aura.addColorStop(0, 'rgba(249,115,22,0.55)');
    aura.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
  }

  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.08, x, y, r);
  grad.addColorStop(0, '#94A3B8');
  grad.addColorStop(0.28, '#334155');
  grad.addColorStop(0.8, '#0F172A');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.strokeStyle = glowHot ? '#F25041' : '#232A32';
  ctx.lineWidth = glowHot ? 3.2 : 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sharp metallic highlight
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.35, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Tiny fizzing spark if hot
  if (glowHot) {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(x + r * 0.52, y - r * 0.52, 2.5 + Math.sin(elapsed * 30) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws a crisp beveled glossy tennis/racket ball with white seam curve.
 */
export function drawTennisBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  r: number,
  spinAngle: number,
): void {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 3 + z * 0.12, y + 5, r * Math.max(0.5, 1 - z * 0.012), r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  const dy = y - z;
  const grad = ctx.createRadialGradient(x - r * 0.3, dy - r * 0.3, r * 0.1, x, dy, r);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.55, '#BEF264');
  grad.addColorStop(1, '#65A30D');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(x, dy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(x, dy);
  ctx.rotate(spinAngle);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(-r * 0.65, 0, r * 0.62, -0.9, 0.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.65, 0, r * 0.62, Math.PI - 0.9, Math.PI + 0.9);
  ctx.stroke();
  ctx.restore();
}

export interface WallRect2D {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Resolves a circle (x, y, r) against an axis-aligned rectangle using nearest-edge fallback
 * so actors never stick inside or clip through wall corners even when centered inside.
 */
export function resolveCircleAABB(
  x: number,
  y: number,
  r: number,
  rect: WallRect2D,
): { hit: boolean; x: number; y: number; nx: number; ny: number } {
  const cx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(y, rect.y + rect.h));
  const dx = x - cx;
  const dy = y - cy;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { hit: false, x, y, nx: 0, ny: 0 };
  }

  if (distSq > 0.0001) {
    const d = Math.sqrt(distSq);
    const nx = dx / d;
    const ny = dy / d;
    return { hit: true, x: cx + nx * r, y: cy + ny * r, nx, ny };
  }

  // Center lies inside rectangle: push out through nearest face
  const dL = x - rect.x;
  const dR = rect.x + rect.w - x;
  const dT = y - rect.y;
  const dB = rect.y + rect.h - y;
  const minD = Math.min(dL, dR, dT, dB);
  if (minD === dL) return { hit: true, x: rect.x - r, y, nx: -1, ny: 0 };
  if (minD === dR) return { hit: true, x: rect.x + rect.w + r, y, nx: 1, ny: 0 };
  if (minD === dT) return { hit: true, x, y: rect.y - r, nx: 0, ny: -1 };
  return { hit: true, x, y: rect.y + rect.h + r, nx: 0, ny: 1 };
}

/**
 * Reflects a moving circle (x, y, vx, vy, r) off an AABB using the true contact normal,
 * pushing it cleanly outside the wall so projectiles never tunnel or bounce sideways through walls.
 */
export function bounceCircleAABB(
  x: number,
  y: number,
  vx: number,
  vy: number,
  r: number,
  rect: WallRect2D,
): { hit: boolean; x: number; y: number; vx: number; vy: number; hitX: number; hitY: number } {
  const res = resolveCircleAABB(x, y, r, rect);
  if (!res.hit) return { hit: false, x, y, vx, vy, hitX: x, hitY: y };

  const dot = vx * res.nx + vy * res.ny;
  let nvx = vx;
  let nvy = vy;
  if (dot < 0) {
    nvx = vx - 2 * dot * res.nx;
    nvy = vy - 2 * dot * res.ny;
  } else {
    // Fallback if grazing/inside
    if (Math.abs(res.nx) > Math.abs(res.ny)) nvx = res.nx * Math.abs(vx);
    else nvy = res.ny * Math.abs(vy);
  }
  return {
    hit: true,
    x: res.x,
    y: res.y,
    vx: nvx,
    vy: nvy,
    hitX: res.x - res.nx * r,
    hitY: res.y - res.ny * r,
  };
}

/**
 * Computes distance from ray origin (ox, oy) along unit direction (dx, dy) to the nearest
 * wall rect or arena border within maxDist. Used to clamp gun barrels and muzzle fire bursts.
 */
export function raycastWalls(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  rects: WallRect2D[],
  bounds?: WallRect2D,
): { dist: number; blocked: boolean; hitX: number; hitY: number; nx: number; ny: number } {
  let bestDist = maxDist;
  let blocked = false;
  let nx = -dx;
  let ny = -dy;

  const testSlab = (tMinRect: number, tMaxRect: number, tnx: number, tny: number) => {
    if (tMinRect >= 0 && tMinRect < bestDist && tMinRect <= tMaxRect) {
      bestDist = tMinRect;
      blocked = true;
      nx = tnx;
      ny = tny;
    }
  };

  for (const r of rects) {
    let tmin = -Infinity;
    let tmax = Infinity;
    let cnx = 0;
    let cny = 0;

    if (Math.abs(dx) < 1e-6) {
      if (ox < r.x || ox > r.x + r.w) continue;
    } else {
      const tx1 = (r.x - ox) / dx;
      const tx2 = (r.x + r.w - ox) / dx;
      const tNear = Math.min(tx1, tx2);
      const tFar = Math.max(tx1, tx2);
      if (tNear > tmin) {
        tmin = tNear;
        cnx = tx1 < tx2 ? -1 : 1;
        cny = 0;
      }
      tmax = Math.min(tmax, tFar);
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < r.y || oy > r.y + r.h) continue;
    } else {
      const ty1 = (r.y - oy) / dy;
      const ty2 = (r.y + r.h - oy) / dy;
      const tNear = Math.min(ty1, ty2);
      const tFar = Math.max(ty1, ty2);
      if (tNear > tmin) {
        tmin = tNear;
        cnx = 0;
        cny = ty1 < ty2 ? -1 : 1;
      }
      tmax = Math.min(tmax, tFar);
    }

    testSlab(tmin, tmax, cnx, cny);
  }

  if (bounds) {
    if (dx < -1e-6) testSlab((bounds.x - ox) / dx, Infinity, 1, 0);
    if (dx > 1e-6) testSlab((bounds.x + bounds.w - ox) / dx, Infinity, -1, 0);
    if (dy < -1e-6) testSlab((bounds.y - oy) / dy, Infinity, 0, 1);
    if (dy > 1e-6) testSlab((bounds.y + bounds.h - oy) / dy, Infinity, 0, -1);
  }

  return {
    dist: Math.max(0, bestDist),
    blocked,
    hitX: ox + dx * Math.max(0, bestDist),
    hitY: oy + dy * Math.max(0, bestDist),
    nx,
    ny,
  };
}

