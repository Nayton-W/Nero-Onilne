import { useEffect, useRef } from "react";

/* ============================================================
   Nero Online — animação 2.5D articulada em canvas.
   Nada de imagem parada tremendo: cada personagem é um
   esqueleto com juntas (cabeça, tronco, braços, pernas, arma,
   capa, cabelo, asas, cauda, mandíbula) desenhado quadro a
   quadro com volume sombreado estilo render 3D, pés/patas no
   chão e sombra de contato. Estados: idle respirando, andar
   com ciclo real de pernas/braços, atacar com arco da arma,
   lançar skill com gesto, receber dano com recuo, morrer
   caindo e vitória.
   ============================================================ */

export type Pose = "idle" | "walk" | "attack" | "cast" | "hurt" | "die" | "victory";
export type FigureKind = "hero" | "heroFoot" | "sylph" | "mob" | "guardian" | "troop" | "mount";

export interface Palette {
 cloth: string;
 clothDark: string;
 hair: string;
 accent: string;
 aura: string;
 style?: string; // acessório da skin: ninja, pirata, rei, demonio, elfo, mecha, vampiro, anjo, cyber, samurai
}

/** Visual do equipamento equipado: muda arma, armadura, elmo e asas no corpo. */
export interface GearVisual {
 weaponTier: number;   // 0 comum .. 3 lendário
 weaponColor: string;
 armorTier: number;
 armorColor: string;
 helmetTier: number;   // -1 sem elmo, 0 raro, 1 lendário
 wingsTier: number;    // -1 sem asas, 0 raro, 1 lendário
 setTier: number;      // peças do mesmo set (0..6)
 weaponStyle?: string; // katana, foice, machado, martelo, lanca, garras, besta, kunai, orbe, cristal, livro, dupla
 armorStyle?: string;  // placas, manto, couro, cristal, sombrio, dourado
 wingsStyle?: string;  // pena, morcego, cristal, fogo, raio, dourada
 wingsColor?: string;
 previewWingsOnly?: boolean; // prévia de skin: só as asas, sem placas da armadura
}
type Rider = { pal: Palette; weapon: WeaponKind; gear?: GearVisual } | null;

const POSE_MS: Record<Pose, number> = {
 idle: 0, walk: 0, victory: 0, attack: 640, cast: 860, hurt: 520, die: 1150,
};

type Ctx = CanvasRenderingContext2D;

/* ---------- utilidades de cor e desenho com volume ---------- */

function shade(hex: string, amt: number): string {
 const n = hex.replace("#", "");
 const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
 const r = Math.max(0, Math.min(255, (num >> 16) + amt));
 const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
 const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
 return `rgb(${r},${g},${b})`;
}
function alpha(hex: string, a: number): string {
 const n = hex.replace("#", "");
 const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
 return `rgba(${num >> 16},${(num >> 8) & 0xff},${num & 0xff},${a})`;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Curva do golpe: recua (windup), corta rápido, recupera. -1..1 */
function swingCurve(p: number): number {
 if (p < 0.34) return -smooth(p / 0.34);
 if (p < 0.58) return lerp(-1, 1, smooth((p - 0.34) / 0.24));
 return lerp(1, 0, smooth((p - 0.58) / 0.42));
}

/** Segmento cilíndrico sombreado (volume 3D): contorno, gradiente e brilho. */
function seg(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, color: string) {
 const dx = x2 - x1, dy = y2 - y1;
 const len = Math.hypot(dx, dy) || 1;
 const nx = (-dy / len) * w * 0.5, ny = (dx / len) * w * 0.5;
 ctx.lineCap = "round";
 if (w >= 7) {
  ctx.strokeStyle = "rgba(6,3,18,0.62)";
  ctx.lineWidth = w + 3.4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
 }
 const g = ctx.createLinearGradient(x1 + nx, y1 + ny, x1 - nx, y1 - ny);
 g.addColorStop(0, shade(color, -72));
 g.addColorStop(0.28, shade(color, 58));
 g.addColorStop(0.55, shade(color, 14));
 g.addColorStop(0.82, color);
 g.addColorStop(1, shade(color, -80));
 ctx.strokeStyle = g;
 ctx.lineWidth = w;
 ctx.beginPath();
 ctx.moveTo(x1, y1);
 ctx.lineTo(x2, y2);
 ctx.stroke();
 if (w >= 9) {
  // faixa de luz especular ao longo do membro (render 3D)
  const hx = (-dy / len) * w * 0.2, hy = (dx / len) * w * 0.2;
  ctx.strokeStyle = "rgba(255,248,255,0.34)";
  ctx.lineWidth = Math.max(2, w * 0.2);
  ctx.beginPath();
  ctx.moveTo(x1 - hx, y1 - hy);
  ctx.lineTo(x2 - hx, y2 - hy);
  ctx.stroke();
  // luz de borda violeta do cenário dark
  ctx.strokeStyle = "rgba(192,132,252,0.4)";
  ctx.lineWidth = Math.max(1.6, w * 0.1);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * 0.82, y1 + ny * 0.82);
  ctx.lineTo(x2 + nx * 0.82, y2 + ny * 0.82);
  ctx.stroke();
 }
}

/** Membro afunilado com músculo: forma curva, não cilindro reto. */
function limb(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, color: string, bulge = 0.32) {
 const dx = x2 - x1, dy = y2 - y1;
 const len = Math.hypot(dx, dy) || 1;
 const ux = dx / len, uy = dy / len;
 const nx = -uy, ny = ux;
 const mx = x1 + dx * bulge, my = y1 + dy * bulge;
 const mw = (w1 + (w2 - w1) * bulge) * 1.22;
 const pts: [number, number][] = [
  [x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5],
  [mx + nx * mw * 0.5, my + ny * mw * 0.5],
  [x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5],
  [x2 + ux * w2 * 0.42, y2 + uy * w2 * 0.42],
  [x2 - nx * w2 * 0.5, y2 - ny * w2 * 0.5],
  [mx - nx * mw * 0.42, my - ny * mw * 0.42],
  [x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5],
  [x1 - ux * w1 * 0.4, y1 - uy * w1 * 0.4],
 ];
 ctx.beginPath();
 ctx.moveTo(pts[0]![0], pts[0]![1]);
 for (let i = 1; i < pts.length; i++) {
  const cur = pts[i]!, prev = pts[i - 1]!;
  ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + cur[0]) / 2, (prev[1] + cur[1]) / 2);
 }
 ctx.closePath();
 const g = ctx.createLinearGradient(x1 + nx * w1 * 0.6, y1 + ny * w1 * 0.6, x1 - nx * w1 * 0.6, y1 - ny * w1 * 0.6);
 g.addColorStop(0, shade(color, -78));
 g.addColorStop(0.3, shade(color, 62));
 g.addColorStop(0.58, shade(color, 12));
 g.addColorStop(1, shade(color, -84));
 ctx.fillStyle = g;
 ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.6)";
 ctx.lineWidth = 2;
 ctx.stroke();
 // especular
 ctx.strokeStyle = "rgba(255,248,255,0.36)";
 ctx.lineWidth = Math.max(2, w1 * 0.16);
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(x1 - nx * w1 * 0.18, y1 - ny * w1 * 0.18);
 ctx.quadraticCurveTo(mx - nx * mw * 0.2, my - ny * mw * 0.2, x2 - nx * w2 * 0.16, y2 - ny * w2 * 0.16);
 ctx.stroke();
}

/** Polígono com gradiente de luz (cima-esquerda) e borda rim. */
function poly(ctx: Ctx, pts: [number, number][], color: string, rim = true) {
 let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
 for (const [x, y] of pts) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
 const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
 g.addColorStop(0, shade(color, 66));
 g.addColorStop(0.38, shade(color, 16));
 g.addColorStop(0.72, color);
 g.addColorStop(1, shade(color, -78));
 ctx.fillStyle = g;
 ctx.beginPath();
 pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
 ctx.closePath();
 ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.58)";
 ctx.lineWidth = 2.1;
 ctx.stroke();
 if (rim) {
  ctx.strokeStyle = "rgba(233,213,255,0.42)";
  ctx.lineWidth = 1.3;
  ctx.stroke();
 }
}

function ball(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, rot = 0) {
 const g = ctx.createRadialGradient(x - rx * 0.42, y - ry * 0.48, rx * 0.12, x, y, rx * 1.3);
 g.addColorStop(0, shade(color, 78));
 g.addColorStop(0.42, shade(color, 18));
 g.addColorStop(0.74, color);
 g.addColorStop(1, shade(color, -82));
 ctx.fillStyle = g;
 ctx.beginPath();
 ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
 ctx.fill();
 if (rx > 9) {
  ctx.strokeStyle = "rgba(6,3,18,0.5)";
  ctx.lineWidth = 1.9;
  ctx.stroke();
  // especular + luz de borda inferior (bounce do chão)
  ctx.fillStyle = "rgba(255,250,255,0.4)";
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.38, y - ry * 0.46, rx * 0.3, ry * 0.18, rot - 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(192,132,252,0.34)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.96, ry * 0.96, rot, Math.PI * 0.25, Math.PI * 0.85);
  ctx.stroke();
 }
}

function groundShadow(ctx: Ctx, x: number, y: number, w: number, strength = 0.55) {
 const g = ctx.createRadialGradient(x, y, 4, x, y, w);
 g.addColorStop(0, `rgba(0,0,0,${strength})`);
 g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.45})`);
 g.addColorStop(1, "rgba(0,0,0,0)");
 ctx.fillStyle = g;
 ctx.beginPath();
 ctx.ellipse(x, y, w, w * 0.16, 0, 0, Math.PI * 2);
 ctx.fill();
}

function glowDot(ctx: Ctx, x: number, y: number, r: number, color: string, a = 1) {
 const g = ctx.createRadialGradient(x, y, 0, x, y, r);
 g.addColorStop(0, alpha(color, a));
 g.addColorStop(0.4, alpha(color, a * 0.55));
 g.addColorStop(1, alpha(color, 0));
 ctx.fillStyle = g;
 ctx.beginPath();
 ctx.arc(x, y, r, 0, Math.PI * 2);
 ctx.fill();
}

/* ---------- peças articuladas compartilhadas ---------- */

/** Capa fluindo para trás (-x) com ondas; flare abre a capa. */
function cape(ctx: Ctx, nx: number, ny: number, len: number, wid: number, t: number, color: string, accent: string, flare = 0, flow = 1) {
 const sway = Math.sin(t * 2.6) * 7 * flow;
 const sway2 = Math.sin(t * 2.6 - 1.1) * 13 * flow;
 const tipX = nx - len * (0.52 + flare * 0.25) + sway2;
 const tipY = ny + len * (0.92 - flare * 0.18);
 const midX = nx - len * 0.42 + sway;
 const midY = ny + len * 0.52;
 for (const [off, col, a] of [[0, shade(color, -34), 1], [7, color, 1]] as [number, string, number][]) {
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(nx - 4, ny - 2);
  ctx.quadraticCurveTo(midX + off, midY, tipX + off, tipY);
  ctx.quadraticCurveTo(tipX + wid * 0.55 + off, tipY - len * 0.1, nx + wid * 0.42, ny + len * 0.34);
  ctx.quadraticCurveTo(nx + wid * 0.2, ny + len * 0.1, nx + 6, ny - 4);
  ctx.closePath();
  const g = ctx.createLinearGradient(nx, ny, tipX, tipY);
  g.addColorStop(0, shade(col, 30));
  g.addColorStop(1, shade(col, -55));
  ctx.fillStyle = g;
  ctx.fill();
 }
 ctx.globalAlpha = 1;
 ctx.strokeStyle = alpha(accent, 0.75);
 ctx.lineWidth = 2.4;
 ctx.beginPath();
 ctx.moveTo(nx - 4, ny - 2);
 ctx.quadraticCurveTo(midX + 7, midY, tipX + 7, tipY);
 ctx.stroke();
}

/** Asa de penas em camadas; flap 0..1 abre/bate. dir=-1 para trás. */
function featherWing(ctx: Ctx, ox: number, oy: number, size: number, flap: number, color: string, accent: string, dir = -1) {
 const lift = lerp(0.25, -0.55, flap);
 for (let row = 0; row < 3; row++) {
  const feathers = 6 - row;
  for (let i = 0; i < feathers; i++) {
   const k = i / Math.max(1, feathers - 1);
   const ang = lift + k * 1.15 + row * 0.16;
   const len = size * (1 - row * 0.24) * (0.72 + Math.sin(k * Math.PI) * 0.42);
   const bx = ox + dir * Math.cos(ang) * size * 0.16 * row;
   const by = oy + Math.sin(ang) * size * 0.1 + row * size * 0.09;
   const tx = bx + dir * Math.cos(ang) * len;
   const ty = by + Math.sin(ang) * len * 0.92;
   const mx = (bx + tx) / 2 + dir * size * 0.05;
   const my = (by + ty) / 2 - size * 0.07;
   ctx.beginPath();
   ctx.moveTo(bx, by);
   ctx.quadraticCurveTo(mx, my, tx, ty);
   ctx.quadraticCurveTo(mx + dir * size * 0.03, my + size * 0.1, bx + dir * 4, by + size * 0.07);
   ctx.closePath();
   const g = ctx.createLinearGradient(bx, by, tx, ty);
   const base = row === 0 ? color : shade(color, row * 16);
   g.addColorStop(0, shade(base, 34));
   g.addColorStop(1, shade(base, -48));
   ctx.fillStyle = g;
   ctx.fill();
   ctx.strokeStyle = alpha(accent, 0.35);
   ctx.lineWidth = 1.1;
   ctx.stroke();
  }
 }
 ball(ctx, ox, oy, size * 0.14, size * 0.11, shade(color, 18));
}

/** Asa de dragão: membrana com dedos ósseos. */
function dragonWing(ctx: Ctx, ox: number, oy: number, size: number, flap: number, color: string, accent: string) {
 const lift = lerp(0.32, -0.62, flap);
 const elbowX = ox - Math.cos(lift) * size * 0.52;
 const elbowY = oy + Math.sin(lift) * size * 0.52 - size * 0.34;
 const tipX = elbowX - Math.cos(lift + 0.5) * size * 0.72;
 const tipY = elbowY + Math.sin(lift + 0.5) * size * 0.5 - size * 0.12;
 const fingers: [number, number][] = [];
 for (let i = 0; i < 4; i++) {
  const k = i / 3;
  fingers.push([
   lerp(tipX, ox - size * 0.18, k * 0.85),
   lerp(tipY, oy + size * 0.42, Math.pow(k, 1.4)),
  ]);
 }
 ctx.beginPath();
 ctx.moveTo(ox, oy);
 ctx.quadraticCurveTo(elbowX, elbowY - size * 0.1, tipX, tipY);
 for (let i = 0; i < fingers.length; i++) {
  const f = fingers[i]!;
  const prev = i === 0 ? [tipX, tipY] as [number, number] : fingers[i - 1]!;
  ctx.quadraticCurveTo((prev[0] + f[0]) / 2, Math.max(prev[1], f[1]) - size * 0.13, f[0], f[1]);
 }
 ctx.quadraticCurveTo(ox - size * 0.1, oy + size * 0.3, ox, oy);
 ctx.closePath();
 const g = ctx.createLinearGradient(ox, oy - size * 0.6, ox - size, oy + size * 0.4);
 g.addColorStop(0, shade(color, 38));
 g.addColorStop(0.5, color);
 g.addColorStop(1, shade(color, -58));
 ctx.fillStyle = g;
 ctx.globalAlpha = 0.96;
 ctx.fill();
 ctx.globalAlpha = 1;
 ctx.strokeStyle = alpha(accent, 0.5);
 ctx.lineWidth = 1.6;
 ctx.stroke();
 seg(ctx, ox, oy, elbowX, elbowY, size * 0.075, shade(color, -6));
 seg(ctx, elbowX, elbowY, tipX, tipY, size * 0.05, shade(color, -6));
 for (const f of fingers) seg(ctx, elbowX, elbowY, f[0], f[1], size * 0.03, shade(color, 26));
 // garra no cotovelo da asa
 poly(ctx, [[elbowX, elbowY], [elbowX - size * 0.05, elbowY - size * 0.16], [elbowX + size * 0.06, elbowY - size * 0.03]], "#e8e2d2");
}

/** Asa de cristais/lâminas de energia: cacos longos flutuando em leque. */
function crystalWing(ctx: Ctx, ox: number, oy: number, size: number, flap: number, color: string, accent: string) {
 const lift = lerp(0.3, -0.7, flap);
 for (let i = 0; i < 6; i++) {
  const k = i / 5;
  const ang = lift + k * 1.25;
  const len = size * (0.62 + Math.sin(k * Math.PI) * 0.5);
  const gap = size * 0.1;
  const bx = ox - Math.cos(ang) * gap, by = oy + Math.sin(ang) * gap + i * size * 0.02;
  const tx = bx - Math.cos(ang) * len, ty = by + Math.sin(ang) * len * 0.92;
  const px = -Math.sin(ang), py = -Math.cos(ang);
  const wdt = size * 0.075 * (1 - k * 0.35);
  glowDot(ctx, (bx + tx) / 2, (by + ty) / 2, len * 0.3, color, 0.3);
  poly(ctx, [
   [bx + px * wdt, by + py * wdt],
   [bx - Math.cos(ang) * len * 0.55 + px * wdt * 0.7, by + Math.sin(ang) * len * 0.5 + py * wdt * 0.7],
   [tx, ty],
   [bx - Math.cos(ang) * len * 0.55 - px * wdt * 0.7, by + Math.sin(ang) * len * 0.5 - py * wdt * 0.7],
   [bx - px * wdt, by - py * wdt],
  ], shade(color, 20 - i * 10));
  ctx.strokeStyle = alpha("#ffffff", 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
 }
 ball(ctx, ox, oy, size * 0.11, size * 0.09, shade(color, 30));
 glowDot(ctx, ox, oy, size * 0.24, accent, 0.7);
}

/** Asa equipada conforme o tipo escolhido (pena, morcego, cristal, fogo, raio, dourada). */
function equippedWings(ctx: Ctx, ox: number, oy: number, size: number, flap: number, gear: GearVisual) {
 const col = gear.wingsColor ?? shade(gear.armorColor, -10);
 const acc = gear.weaponColor;
 switch (gear.wingsStyle) {
  case "morcego":
   dragonWing(ctx, ox, oy, size * 1.02, flap, col, acc);
   return;
  case "cristal":
   crystalWing(ctx, ox, oy, size, flap, col, acc);
   crystalWing(ctx, ox + 6, oy + size * 0.1, size * 0.72, Math.max(0, flap - 0.16), shade(col, -34), acc);
   return;
  case "raio":
   crystalWing(ctx, ox, oy, size * 0.96, flap, col, "#ffffff");
   return;
  case "fogo":
   glowDot(ctx, ox - size * 0.42, oy - size * 0.1, size * 0.72, "#ff5a00", 0.42);
   featherWing(ctx, ox, oy, size, flap, col, "#ffb020");
   featherWing(ctx, ox + 6, oy + size * 0.09, size * 0.74, Math.max(0, flap - 0.18), shade(col, -30), "#ff5a00");
   return;
  case "dourada":
   glowDot(ctx, ox - size * 0.4, oy - size * 0.12, size * 0.78, "#ffc93c", 0.45);
   featherWing(ctx, ox, oy, size * 1.06, flap, col, "#ffe9a8");
   featherWing(ctx, ox + 6, oy + size * 0.1, size * 0.8, Math.max(0, flap - 0.18), shade(col, -26), "#ffc93c");
   return;
  default: /* pena */
   featherWing(ctx, ox, oy, size, flap, col, acc);
   featherWing(ctx, ox + 6, oy + size * 0.09, size * 0.76, Math.max(0, flap - 0.18), shade(col, -34), acc);
 }
}

/** Lâmina com brilho; ang em radianos (0 = para a frente/+x). */
function blade(ctx: Ctx, hx: number, hy: number, ang: number, len: number, glow: string, wid = 9, dark = false) {
 const tx = hx + Math.cos(ang) * len;
 const ty = hy + Math.sin(ang) * len;
 const px = -Math.sin(ang), py = Math.cos(ang);
 glowDot(ctx, (hx + tx) / 2, (hy + ty) / 2, len * 0.42, glow, 0.34);
 poly(ctx, [
  [hx + px * wid * 0.5, hy + py * wid * 0.5],
  [hx + Math.cos(ang) * len * 0.82 + px * wid * 0.34, hy + Math.sin(ang) * len * 0.82 + py * wid * 0.34],
  [tx, ty],
  [hx + Math.cos(ang) * len * 0.82 - px * wid * 0.34, hy + Math.sin(ang) * len * 0.82 - py * wid * 0.34],
  [hx - px * wid * 0.5, hy - py * wid * 0.5],
 ], dark ? "#2a2438" : "#cfd8f2");
 ctx.strokeStyle = alpha(glow, 0.95);
 ctx.lineWidth = 2.6;
 ctx.beginPath();
 ctx.moveTo(hx, hy);
 ctx.lineTo(tx, ty);
 ctx.stroke();
 // guarda + cabo
 seg(ctx, hx + px * wid * 1.15, hy + py * wid * 1.15, hx - px * wid * 1.15, hy - py * wid * 1.15, 5, "#c9a227");
 seg(ctx, hx - Math.cos(ang) * 16, hy - Math.sin(ang) * 16, hx, hy, 7, "#241a12");
 ball(ctx, hx - Math.cos(ang) * 19, hy - Math.sin(ang) * 19, 5, 5, glow);
}

/** Arco do corte (swoosh) durante o ataque. */
function swoosh(ctx: Ctx, cx: number, cy: number, r: number, a0: number, a1: number, color: string, strength: number) {
 if (strength <= 0.02) return;
 const g = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
 g.addColorStop(0, alpha(color, 0));
 g.addColorStop(0.75, alpha(color, 0.5 * strength));
 g.addColorStop(1, alpha(color, 0));
 ctx.fillStyle = g;
 ctx.beginPath();
 ctx.moveTo(cx, cy);
 ctx.arc(cx, cy, r, a0, a1);
 ctx.closePath();
 ctx.fill();
 ctx.strokeStyle = alpha("#ffffff", 0.75 * strength);
 ctx.lineWidth = 3;
 ctx.beginPath();
 ctx.arc(cx, cy, r * 0.94, a0, a1);
 ctx.stroke();
}

/** Partículas orbitando um ponto (cast / aura). */
function orbitParticles(ctx: Ctx, cx: number, cy: number, r: number, t: number, color: string, n = 9, rise = 0) {
 for (let i = 0; i < n; i++) {
  const a = t * 3.4 + (i / n) * Math.PI * 2;
  const rr = r * (0.75 + 0.3 * Math.sin(t * 5 + i * 1.7));
  const x = cx + Math.cos(a) * rr;
  const y = cy + Math.sin(a) * rr * 0.62 - rise * ((t * 0.7 + i / n) % 1);
  glowDot(ctx, x, y, 9, color, 0.85);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 2.1, 0, Math.PI * 2);
  ctx.fill();
 }
}

/* ---------- humanoide articulado (herói, chefões, tropas...) ---------- */

type HeadKind = "nero" | "goblin" | "orc" | "skull" | "demon" | "god" | "helm";
type WeaponKind = "sword" | "greatsword" | "staff" | "bow" | "daggers" | "axe" | "spear" | "halberd" | "none";

interface HumanoidOpts {
 x: number; ground: number; s: number; bulk: number;
 pal: Palette; skin: string;
 pose: Pose; t: number; p: number;
 head: HeadKind; weapon: WeaponKind; shield?: boolean;
 wings?: "feather" | "demon" | "none"; wingColor?: string;
 capeColor?: string | null; glasses?: boolean; halo?: boolean; lava?: boolean;
 godGlow?: boolean; gear?: GearVisual; street?: boolean; anime?: boolean;
}

function drawHumanoid(ctx: Ctx, o: HumanoidOpts) {
 const { t, pose, p, s } = o;
 const bulk = o.bulk;
 const thigh = (o.anime ? 82 : 74) * s, shin = (o.anime ? 80 : 72) * s;
 const torsoLen = (o.anime ? 86 : 90) * s;
 const upper = (o.anime ? 58 : 54) * s, fore = (o.anime ? 54 : 50) * s;

 /* --- parâmetros do estado --- */
 let lean = 0.04;               // inclinação do tronco (rad, + frente)
 let hipShiftX = 0, bobY = 0;
 let thighF = 0.22, thighB = -0.2, kneeF = 0.16, kneeB = 0.22;
 let armF = 0.35, elbowF = 0.7; // braço da arma (ângulo do ombro, dobra do cotovelo)
 let armB = -0.3, elbowB = 0.55;
 let weaponAng = -0.55;           // ângulo da arma (0 frente, - cima)
 let headTilt = 0;
 let capeFlare = 0, capeFlow = 1;
 let wingFlap = 0.5 + Math.sin(t * 2.1) * 0.22;
 let flash = 0;
 let fall = 0;                  // 0..1 queda da morte
 let castOrb = 0;

 if (pose === "idle") {
  const br = Math.sin(t * 2.2);
  bobY = br * 2.2 * s;
  lean = 0.05 + br * 0.012;
  hipShiftX = Math.sin(t * 0.9) * 3 * s;
  armF = 0.38 + Math.sin(t * 2.2) * 0.05;
  armB = -0.32 - Math.sin(t * 2.2) * 0.05;
  weaponAng = -0.55 + Math.sin(t * 2.2 + 0.6) * 0.07;
  headTilt = Math.sin(t * 0.7) * 0.05;
 } else if (pose === "walk") {
  const ph = t * Math.PI * 2 * 1.55;
  const sf = Math.sin(ph), sb = Math.sin(ph + Math.PI);
  thighF = sf * 0.62;
  thighB = sb * 0.62;
  kneeF = 0.12 + Math.max(0, -Math.cos(ph)) * 1.05;
  kneeB = 0.12 + Math.max(0, Math.cos(ph)) * 1.05;
  armF = -sf * 0.5 + 0.15;
  armB = -sb * 0.5 - 0.1;
  elbowF = 0.55 + Math.max(0, sf) * 0.35;
  elbowB = 0.55 + Math.max(0, sb) * 0.35;
  bobY = -Math.abs(Math.cos(ph)) * 5 * s + 2 * s;
  lean = 0.14;
  weaponAng = -0.38 - sf * 0.16;
  capeFlow = 1.7; capeFlare = 0.35;
  wingFlap = 0.5 + Math.sin(t * 3.4) * 0.3;
  headTilt = Math.sin(ph * 2) * 0.03;
 } else if (pose === "attack") {
  const sw = swingCurve(p);
  const strike = clamp01((p - 0.3) / 0.3);
  hipShiftX = lerp(-6, 30, strike) * s * (p > 0.62 ? 1 - smooth((p - 0.62) / 0.38) * 0.8 : 1);
  lean = lerp(-0.1, 0.34, strike);
  thighF = lerp(0.1, 0.72, strike);
  kneeF = lerp(0.2, 0.85, strike);
  thighB = lerp(-0.15, -0.62, strike);
  kneeB = lerp(0.25, 0.12, strike);
  armF = lerp(-2.35, 0.95, (sw + 1) / 2);
  elbowF = lerp(0.9, 0.12, strike);
  armB = lerp(0.7, -0.85, strike);
  elbowB = 0.8;
  weaponAng = lerp(-2.5, 0.85, (sw + 1) / 2);
  headTilt = lerp(-0.12, 0.16, strike);
  capeFlare = strike * 0.8; capeFlow = 1.6;
  wingFlap = lerp(0.95, 0.15, strike);
  bobY = -Math.sin(clamp01(p) * Math.PI) * 4 * s;
 } else if (pose === "cast") {
  const raise = smooth(p / 0.4) * (p > 0.78 ? 1 - smooth((p - 0.78) / 0.22) : 1);
  armF = lerp(0.38, -2.75, raise);
  elbowF = lerp(0.7, 0.35, raise);
  armB = lerp(-0.32, -2.35, raise);
  elbowB = lerp(0.55, 0.5, raise);
  weaponAng = lerp(-0.55, -1.65, raise);
  lean = lerp(0.05, -0.14, raise);
  headTilt = lerp(0, -0.24, raise);
  thighF = 0.3; thighB = -0.34; kneeF = 0.3; kneeB = 0.34;
  bobY = -raise * 3 * s;
  capeFlare = raise * 0.9; capeFlow = 1.8;
  wingFlap = lerp(0.5, 1, raise);
  castOrb = raise;
 } else if (pose === "hurt") {
  const k = Math.sin(clamp01(p) * Math.PI);
  hipShiftX = -20 * k * s;
  lean = -0.3 * k;
  headTilt = -0.34 * k;
  armF = 0.38 - 0.9 * k; elbowF = 0.7 + 0.5 * k;
  armB = -0.32 - 1.1 * k; elbowB = 0.55 + 0.6 * k;
  weaponAng = -0.55 - 0.7 * k;
  thighF = 0.05; thighB = -0.42; kneeF = 0.4; kneeB = 0.5;
  bobY = 3 * k * s;
  flash = k;
  wingFlap = 0.85;
 } else if (pose === "die") {
  fall = smooth(p);
  lean = -0.2 * fall;
  armF = 0.38 - 1.6 * fall; armB = -0.32 - 1.9 * fall;
  elbowF = 0.4; elbowB = 0.4;
  weaponAng = -0.55 - 1.2 * fall;
  headTilt = -0.4 * fall;
  wingFlap = 0.1;
  capeFlare = 0.4;
 } else if (pose === "victory") {
  const bounce = Math.abs(Math.sin(t * 4.4));
  bobY = -bounce * 9 * s;
  armF = -2.9 + Math.sin(t * 4.4) * 0.16;
  elbowF = 0.15;
  armB = 0.55 + Math.sin(t * 4.4 + 1) * 0.2;
  weaponAng = -1.7 + Math.sin(t * 4.4) * 0.16;
  lean = -0.06;
  headTilt = -0.18;
  thighF = 0.26; thighB = -0.26; kneeF = 0.34; kneeB = 0.34;
  capeFlare = 0.55; capeFlow = 1.6;
  wingFlap = 0.55 + Math.sin(t * 5) * 0.4;
 }

 /* --- soltura anime: balanço de quadril/ombro, respiro e inércia --- */
 if (o.anime) {
  const sway = Math.sin(t * 2.6), sway2 = Math.sin(t * 2.6 + 1.7);
  if (pose === "idle") {
   bobY += Math.abs(Math.sin(t * 2.6)) * -3.4 * s;
   hipShiftX += sway * 5.5 * s;
   lean += sway2 * 0.045;
   armF += sway * 0.16; armB += sway2 * 0.16;
   elbowF += Math.max(0, sway) * 0.22; elbowB += Math.max(0, sway2) * 0.22;
   headTilt += Math.sin(t * 1.35) * 0.09;
   weaponAng += sway * 0.13;
   capeFlare += 0.28 + Math.max(0, sway) * 0.2; capeFlow = 1.55;
  } else if (pose === "walk") {
   const ph2 = t * Math.PI * 2 * 1.55;
   thighF *= 1.18; thighB *= 1.18;
   bobY += -Math.abs(Math.cos(ph2)) * 6.5 * s;
   lean += 0.07 + Math.sin(ph2 * 2) * 0.035;
   armF *= 1.45; armB *= 1.45;
   headTilt += Math.sin(ph2) * 0.07;
   hipShiftX += Math.sin(ph2) * 4 * s;
   capeFlare += 0.3; capeFlow = 2.15;
  } else if (pose === "attack" || pose === "cast") {
   lean *= 1.22; hipShiftX *= 1.3; capeFlare += 0.35; capeFlow = 2.2;
  }
 }

 /* --- cinemática --- */
 const hipX = o.x + hipShiftX;
 const hipY = o.ground - (thigh + shin) * 0.985 + bobY + fall * (thigh + shin) * 0.55;
 const shoulderX = hipX + Math.sin(lean) * torsoLen;
 const shoulderY = hipY - Math.cos(lean) * torsoLen;
 const neckX = shoulderX + Math.sin(lean + headTilt) * 14 * s;
 const neckY = shoulderY - Math.cos(lean + headTilt) * 14 * s;

 const leg = (thighAng: number, knee: number, hipOff: number) => {
  const hx = hipX + hipOff, hy = hipY;
  const kx = hx + Math.sin(thighAng) * thigh;
  const ky = hy + Math.cos(thighAng) * thigh;
  const shinAng = thighAng - knee;
  const fx = kx + Math.sin(shinAng) * shin;
  const fy = ky + Math.cos(shinAng) * shin;
  return { hx, hy, kx, ky, fx, fy };
 };
 const arm = (shAng: number, elbow: number, shOff: number) => {
  const sx = shoulderX + shOff, sy = shoulderY + 6 * s;
  const ex = sx + Math.sin(shAng) * upper;
  const ey = sy + Math.cos(shAng) * upper;
  const foreAng = shAng + elbow;
  const hx = ex + Math.sin(foreAng) * fore;
  const hy = ey + Math.cos(foreAng) * fore;
  return { sx, sy, ex, ey, hx, hy };
 };
 const legF = leg(thighF, kneeF, 7 * s);
 const legB = leg(thighB, kneeB, -7 * s);
 const armFront = arm(armF, elbowF, 10 * s * bulk);
 const armBack = arm(armB, elbowB, -10 * s * bulk);

 ctx.save();
 if (fall > 0) {
  ctx.globalAlpha = 1 - fall * 0.35;
  ctx.translate(o.x, o.ground);
  ctx.rotate(-fall * 1.32);
  ctx.translate(-o.x, -o.ground);
 }
 if (o.godGlow) glowDot(ctx, hipX, (hipY + shoulderY) / 2, 150 * s, o.pal.aura, 0.4 + Math.sin(t * 3) * 0.12);

 /* asas atrás (asas equipadas mandam no visual) */
 if (o.gear && o.gear.wingsTier >= 0) {
  const ww = (o.gear.wingsTier >= 1 ? 212 : 178) * s;
  equippedWings(ctx, shoulderX - 8 * s, shoulderY + 4 * s, ww, wingFlap, o.gear);
 } else if (o.wings === "feather") {
  featherWing(ctx, shoulderX - 8 * s, shoulderY + 4 * s, 168 * s, wingFlap, o.wingColor ?? o.pal.cloth, o.pal.accent);
  featherWing(ctx, shoulderX - 2 * s, shoulderY + 10 * s, 128 * s, Math.max(0, wingFlap - 0.18), shade(o.wingColor ?? o.pal.cloth, -26), o.pal.accent);
 } else if (o.wings === "demon") {
  dragonWing(ctx, shoulderX - 6 * s, shoulderY + 2 * s, 185 * s, wingFlap, o.wingColor ?? "#2a1030", o.pal.accent);
 }

 /* capa */
 if (o.capeColor) cape(ctx, shoulderX - 6 * s, shoulderY - 2 * s, 168 * s, 62 * s, t, o.capeColor, o.pal.accent, capeFlare, capeFlow);

 /* cachecol e abas do casaco anime, voando com inércia */
 if (o.anime) {
  const flow = pose === "walk" ? 1.7 : pose === "attack" || pose === "cast" ? 1.9 : 1;
  for (let i = 0; i < 2; i++) {
   const wob = Math.sin(t * (3.1 + i * 0.7) + i * 2.1) * 13 * s * flow;
   const wob2 = Math.sin(t * (2.6 + i * 0.6) + i * 1.4 + 0.8) * 17 * s * flow;
   const sx0 = shoulderX - 12 * s, sy0 = shoulderY - 6 * s + i * 10 * s;
   ctx.beginPath();
   ctx.moveTo(sx0, sy0);
   ctx.quadraticCurveTo(sx0 - 58 * s * flow, sy0 + 8 * s + wob, sx0 - 112 * s * flow, sy0 + 30 * s + wob2);
   ctx.lineTo(sx0 - 96 * s * flow, sy0 + 48 * s + wob2);
   ctx.quadraticCurveTo(sx0 - 50 * s * flow, sy0 + 30 * s + wob, sx0 - 4 * s, sy0 + 16 * s);
   ctx.closePath();
   const sg = ctx.createLinearGradient(sx0, sy0, sx0 - 112 * s * flow, sy0 + 40 * s);
   sg.addColorStop(0, shade(o.pal.accent, 26 - i * 30));
   sg.addColorStop(1, shade(o.pal.accent, -72 - i * 24));
   ctx.fillStyle = sg; ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.55)"; ctx.lineWidth = 2 * s; ctx.stroke();
  }
  ball(ctx, shoulderX - 8 * s, shoulderY - 4 * s, 24 * s * bulk, 15 * s, shade(o.pal.accent, -6), lean);
  ball(ctx, shoulderX - 2 * s, shoulderY - 10 * s, 19 * s * bulk, 11 * s, shade(o.pal.accent, 34), lean);
 }

 /* braço de trás + escudo/adaga */
 drawArm(ctx, armBack, o, true);
 if (o.shield) {
  const sx = armBack.hx, sy = armBack.hy;
  poly(ctx, [[sx - 6 * s, sy - 40 * s], [sx + 30 * s, sy - 30 * s], [sx + 34 * s, sy + 22 * s], [sx + 8 * s, sy + 52 * s], [sx - 14 * s, sy + 20 * s]], shade(o.pal.cloth, -8));
  ball(ctx, sx + 9 * s, sy + 2 * s, 11 * s, 11 * s, o.pal.accent);
  ctx.strokeStyle = alpha("#c9a227", 0.9); ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.moveTo(sx + 9 * s, sy - 34 * s); ctx.lineTo(sx + 9 * s, sy + 44 * s); ctx.stroke();
 }
 if (o.weapon === "daggers") blade(ctx, armBack.hx, armBack.hy, weaponAng + 2.6, 52 * s, o.pal.aura, 6 * s, true);

 /* perna de trás */
 drawLeg(ctx, legB, o, true);

 /* tronco esculpido: ombros largos, peitoral, cintura estreita (adulto) */
 const chestW = (o.anime ? 36 : 40) * s * bulk, waistW = (o.anime ? 19 : 22) * s * bulk;
 const perpX = Math.cos(lean), perpY = Math.sin(lean);
 const midX = (shoulderX + hipX) / 2, midY = (shoulderY + hipY) / 2;
 const P = (cx: number, cy: number, off: number): [number, number] => [cx + perpX * off, cy + perpY * off];
 // silhueta curva do tronco (não retângulo)
 const shB = P(shoulderX, shoulderY, -chestW * 0.78);
 const shF = P(shoulderX, shoulderY, chestW);
 const pecF = P(lerp(shoulderX, hipX, 0.34), lerp(shoulderY, hipY, 0.34), chestW * 0.94);
 const waistF = P(lerp(shoulderX, hipX, 0.78), lerp(shoulderY, hipY, 0.78), waistW * 1.08);
 const hipF = P(hipX, hipY, waistW);
 const hipB = P(hipX, hipY, -waistW * 0.92);
 const waistB = P(lerp(shoulderX, hipX, 0.74), lerp(shoulderY, hipY, 0.74), -waistW * 1.02);
 const latB = P(lerp(shoulderX, hipX, 0.36), lerp(shoulderY, hipY, 0.36), -chestW * 0.82);
 ctx.beginPath();
 ctx.moveTo(shB[0], shB[1] - 6 * s);
 ctx.quadraticCurveTo((shB[0] + shF[0]) / 2, Math.min(shB[1], shF[1]) - 13 * s, shF[0], shF[1] - 2 * s);
 ctx.quadraticCurveTo(pecF[0] + 5 * s, pecF[1], waistF[0], waistF[1]);
 ctx.quadraticCurveTo(hipF[0] + 3 * s, hipF[1] - 8 * s, hipF[0], hipF[1] + 4 * s);
 ctx.lineTo(hipB[0], hipB[1] + 4 * s);
 ctx.quadraticCurveTo(waistB[0], waistB[1], latB[0], latB[1]);
 ctx.quadraticCurveTo(shB[0] - 4 * s, shB[1] + 16 * s, shB[0], shB[1] - 6 * s);
 ctx.closePath();
 const tg = ctx.createLinearGradient(shB[0], shB[1], shF[0], hipF[1]);
 tg.addColorStop(0, shade(o.pal.cloth, -52));
 tg.addColorStop(0.42, shade(o.pal.cloth, 34));
 tg.addColorStop(0.72, shade(o.pal.cloth, 8));
 tg.addColorStop(1, shade(o.pal.cloth, -64));
 ctx.fillStyle = tg;
 ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)";
 ctx.lineWidth = 2.4 * s;
 ctx.stroke();
 // peitoral em duas placas com chanfro e brilho
 const pecC = P(lerp(shoulderX, hipX, 0.3), lerp(shoulderY, hipY, 0.3), chestW * 0.34);
 ball(ctx, pecC[0], pecC[1], chestW * 0.52, 27 * s * bulk, shade(o.pal.cloth, 40), lean);
 const pecB = P(lerp(shoulderX, hipX, 0.3), lerp(shoulderY, hipY, 0.3), -chestW * 0.3);
 ball(ctx, pecB[0], pecB[1], chestW * 0.4, 23 * s * bulk, shade(o.pal.cloth, 6), lean);
 // sulco central + abdômen segmentado
 ctx.strokeStyle = "rgba(6,3,18,0.55)";
 ctx.lineWidth = 2.6 * s;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(pecC[0] - 2 * s, pecC[1] - 20 * s);
 ctx.lineTo(lerp(shoulderX, hipX, 0.72), lerp(shoulderY, hipY, 0.72));
 ctx.stroke();
 for (let i = 0; i < 3; i++) {
  const k = 0.52 + i * 0.13;
  const ax = lerp(shoulderX, hipX, k), ay = lerp(shoulderY, hipY, k);
  ctx.strokeStyle = `rgba(233,213,255,${0.34 - i * 0.07})`;
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(ax - waistW * 0.62, ay);
  ctx.quadraticCurveTo(ax + waistW * 0.2, ay + 5 * s, ax + waistW * 0.78, ay - 2 * s);
  ctx.stroke();
 }
 // gola alta (gorget) + filete dourado/accent no peito
 const collar = P(shoulderX, shoulderY, chestW * 0.1);
 ball(ctx, collar[0], collar[1] - 8 * s, chestW * 0.62, 13 * s, shade(o.pal.clothDark, 34), lean);
 ctx.strokeStyle = alpha(o.pal.accent, 0.95);
 ctx.lineWidth = 3 * s;
 ctx.beginPath();
 ctx.moveTo(shF[0] - 4 * s, shF[1] + 12 * s);
 ctx.quadraticCurveTo(pecF[0] - 6 * s, pecF[1] + 8 * s, waistF[0] - 3 * s, waistF[1] + 6 * s);
 ctx.stroke();
 // gema central brilhando
 glowDot(ctx, pecC[0] + 4 * s, pecC[1] - 8 * s, 26 * s, o.pal.aura, 0.75);
 ball(ctx, pecC[0] + 4 * s, pecC[1] - 8 * s, 7.4 * s, 9 * s, o.pal.accent);
 if (o.lava) {
  ctx.strokeStyle = `rgba(255,${90 + Math.round(Math.sin(t * 4) * 40)},20,0.95)`;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 6 * s, shoulderY + 14 * s);
  ctx.lineTo(midX - 8 * s, midY - 6 * s);
  ctx.lineTo(midX + 12 * s, midY + 16 * s);
  ctx.lineTo(hipX - 4 * s, hipY - 4 * s);
  ctx.stroke();
  glowDot(ctx, midX, midY, 42 * s, "#ff5a00", 0.35 + Math.sin(t * 4) * 0.12);
 }
 // cinto largo + fivela + saia de placas pontudas (tassets)
 seg(ctx, hipX - waistW * 1.04, hipY - 4 * s, hipX + waistW * 1.04, hipY - 4 * s, 14 * s, "#1c130a");
 ball(ctx, hipX + waistW * 0.5, hipY - 4 * s, 8.4 * s, 7.4 * s, "#c9a227");
 for (let i = -2; i <= 2; i++) {
  const tx = hipX + i * waistW * 0.52;
  const sway = Math.sin(t * 3 + i) * 2 * s * (pose === "walk" ? 1.8 : 1);
  poly(ctx, [
   [tx - 12 * s * bulk, hipY + 1 * s], [tx + 12 * s * bulk, hipY + 1 * s],
   [tx + 8 * s * bulk + sway, hipY + 30 * s], [tx + sway, hipY + 44 * s], [tx - 8 * s * bulk + sway, hipY + 30 * s],
  ], shade(o.pal.clothDark, 22 - Math.abs(i) * 7));
 }
 /* roupa street/tática preta do Nero: capuz, jaqueta brilhante aberta, moletom */
 if (o.street) {
  // capuz atrás do pescoço
  ball(ctx, shoulderX - 16 * s, shoulderY - 4 * s, 30 * s * bulk, 24 * s, "#14141c", lean);
  ball(ctx, shoulderX - 20 * s, shoulderY - 10 * s, 22 * s * bulk, 16 * s, "#23232e", lean);
  // moletom preto no centro (peito)
  poly(ctx, [
   [shoulderX - chestW * 0.34, shoulderY + 2 * s], [shoulderX + chestW * 0.5, shoulderY + 4 * s],
   [hipX + waistW * 0.62, hipY - 2 * s], [hipX - waistW * 0.5, hipY - 2 * s],
  ], "#101016");
  // painéis da jaqueta brilhante aberta
  poly(ctx, [
   [shB[0], shB[1] - 4 * s], [shoulderX - chestW * 0.3, shoulderY + 2 * s],
   [hipX - waistW * 0.46, hipY], [hipB[0], hipB[1] + 2 * s],
  ], "#1a1a24");
  poly(ctx, [
   [shF[0], shF[1] - 2 * s], [shoulderX + chestW * 0.54, shoulderY + 4 * s],
   [hipX + waistW * 0.66, hipY], [hipF[0], hipF[1] + 2 * s],
  ], "#20202c");
  // brilho da jaqueta + zíper + cordões do moletom
  ctx.strokeStyle = "rgba(200,215,255,0.55)"; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(shF[0] - 6 * s, shF[1] + 14 * s);
  ctx.quadraticCurveTo(pecF[0] - 8 * s, pecF[1] + 12 * s, waistF[0] - 4 * s, waistF[1] + 8 * s);
  ctx.stroke();
  ctx.strokeStyle = "#3a3a48"; ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(shoulderX + chestW * 0.54, shoulderY + 6 * s);
  ctx.lineTo(hipX + waistW * 0.66, hipY - 2 * s);
  ctx.stroke();
  ctx.strokeStyle = "#e8e8f2"; ctx.lineWidth = 2.4 * s;
  for (const off of [-4, 7]) {
   ctx.beginPath();
   ctx.moveTo(shoulderX + off * s, shoulderY + 10 * s);
   ctx.quadraticCurveTo(shoulderX + (off + 3) * s, shoulderY + 34 * s, shoulderX + off * s, shoulderY + 52 * s);
   ctx.stroke();
   ball(ctx, shoulderX + off * s, shoulderY + 55 * s, 3 * s, 3.6 * s, "#c9a227");
  }
  // bolso canguru do moletom
  poly(ctx, [
   [hipX - waistW * 0.42, hipY - 30 * s], [hipX + waistW * 0.55, hipY - 30 * s],
   [hipX + waistW * 0.44, hipY - 6 * s], [hipX - waistW * 0.32, hipY - 6 * s],
  ], "#17171f");
 }
 /* placas da armadura equipada sobre o tronco */
 if (o.gear && !o.gear.previewWingsOnly) {
  const ac = o.gear.armorColor, trim = o.gear.weaponColor;
  const plate = (k0: number, k1: number, wMul: number, col: string) => {
   const ax = lerp(shoulderX, hipX, k0), ay = lerp(shoulderY, hipY, k0);
   const bx = lerp(shoulderX, hipX, k1), by = lerp(shoulderY, hipY, k1);
   const w0 = chestW * wMul, w1 = waistW * (wMul + 0.55);
   poly(ctx, [
    [ax - perpX * w0 * 0.82, ay - perpY * w0 * 0.82],
    [ax + perpX * w0, ay + perpY * w0],
    [bx + perpX * w1, by + perpY * w1],
    [bx, by + 16 * s],
    [bx - perpX * w1 * 0.9, by - perpY * w1 * 0.9],
   ], col);
  };
  plate(0.04, 0.42, 0.96, shade(ac, 26));
  plate(0.4, 0.72, 0.78, shade(ac, -6));
  plate(0.7, 0.98, 0.62, shade(ac, -34));
  ctx.strokeStyle = alpha(trim, 0.95); ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(shF[0] - 3 * s, shF[1] + 10 * s);
  ctx.quadraticCurveTo(pecF[0] - 5 * s, pecF[1] + 10 * s, waistF[0] - 2 * s, waistF[1] + 8 * s);
  ctx.stroke();
  glowDot(ctx, pecC[0] + 4 * s, pecC[1] - 6 * s, (24 + o.gear.armorTier * 7) * s, trim, 0.8);
  ball(ctx, pecC[0] + 4 * s, pecC[1] - 6 * s, (6.5 + o.gear.armorTier * 1.6) * s, (8 + o.gear.armorTier * 1.8) * s, trim);
  /* assinatura visual do tipo de armadura */
  const aStyle = o.gear.armorStyle ?? "placas";
  const gx = pecC[0] + 4 * s, gy = pecC[1] - 6 * s;
  if (aStyle === "cristal") {
   for (const [dx, dy, len] of [[-26, -16, 34], [24, -20, 40], [-30, 14, 26]] as [number, number, number][]) {
    poly(ctx, [[gx + dx * s, gy + dy * s], [gx + (dx - 8) * s, gy + (dy - len) * s], [gx + (dx + 10) * s, gy + (dy - len * 0.55) * s]], shade(trim, 24));
   }
  } else if (aStyle === "sombrio") {
   for (const dir of [-1, 1]) {
    poly(ctx, [[shoulderX + dir * chestW * 0.7, shoulderY - 6 * s], [shoulderX + dir * chestW * 1.25, shoulderY - 44 * s], [shoulderX + dir * chestW * 0.34, shoulderY - 26 * s]], shade(ac, -22));
   }
   ctx.strokeStyle = "rgba(255,34,68,0.9)"; ctx.lineWidth = 2.4 * s;
   ctx.beginPath(); ctx.moveTo(gx - 14 * s, gy + 16 * s); ctx.lineTo(gx + 2 * s, gy + 34 * s); ctx.lineTo(gx - 6 * s, gy + 52 * s); ctx.stroke();
  } else if (aStyle === "dourado") {
   ctx.strokeStyle = alpha("#ffe9a8", 0.95); ctx.lineWidth = 3 * s; ctx.lineCap = "round";
   for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.4;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * 15 * s, gy + Math.sin(a) * 15 * s);
    ctx.lineTo(gx + Math.cos(a) * 26 * s, gy + Math.sin(a) * 26 * s);
    ctx.stroke();
   }
  } else if (aStyle === "manto") {
   const sway = Math.sin(t * 2.8) * 5 * s;
   poly(ctx, [
    [hipX - waistW * 1.1, hipY - 10 * s], [hipX + waistW * 1.15, hipY - 10 * s],
    [hipX + waistW * 1.5 + sway, hipY + 88 * s], [hipX + sway * 0.4, hipY + 66 * s],
    [hipX - waistW * 1.45 + sway, hipY + 92 * s],
   ], shade(ac, -30));
   ctx.strokeStyle = alpha(trim, 0.85); ctx.lineWidth = 2.6 * s;
   ctx.beginPath(); ctx.moveTo(hipX - waistW * 1.45 + sway, hipY + 92 * s); ctx.lineTo(hipX + sway * 0.4, hipY + 66 * s); ctx.lineTo(hipX + waistW * 1.5 + sway, hipY + 88 * s); ctx.stroke();
  } else if (aStyle === "couro") {
   ctx.strokeStyle = "rgba(30,18,8,0.9)"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(shB[0] + 8 * s, shB[1] + 16 * s); ctx.lineTo(waistF[0] - 4 * s, waistF[1] + 10 * s); ctx.stroke();
   ctx.strokeStyle = alpha(trim, 0.8); ctx.lineWidth = 2.2 * s;
   ctx.beginPath(); ctx.moveTo(shB[0] + 8 * s, shB[1] + 16 * s); ctx.lineTo(waistF[0] - 4 * s, waistF[1] + 10 * s); ctx.stroke();
   ball(ctx, midX + 6 * s, midY + 4 * s, 6 * s, 6 * s, "#c9a227");
  } else {
   /* placas: filetes horizontais reforçados */
   ctx.strokeStyle = alpha(trim, 0.55); ctx.lineWidth = 2.4 * s;
   for (const k of [0.3, 0.55, 0.8]) {
    const ax = lerp(shoulderX, hipX, k), ay = lerp(shoulderY, hipY, k);
    const wdt = lerp(chestW, waistW, k) * 0.92;
    ctx.beginPath(); ctx.moveTo(ax - wdt * 0.8, ay); ctx.quadraticCurveTo(ax, ay + 9 * s, ax + wdt, ay - 3 * s); ctx.stroke();
   }
  }
  if (o.gear.setTier >= 4) orbitParticles(ctx, midX, midY, 84 * s, t, trim, 8);
 }
 /* cabeça */
 drawHead(ctx, neckX, neckY, o, headTilt);
 if (o.gear && o.gear.helmetTier >= 0) drawGearHelmet(ctx, neckX + 4 * s, neckY - 24 * s, s, o.gear);

 /* perna da frente */
 drawLeg(ctx, legF, o, false);

 /* braço da frente + arma */
 drawArm(ctx, armFront, o, false);
 const hx = armFront.hx, hy = armFront.hy;
 if (pose === "attack" && o.weapon !== "bow" && o.weapon !== "staff") {
  const strength = Math.sin(clamp01((p - 0.3) / 0.34) * Math.PI);
  swoosh(ctx, shoulderX, shoulderY, 168 * s, -2.3, 0.75, o.pal.aura, strength);
 }
 drawWeapon(ctx, hx, hy, weaponAng, o, t);

 if (castOrb > 0.03) {
  const ox = (armFront.hx + armBack.hx) / 2, oy = Math.min(armFront.hy, armBack.hy) - 26 * s;
  glowDot(ctx, ox, oy, 74 * s * castOrb, o.pal.aura, 0.85);
  ball(ctx, ox, oy, 17 * s * castOrb, 17 * s * castOrb, "#ffffff");
  orbitParticles(ctx, ox, oy, 52 * s, t, o.pal.aura, 10);
 }
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.4;
  ctx.fillStyle = "#ff2a3c";
  ctx.beginPath();
  ctx.ellipse(hipX, (hipY + shoulderY) / 2, 74 * s, 130 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

function drawLeg(ctx: Ctx, leg: { hx: number; hy: number; kx: number; ky: number; fx: number; fy: number }, o: HumanoidOpts, back: boolean) {
 const s = o.s;
 const cloth = back ? shade(o.pal.clothDark, -14) : o.pal.clothDark;
 // coxa musculosa afunilada + placa de coxa
 limb(ctx, leg.hx, leg.hy, leg.kx, leg.ky, 34 * s * o.bulk, 20 * s * o.bulk, cloth, 0.34);
 const thx = lerp(leg.hx, leg.kx, 0.42), thy = lerp(leg.hy, leg.ky, 0.42);
 ball(ctx, thx + 4 * s, thy, 15 * s * o.bulk, 20 * s * o.bulk, shade(o.pal.cloth, back ? -16 : 18), Math.atan2(leg.ky - leg.hy, leg.kx - leg.hx) + Math.PI / 2);
 // joelheira pontuda
 poly(ctx, [
  [leg.kx - 12 * s * o.bulk, leg.ky - 12 * s], [leg.kx + 13 * s * o.bulk, leg.ky - 10 * s],
  [leg.kx + 20 * s * o.bulk, leg.ky + 3 * s], [leg.kx + 4 * s, leg.ky + 15 * s], [leg.kx - 11 * s * o.bulk, leg.ky + 10 * s],
 ], shade(o.pal.cloth, back ? -10 : 30));
 ball(ctx, leg.kx + 5 * s, leg.ky + 1 * s, 4.6 * s, 4.6 * s, o.pal.accent);
 // canela com greva (panturrilha marcada)
 limb(ctx, leg.kx, leg.ky, leg.fx, leg.fy, 23 * s * o.bulk, 14 * s * o.bulk, shade(cloth, 16), 0.3);
 const grx = lerp(leg.kx, leg.fx, 0.45), gry = lerp(leg.ky, leg.fy, 0.45);
 ctx.strokeStyle = alpha(o.pal.accent, back ? 0.4 : 0.85);
 ctx.lineWidth = 2.4 * s;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(grx + 7 * s, gry - 20 * s);
 ctx.lineTo(leg.fx + 6 * s, leg.fy - 12 * s);
 ctx.stroke();
 if (o.street) {
  // calça cargo preta: bolso lateral com aba + tira
  const pkx = lerp(leg.hx, leg.kx, 0.52), pky = lerp(leg.hy, leg.ky, 0.52);
  poly(ctx, [
   [pkx - 13 * s, pky - 14 * s], [pkx + 15 * s, pky - 12 * s],
   [pkx + 15 * s, pky + 14 * s], [pkx - 13 * s, pky + 16 * s],
  ], back ? "#101018" : "#1c1c26");
  ctx.strokeStyle = "rgba(190,200,230,0.5)"; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(pkx - 13 * s, pky - 4 * s); ctx.lineTo(pkx + 15 * s, pky - 2 * s); ctx.stroke();
  ball(ctx, pkx + 1 * s, pky + 4 * s, 3.2 * s, 3.2 * s, "#c9a227");
  // tênis chunky preto com sola grossa
  poly(ctx, [
   [leg.fx - 14 * s, leg.fy - 14 * s], [leg.fx + 10 * s, leg.fy - 15 * s],
   [leg.fx + 30 * s, leg.fy - 6 * s], [leg.fx + 36 * s, leg.fy + 2 * s],
   [leg.fx + 34 * s, leg.fy + 10 * s], [leg.fx - 16 * s, leg.fy + 10 * s],
   [leg.fx - 16 * s, leg.fy - 2 * s],
  ], back ? "#0c0c12" : "#16161e");
  poly(ctx, [
   [leg.fx - 16 * s, leg.fy + 3 * s], [leg.fx + 35 * s, leg.fy + 3 * s],
   [leg.fx + 34 * s, leg.fy + 11 * s], [leg.fx - 16 * s, leg.fy + 11 * s],
  ], "#e8e8f2");
  ctx.strokeStyle = alpha(o.pal.accent, back ? 0.4 : 0.9); ctx.lineWidth = 2.6 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(leg.fx - 8 * s, leg.fy - 10 * s); ctx.lineTo(leg.fx + 16 * s, leg.fy - 4 * s); ctx.stroke();
  ctx.strokeStyle = "rgba(230,235,250,0.85)"; ctx.lineWidth = 2.2 * s;
  for (let i = 0; i < 3; i++) {
   ctx.beginPath();
   ctx.moveTo(leg.fx - 4 * s + i * 7 * s, leg.fy - 13 * s);
   ctx.lineTo(leg.fx + 2 * s + i * 7 * s, leg.fy - 7 * s);
   ctx.stroke();
  }
  return;
 }
 // bota alta pontuda, sola firme no chão
 poly(ctx, [
  [leg.fx - 12 * s, leg.fy - 16 * s],
  [leg.fx + 11 * s, leg.fy - 15 * s],
  [leg.fx + 16 * s, leg.fy - 4 * s],
  [leg.fx + 33 * s, leg.fy + 3 * s],
  [leg.fx + 31 * s, leg.fy + 8 * s],
  [leg.fx - 14 * s, leg.fy + 8 * s],
 ], back ? "#14101e" : "#221a38");
 ctx.strokeStyle = alpha(o.pal.accent, back ? 0.45 : 0.95);
 ctx.lineWidth = 2.6 * s;
 ctx.beginPath();
 ctx.moveTo(leg.fx - 11 * s, leg.fy - 15 * s);
 ctx.lineTo(leg.fx + 12 * s, leg.fy - 14 * s);
 ctx.stroke();
}

function drawArm(ctx: Ctx, arm: { sx: number; sy: number; ex: number; ey: number; hx: number; hy: number }, o: HumanoidOpts, back: boolean) {
 const s = o.s;
 const cloth = back ? shade(o.pal.cloth, -28) : o.pal.cloth;
 // braço musculoso (bíceps) afunilado
 limb(ctx, arm.sx, arm.sy, arm.ex, arm.ey, 27 * s * o.bulk, 17 * s * o.bulk, cloth, 0.36);
 // ombreira grande em 3 camadas com espinho (anime estiloso)
 const pauldron = (offY: number, r: number, col: string) => {
  ctx.beginPath();
  ctx.ellipse(arm.sx, arm.sy + offY, r * o.bulk, r * 0.78 * o.bulk, -0.18, Math.PI * 0.92, Math.PI * 2.14);
  ctx.quadraticCurveTo(arm.sx + r * 0.7 * o.bulk, arm.sy + offY + r * 0.62, arm.sx, arm.sy + offY + r * 0.72);
  ctx.quadraticCurveTo(arm.sx - r * 0.75 * o.bulk, arm.sy + offY + r * 0.55, arm.sx - r * o.bulk, arm.sy + offY);
  ctx.closePath();
  const g = ctx.createRadialGradient(arm.sx - r * 0.4, arm.sy + offY - r * 0.5, r * 0.15, arm.sx, arm.sy + offY, r * 1.3);
  g.addColorStop(0, shade(col, 72));
  g.addColorStop(0.5, shade(col, 14));
  g.addColorStop(1, shade(col, -66));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(6,3,18,0.6)";
  ctx.lineWidth = 2 * s;
  ctx.stroke();
 };
 pauldron(10 * s, 19 * s, shade(o.pal.cloth, back ? -26 : -2));
 pauldron(2 * s, 22 * s, shade(o.pal.cloth, back ? -12 : 22));
 pauldron(-7 * s, 24 * s, shade(o.pal.cloth, back ? 2 : 44));
 poly(ctx, [
  [arm.sx - 20 * s * o.bulk, arm.sy - 16 * s], [arm.sx - 34 * s * o.bulk, arm.sy - 34 * s], [arm.sx - 8 * s * o.bulk, arm.sy - 22 * s],
 ], shade(o.pal.cloth, back ? -6 : 34));
 ctx.strokeStyle = alpha(o.pal.accent, back ? 0.5 : 0.95);
 ctx.lineWidth = 2.8 * s;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.arc(arm.sx, arm.sy - 4 * s, 21 * s * o.bulk, Math.PI * 1.08, Math.PI * 1.92);
 ctx.stroke();
 ball(ctx, arm.sx - 3 * s, arm.sy - 14 * s, 5 * s, 5 * s, o.pal.accent);
 // antebraço com manopla (bracer) larga
 limb(ctx, arm.ex, arm.ey, arm.hx, arm.hy, 21 * s * o.bulk, 15 * s * o.bulk, shade(cloth, 20), 0.4);
 const brx = lerp(arm.ex, arm.hx, 0.55), bry = lerp(arm.ey, arm.hy, 0.55);
 ball(ctx, brx, bry, 12.5 * s * o.bulk, 10 * s * o.bulk, shade(o.pal.clothDark, back ? 6 : 30), Math.atan2(arm.hy - arm.ey, arm.hx - arm.ex));
 ctx.strokeStyle = alpha(o.pal.accent, back ? 0.45 : 0.9);
 ctx.lineWidth = 2.4 * s;
 ctx.beginPath();
 ctx.moveTo(lerp(arm.ex, arm.hx, 0.3) + 6 * s, lerp(arm.ey, arm.hy, 0.3));
 ctx.lineTo(lerp(arm.ex, arm.hx, 0.82) + 6 * s, lerp(arm.ey, arm.hy, 0.82));
 ctx.stroke();
 if (o.street) {
  // manga brilhante da jaqueta + punho elástico
  ctx.strokeStyle = "rgba(200,215,255,0.5)"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(arm.sx + 8 * s, arm.sy + 16 * s);
  ctx.quadraticCurveTo(arm.ex + 8 * s, arm.ey, arm.hx + 4 * s, arm.hy - 8 * s);
  ctx.stroke();
  ball(ctx, lerp(arm.ex, arm.hx, 0.88), lerp(arm.ey, arm.hy, 0.88), 10.5 * s * o.bulk, 8.6 * s * o.bulk, "#101016", Math.atan2(arm.hy - arm.ey, arm.hx - arm.ex));
 }
 // punho fechado
 ball(ctx, arm.hx, arm.hy, 10 * s, 9.4 * s, o.skin);
 ctx.strokeStyle = "rgba(90,50,30,0.55)";
 ctx.lineWidth = 1.7 * s;
 ctx.beginPath();
 ctx.moveTo(arm.hx - 6 * s, arm.hy - 3 * s);
 ctx.lineTo(arm.hx + 7 * s, arm.hy - 3 * s);
 ctx.stroke();
}

function drawGearHelmet(ctx: Ctx, cx: number, cy: number, s: number, gear: GearVisual) {
 const r = 27 * s;
 const col = gear.armorColor, trim = gear.weaponColor;
 ctx.save();
 ctx.translate(cx, cy);
 // cúpula do elmo / coroa
 ctx.beginPath();
 ctx.ellipse(0, -r * 0.28, r * 1.02, r * 0.82, 0, Math.PI, Math.PI * 2);
 ctx.quadraticCurveTo(r * 1.02, r * 0.22, r * 0.62, r * 0.3);
 ctx.lineTo(-r * 0.72, r * 0.3);
 ctx.quadraticCurveTo(-r * 1.02, r * 0.18, -r * 1.02, -r * 0.28);
 ctx.closePath();
 const g = ctx.createLinearGradient(-r, -r, r, r * 0.4);
 g.addColorStop(0, shade(col, 78)); g.addColorStop(0.5, shade(col, 18)); g.addColorStop(1, shade(col, -58));
 ctx.fillStyle = g; ctx.fill();
 ctx.strokeStyle = alpha(trim, 0.95); ctx.lineWidth = 3 * s; ctx.stroke();
 // crista / pontas da coroa
 const spikes = gear.helmetTier >= 1 ? 5 : 3;
 for (let i = 0; i < spikes; i++) {
  const fx = (i / (spikes - 1) - 0.5) * 1.5;
  const hgt = (gear.helmetTier >= 1 ? 0.95 : 0.62) * r * (1 - Math.abs(fx) * 0.42);
  poly(ctx, [[fx * r - 6 * s, -r * 0.78], [fx * r, -r * 0.78 - hgt], [fx * r + 6 * s, -r * 0.78]], trim);
 }
 // chifres laterais no lendário
 if (gear.helmetTier >= 1) {
  for (const dir of [-1, 1]) {
   ctx.beginPath();
   ctx.moveTo(dir * r * 0.86, -r * 0.5);
   ctx.quadraticCurveTo(dir * r * 1.62, -r * 0.95, dir * r * 1.5, -r * 1.72);
   ctx.quadraticCurveTo(dir * r * 1.08, -r * 1.05, dir * r * 0.62, -r * 0.82);
   ctx.closePath();
   ctx.fillStyle = shade(col, 34); ctx.fill();
   ctx.strokeStyle = alpha(trim, 0.8); ctx.lineWidth = 2.2 * s; ctx.stroke();
  }
 }
 glowDot(ctx, r * 0.18, -r * 0.52, 20 * s, trim, 0.85);
 ball(ctx, r * 0.18, -r * 0.52, 6 * s, 7.4 * s, trim);
 ctx.restore();
}

function drawWeapon(ctx: Ctx, hx: number, hy: number, ang: number, o: HumanoidOpts, t: number) {
 const tier = o.gear?.weaponTier ?? 0;
 const s = o.s * (1 + tier * 0.075);
 const glow = o.gear?.weaponColor ?? o.pal.aura;
 o = { ...o, pal: { ...o.pal, aura: glow } };
 /* forma própria da arma equipada (katana, foice, besta...) manda no visual */
 const wStyle = o.gear?.weaponStyle;
 if (wStyle && o.weapon !== "none") {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const tip = (len: number): [number, number] => [hx + cos * len * s, hy + sin * len * s];
  if (wStyle === "katana") {
   const [tx, ty] = tip(126);
   glowDot(ctx, (hx + tx) / 2, (hy + ty) / 2, 58 * s, glow, 0.32);
   ctx.strokeStyle = "#dfe7f7"; ctx.lineWidth = 6.5 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(hx, hy);
   ctx.quadraticCurveTo(hx + cos * 66 * s + px * 14 * s, hy + sin * 66 * s + py * 14 * s, tx, ty); ctx.stroke();
   ctx.strokeStyle = alpha(glow, 0.95); ctx.lineWidth = 2.4 * s;
   ctx.beginPath(); ctx.moveTo(hx, hy);
   ctx.quadraticCurveTo(hx + cos * 66 * s + px * 17 * s, hy + sin * 66 * s + py * 17 * s, tx, ty); ctx.stroke();
   ball(ctx, hx, hy, 9 * s, 9 * s, "#1c130a");
   seg(ctx, hx - cos * 30 * s, hy - sin * 30 * s, hx, hy, 7 * s, "#241a30");
   ball(ctx, hx - cos * 33 * s, hy - sin * 33 * s, 5 * s, 5 * s, glow);
  } else if (wStyle === "foice") {
   const [tx, ty] = tip(112);
   seg(ctx, hx - cos * 52 * s, hy - sin * 52 * s, tx, ty, 8 * s, "#1a1226");
   glowDot(ctx, tx, ty, 52 * s, glow, 0.5);
   ctx.beginPath();
   ctx.moveTo(tx, ty);
   ctx.quadraticCurveTo(tx + cos * 30 * s + px * 66 * s, ty + sin * 30 * s + py * 66 * s, tx - cos * 44 * s + px * 92 * s, ty - sin * 44 * s + py * 92 * s);
   ctx.quadraticCurveTo(tx - cos * 6 * s + px * 52 * s, ty - sin * 6 * s + py * 52 * s, tx - cos * 10 * s, ty - sin * 10 * s);
   ctx.closePath();
   const fg = ctx.createLinearGradient(tx, ty, tx + px * 92 * s, ty + py * 92 * s);
   fg.addColorStop(0, "#e9eefb"); fg.addColorStop(0.6, shade(glow, 30)); fg.addColorStop(1, glow);
   ctx.fillStyle = fg; ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.6)"; ctx.lineWidth = 2 * s; ctx.stroke();
   ball(ctx, tx, ty, 8 * s, 8 * s, glow);
  } else if (wStyle === "martelo") {
   const [tx, ty] = tip(92);
   seg(ctx, hx - cos * 30 * s, hy - sin * 30 * s, tx, ty, 9 * s, "#3d2a16");
   glowDot(ctx, tx, ty, 56 * s, glow, 0.45);
   poly(ctx, [
    [tx + px * 34 * s - cos * 16 * s, ty + py * 34 * s - sin * 16 * s],
    [tx + px * 34 * s + cos * 22 * s, ty + py * 34 * s + sin * 22 * s],
    [tx - px * 34 * s + cos * 22 * s, ty - py * 34 * s + sin * 22 * s],
    [tx - px * 34 * s - cos * 16 * s, ty - py * 34 * s - sin * 16 * s],
   ], "#4a4266");
   ctx.strokeStyle = alpha(glow, 0.95); ctx.lineWidth = 3.4 * s;
   ctx.beginPath();
   ctx.moveTo(tx + px * 34 * s + cos * 8 * s, ty + py * 34 * s + sin * 8 * s);
   ctx.lineTo(tx - px * 34 * s + cos * 8 * s, ty - py * 34 * s + sin * 8 * s);
   ctx.stroke();
   ball(ctx, tx + cos * 24 * s, ty + sin * 24 * s, 7 * s, 7 * s, glow);
  } else if (wStyle === "machado" || wStyle === "lanca") {
   /* reaproveita as formas clássicas de machado/lança */
   drawWeaponClassic(ctx, hx, hy, ang, { ...o, weapon: wStyle === "machado" ? "axe" : "spear", gear: o.gear ? { ...o.gear, weaponStyle: undefined } : o.gear }, t);
   return;
  } else if (wStyle === "garras") {
   for (let i = -1; i <= 1; i++) {
    const a2 = ang + i * 0.34;
    blade(ctx, hx, hy, a2, 62 * s, glow, 5.5 * s, true);
   }
   ball(ctx, hx, hy, 11 * s, 10 * s, "#241a30");
  } else if (wStyle === "besta") {
   const bx = hx + 20 * s, by = hy - 6 * s;
   seg(ctx, hx - 26 * s, by + 10 * s, bx + 46 * s, by, 11 * s, "#2c1c40");
   ctx.strokeStyle = "#3d2a16"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(bx + 30 * s, by - 52 * s);
   ctx.quadraticCurveTo(bx + 58 * s, by, bx + 30 * s, by + 52 * s); ctx.stroke();
   ctx.strokeStyle = "rgba(240,244,255,0.9)"; ctx.lineWidth = 2 * s;
   ctx.beginPath(); ctx.moveTo(bx + 30 * s, by - 52 * s); ctx.lineTo(bx + 6 * s, by); ctx.lineTo(bx + 30 * s, by + 52 * s); ctx.stroke();
   seg(ctx, bx - 2 * s, by, bx + 62 * s, by, 3.6 * s, "#d8c9a3");
   poly(ctx, [[bx + 62 * s, by - 7 * s], [bx + 82 * s, by], [bx + 62 * s, by + 7 * s]], glow);
   glowDot(ctx, bx + 72 * s, by, 24 * s, glow, 0.75);
   ball(ctx, bx + 16 * s, by - 14 * s, 6 * s, 6 * s, glow);
  } else if (wStyle === "kunai") {
   blade(ctx, hx, hy, ang, 58 * s, glow, 8 * s, true);
   ctx.strokeStyle = alpha(glow, 0.9); ctx.lineWidth = 3 * s;
   ctx.beginPath(); ctx.arc(hx - cos * 24 * s, hy - sin * 24 * s, 9 * s, 0, Math.PI * 2); ctx.stroke();
   /* segunda kunai girando na outra mão é desenhada pelo braço de trás (adagas) */
  } else if (wStyle === "dupla") {
   blade(ctx, hx, hy, ang, 104 * s, glow, 9 * s);
   blade(ctx, hx - px * 16 * s, hy - py * 16 * s, ang + 0.5, 88 * s, glow, 8 * s, true);
  } else if (wStyle === "orbe" || wStyle === "cristal" || wStyle === "livro") {
   const [tx, ty] = tip(104);
   seg(ctx, hx - cos * 40 * s, hy - sin * 40 * s, tx, ty, 8 * s, "#2c1c40");
   glowDot(ctx, tx, ty, 58 * s, glow, 0.8 + Math.sin(t * 4) * 0.15);
   if (wStyle === "cristal") {
    poly(ctx, [[tx, ty - 30 * s], [tx + 16 * s, ty - 4 * s], [tx + 8 * s, ty + 24 * s], [tx - 10 * s, ty + 24 * s], [tx - 17 * s, ty - 6 * s]], shade(glow, 26));
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(tx, ty - 30 * s); ctx.lineTo(tx, ty + 24 * s); ctx.stroke();
   } else if (wStyle === "livro") {
    poly(ctx, [[tx - 24 * s, ty - 18 * s], [tx, ty - 26 * s], [tx, ty + 16 * s], [tx - 24 * s, ty + 8 * s]], "#e8e2d2");
    poly(ctx, [[tx + 24 * s, ty - 18 * s], [tx, ty - 26 * s], [tx, ty + 16 * s], [tx + 24 * s, ty + 8 * s]], "#d8cdb2");
    ctx.strokeStyle = alpha(glow, 0.95); ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(tx, ty - 26 * s); ctx.lineTo(tx, ty + 16 * s); ctx.stroke();
    orbitParticles(ctx, tx, ty - 10 * s, 40 * s, t, glow, 6);
   } else {
    ball(ctx, tx, ty, 19 * s, 19 * s, glow);
    ball(ctx, tx - 6 * s, ty - 7 * s, 7 * s, 7 * s, "#ffffff");
    ctx.strokeStyle = alpha("#ffffff", 0.8); ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.ellipse(tx, ty, 30 * s, 11 * s, -0.5 + Math.sin(t * 2.6) * 0.25, 0, Math.PI * 2); ctx.stroke();
    orbitParticles(ctx, tx, ty, 38 * s, t, glow, 6);
   }
  } else {
   drawWeaponClassic(ctx, hx, hy, ang, o, t);
   return;
  }
  if (tier >= 3) {
   const [tx, ty] = tip(112);
   orbitParticles(ctx, tx, ty, 42 * s, t, glow, 7);
  }
  return;
 }
 drawWeaponClassic(ctx, hx, hy, ang, o, t);
}

function drawWeaponClassic(ctx: Ctx, hx: number, hy: number, ang: number, o: HumanoidOpts, t: number) {
 const tier = o.gear?.weaponTier ?? 0;
 const s = o.s * (1 + tier * 0.075);
 const glow = o.gear?.weaponColor ?? o.pal.aura;
 o = { ...o, pal: { ...o.pal, aura: glow } };
 switch (o.weapon) {
  case "sword": blade(ctx, hx, hy, ang, 108 * s, o.pal.aura, 9 * s); break;
  case "greatsword": blade(ctx, hx, hy, ang, 138 * s, o.pal.aura, 13 * s); break;
  case "daggers": blade(ctx, hx, hy, ang, 56 * s, o.pal.aura, 6 * s, true); break;
  case "staff": {
   const tx = hx + Math.cos(ang) * 118 * s, ty = hy + Math.sin(ang) * 118 * s;
   seg(ctx, hx - Math.cos(ang) * 42 * s, hy - Math.sin(ang) * 42 * s, tx, ty, 8 * s, "#2c1c40");
   glowDot(ctx, tx, ty, 44 * s, o.pal.aura, 0.8 + Math.sin(t * 4) * 0.15);
   ball(ctx, tx, ty, 15 * s, 15 * s, o.pal.aura);
   ball(ctx, tx - 4 * s, ty - 5 * s, 6 * s, 6 * s, "#ffffff");
   orbitParticles(ctx, tx, ty, 30 * s, t, o.pal.aura, 5);
   break;
  }
  case "bow": {
   const bx = hx + 16 * s, by = hy;
   const topX = bx + Math.sin(ang) * 8 * s, topY = by - 78 * s;
   const botX = bx - Math.sin(ang) * 8 * s, botY = by + 78 * s;
   ctx.strokeStyle = "#3d2a16"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(topX, topY);
   ctx.quadraticCurveTo(bx + 42 * s, by, botX, botY); ctx.stroke();
   ctx.strokeStyle = "rgba(240,244,255,0.85)"; ctx.lineWidth = 1.8 * s;
   ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(hx - 6 * s, by); ctx.lineTo(botX, botY); ctx.stroke();
   seg(ctx, hx - 8 * s, by, bx + 52 * s, by, 3.4 * s, "#d8c9a3");
   poly(ctx, [[bx + 52 * s, by - 6 * s], [bx + 70 * s, by], [bx + 52 * s, by + 6 * s]], o.pal.aura);
   glowDot(ctx, bx + 62 * s, by, 20 * s, o.pal.aura, 0.7);
   break;
  }
  case "axe": {
   const tx = hx + Math.cos(ang) * 96 * s, ty = hy + Math.sin(ang) * 96 * s;
   seg(ctx, hx - Math.cos(ang) * 26 * s, hy - Math.sin(ang) * 26 * s, tx, ty, 9 * s, "#3d2a16");
   const px = -Math.sin(ang), py = Math.cos(ang);
   poly(ctx, [
    [tx + px * 6 * s, ty + py * 6 * s],
    [tx + Math.cos(ang) * 30 * s + px * 40 * s, ty + Math.sin(ang) * 30 * s + py * 40 * s],
    [tx + Math.cos(ang) * 44 * s + px * 8 * s, ty + Math.sin(ang) * 44 * s + py * 8 * s],
    [tx + Math.cos(ang) * 30 * s - px * 34 * s, ty + Math.sin(ang) * 30 * s - py * 34 * s],
    [tx - px * 6 * s, ty - py * 6 * s],
   ], "#9aa6c8");
   ctx.strokeStyle = alpha(o.pal.aura, 0.9); ctx.lineWidth = 2.6 * s;
   ctx.beginPath(); ctx.moveTo(tx + Math.cos(ang) * 30 * s + px * 40 * s, ty + Math.sin(ang) * 30 * s + py * 40 * s);
   ctx.lineTo(tx + Math.cos(ang) * 44 * s + px * 8 * s, ty + Math.sin(ang) * 44 * s + py * 8 * s); ctx.stroke();
   break;
  }
  case "spear":
  case "halberd": {
   const tx = hx + Math.cos(ang) * 150 * s, ty = hy + Math.sin(ang) * 150 * s;
   seg(ctx, hx - Math.cos(ang) * 58 * s, hy - Math.sin(ang) * 58 * s, tx, ty, 7 * s, "#2c1c40");
   const px = -Math.sin(ang), py = Math.cos(ang);
   poly(ctx, [
    [tx - px * 8 * s, ty - py * 8 * s],
    [tx + Math.cos(ang) * 42 * s, ty + Math.sin(ang) * 42 * s],
    [tx + px * 8 * s, ty + py * 8 * s],
   ], "#cfd8f2");
   if (o.weapon === "halberd") {
    poly(ctx, [
     [tx - Math.cos(ang) * 8 * s, ty - Math.sin(ang) * 8 * s],
     [tx - Math.cos(ang) * 4 * s + px * 38 * s, ty - Math.sin(ang) * 4 * s + py * 38 * s],
     [tx + Math.cos(ang) * 22 * s + px * 30 * s, ty + Math.sin(ang) * 22 * s + py * 30 * s],
     [tx + Math.cos(ang) * 14 * s, ty + Math.sin(ang) * 14 * s],
    ], "#9aa6c8");
   }
   glowDot(ctx, tx, ty, 26 * s, o.pal.aura, 0.55);
   break;
  }
  default: break;
 }
 if (tier >= 2 && o.weapon !== "none") {
  const tipX = hx + Math.cos(ang) * 118 * s, tipY = hy + Math.sin(ang) * 118 * s;
  glowDot(ctx, tipX, tipY, (34 + tier * 12) * s, glow, 0.55 + Math.sin(t * 5) * 0.16);
  if (tier >= 3) orbitParticles(ctx, tipX, tipY, 40 * s, t, glow, 7);
 }
}

function drawHead(ctx: Ctx, nx: number, ny: number, o: HumanoidOpts, tilt: number) {
 const s = o.s;
 const cx = nx + 4 * s, cy = ny - 24 * s;
 const r = 26.5 * s * (o.head === "orc" || o.head === "demon" ? 1.12 : o.anime ? 1.14 : 1);
 ctx.save();
 ctx.translate(cx, cy);
 ctx.rotate(tilt);
 const t = o.t;
 const hairWave = Math.sin(t * 2.8) * 2.4 * s;

 if (o.head === "skull") {
  ball(ctx, 0, 0, r * 0.92, r, "#ddd6c2");
  poly(ctx, [[-r * 0.55, r * 0.55], [r * 0.62, r * 0.55], [r * 0.45, r * 1.05], [-r * 0.4, r * 1.05]], "#cfc6ae");
  for (let i = 0; i < 4; i++) seg(ctx, -r * 0.36 + i * r * 0.24, r * 0.62, -r * 0.36 + i * r * 0.24, r * 0.98, 2.4 * s, "#8f8672");
  glowDot(ctx, r * 0.34, -r * 0.05, 13 * s, "#ff2244", 0.95);
  glowDot(ctx, -r * 0.3, -r * 0.05, 10 * s, "#ff2244", 0.8);
  ball(ctx, r * 0.34, -r * 0.05, 4.4 * s, 5.4 * s, "#1a0508");
  ball(ctx, -r * 0.3, -r * 0.05, 3.8 * s, 4.8 * s, "#1a0508");
  poly(ctx, [[r * 0.02, r * 0.22], [r * 0.2, r * 0.48], [-r * 0.14, r * 0.48]], "#4a4234");
 } else {
  // rosto com mandíbula
  poly(ctx, [
   [-r * 0.78, -r * 0.55], [r * 0.72, -r * 0.62], [r * 0.88, r * 0.1],
   [r * 0.55, r * 0.78], [r * 0.1, r * 1.02], [-r * 0.5, r * 0.82], [-r * 0.85, r * 0.15],
  ], o.skin);
  // sombra lateral do rosto (volume)
  ctx.globalAlpha = 0.32;
  poly(ctx, [[-r * 0.78, -r * 0.55], [-r * 0.3, -r * 0.6], [-r * 0.34, r * 0.9], [-r * 0.5, r * 0.82], [-r * 0.85, r * 0.15]], shade(o.skin, -70), false);
  ctx.globalAlpha = 1;

  if (o.head === "goblin") {
   poly(ctx, [[-r * 0.7, -r * 0.3], [-r * 1.9, -r * 0.95], [-r * 0.72, r * 0.28]], shade(o.skin, -16));
   poly(ctx, [[r * 0.66, -r * 0.34], [r * 1.55, -r * 0.8], [r * 0.8, r * 0.2]], shade(o.skin, -6));
   poly(ctx, [[r * 0.8, r * 0.18], [r * 1.28, r * 0.42], [r * 0.72, r * 0.5]], shade(o.skin, -22));
  }
  if (o.head === "orc") {
   poly(ctx, [[r * 0.42, r * 0.72], [r * 0.52, r * 0.28], [r * 0.66, r * 0.72]], "#efe6cf");
   poly(ctx, [[r * 0.05, r * 0.8], [r * 0.14, r * 0.42], [r * 0.26, r * 0.8]], "#e2d6ba");
   ctx.strokeStyle = "rgba(20,26,14,0.8)"; ctx.lineWidth = 4 * s;
   ctx.beginPath(); ctx.moveTo(r * 0.08, -r * 0.28); ctx.lineTo(r * 0.72, -r * 0.12); ctx.stroke();
  }
  if (o.head === "demon" || o.head === "god") {
   for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * r * 0.55, -r * 0.72);
    ctx.quadraticCurveTo(dir * r * 1.35, -r * 1.5, dir * r * 1.05, -r * 2.25);
    ctx.quadraticCurveTo(dir * r * 0.72, -r * 1.45, dir * r * 0.28, -r * 0.9);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -r * 2.2, 0, -r * 0.6);
    g.addColorStop(0, o.head === "god" ? "#e8e2d2" : "#3a2430");
    g.addColorStop(1, o.head === "god" ? "#8a7a5c" : "#12060c");
    ctx.fillStyle = g; ctx.fill();
   }
   if (o.head === "demon") {
    glowDot(ctx, r * 0.36, -r * 0.02, 15 * s, "#ff5a00", 0.95);
    poly(ctx, [[r * 0.3, r * 0.66], [r * 0.4, r * 0.34], [r * 0.52, r * 0.66]], "#efe6cf");
   }
  }
  // orelha
  ball(ctx, -r * 0.62, r * 0.08, r * 0.17, r * 0.24, shade(o.skin, -18));
  // nariz (perfil 3/4) + sombra da bochecha
  ctx.strokeStyle = "rgba(120,66,40,0.75)"; ctx.lineWidth = 2.4 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(r * 0.72, r * 0.06); ctx.quadraticCurveTo(r * 0.92, r * 0.3, r * 0.68, r * 0.4); ctx.stroke();
  ctx.globalAlpha = 0.22;
  ball(ctx, r * 0.42, r * 0.34, r * 0.34, r * 0.22, shade(o.skin, -64));
  ctx.globalAlpha = 1;
  // olhos anime: branco, íris gradiente, pupila, brilho, cílio grosso
  const blink = (t % 3.7) > 3.58 ? 0.12 : 1;
  const eyeColor = o.head === "demon" ? "#ffb020" : o.head === "god" ? "#ffe9a8" : o.head === "goblin" || o.head === "orc" ? "#ff2244" : "#6b3a1a";
  const drawEye = (ex: number, ew: number) => {
   if (o.head !== "nero" && o.head !== "helm") glowDot(ctx, ex, 0, 12 * s, eyeColor, 0.85);
   ctx.fillStyle = "#f7f2ea";
   ctx.beginPath(); ctx.ellipse(ex, 0, ew, ew * 1.28 * blink, 0, 0, Math.PI * 2); ctx.fill();
   const ig = ctx.createRadialGradient(ex, -ew * 0.4, ew * 0.15, ex, 0, ew * 1.05);
   ig.addColorStop(0, shade(eyeColor, 88));
   ig.addColorStop(0.55, eyeColor);
   ig.addColorStop(1, shade(eyeColor, -52));
   ctx.fillStyle = ig;
   ctx.beginPath(); ctx.ellipse(ex + ew * 0.14, 0, ew * 0.72, ew * 1.05 * blink, 0, 0, Math.PI * 2); ctx.fill();
   ctx.fillStyle = "#140a06";
   ctx.beginPath(); ctx.ellipse(ex + ew * 0.16, 0, ew * 0.34, ew * 0.62 * blink, 0, 0, Math.PI * 2); ctx.fill();
   ctx.fillStyle = "#ffffff";
   ctx.beginPath(); ctx.arc(ex + ew * 0.34, -ew * 0.42 * blink, ew * 0.24, 0, Math.PI * 2); ctx.fill();
   ctx.beginPath(); ctx.arc(ex - ew * 0.06, ew * 0.4 * blink, ew * 0.13, 0, Math.PI * 2); ctx.fill();
   ctx.strokeStyle = "rgba(12,8,10,0.95)"; ctx.lineWidth = 3.6 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.ellipse(ex, -ew * 0.08, ew * 1.02, ew * 1.3 * blink, 0, Math.PI * 1.08, Math.PI * 1.94); ctx.stroke();
  };
  drawEye(r * 0.38, (o.anime ? 6.1 : 5.4) * s);
  drawEye(-r * 0.3, (o.anime ? 5.3 : 4.7) * s);
  // sobrancelhas determinadas (pegada shounen)
  ctx.strokeStyle = "rgba(16,10,8,0.9)"; ctx.lineWidth = 3.8 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 0.34); ctx.lineTo(r * 0.66, -r * 0.24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.3); ctx.lineTo(-r * 0.08, -r * 0.36); ctx.stroke();
  // boca firme
  ctx.strokeStyle = "rgba(60,26,20,0.92)"; ctx.lineWidth = 2.8 * s;
  ctx.beginPath(); ctx.moveTo(r * 0.16, r * 0.58); ctx.quadraticCurveTo(r * 0.4, r * 0.64, r * 0.64, r * 0.52); ctx.stroke();

  if (o.head === "helm") {
   ctx.beginPath();
   ctx.arc(0, -r * 0.12, r * 1.04, Math.PI * 0.95, Math.PI * 2.05);
   ctx.lineTo(r * 0.95, r * 0.34); ctx.lineTo(-r * 0.95, r * 0.34);
   ctx.closePath();
   const g = ctx.createLinearGradient(-r, -r, r, r * 0.4);
   g.addColorStop(0, shade(o.pal.cloth, 52)); g.addColorStop(0.55, o.pal.cloth); g.addColorStop(1, shade(o.pal.cloth, -58));
   ctx.fillStyle = g; ctx.fill();
   ctx.strokeStyle = alpha(o.pal.accent, 0.9); ctx.lineWidth = 2.6 * s;
   ctx.beginPath(); ctx.moveTo(-r * 0.95, r * 0.34); ctx.lineTo(r * 0.95, r * 0.34); ctx.stroke();
   // pluma ondulando
   ctx.beginPath();
   ctx.moveTo(-r * 0.1, -r * 1.05);
   ctx.quadraticCurveTo(-r * 1.15 + hairWave, -r * 1.5, -r * 1.5 + hairWave * 1.6, -r * 0.55);
   ctx.quadraticCurveTo(-r * 0.8, -r * 0.95, -r * 0.2, -r * 0.82);
   ctx.closePath();
   ctx.fillStyle = o.pal.accent; ctx.fill();
   seg(ctx, r * 0.1, -r * 0.9, r * 0.14, r * 0.3, 5 * s, shade(o.pal.cloth, -30));
  } else if (o.head === "nero" && o.anime) {
   // cabelo anime animalesco: mechas espetadas em camadas, pontas longas atrás
   // voando com o movimento, franja em zigue-zague (Naruto/Demon Slayer)
   // a cor vem da skin equipada (street = preto do Nero)
   const hair = o.pal.hair;
   const bounce = Math.sin(t * 3.4) * 3.2 * s;
   // mechas longas atrás, ondulando
   for (let i = 0; i < 5; i++) {
    const bx = -r * (0.92 - i * 0.3);
    const len = r * (2.05 - i * 0.22);
    const wob = hairWave * (1.5 + i * 0.35) + bounce * 0.5;
    ctx.beginPath();
    ctx.moveTo(bx, -r * 0.72);
    ctx.quadraticCurveTo(bx - r * 0.55 + wob, r * 0.5, bx - r * 0.34 + wob * 1.7, len);
    ctx.quadraticCurveTo(bx + r * 0.05 + wob, r * 0.4, bx + r * 0.24, -r * 0.58);
    ctx.closePath();
    const bg = ctx.createLinearGradient(bx, -r, bx, len);
    bg.addColorStop(0, shade(hair, 44 - i * 9));
    bg.addColorStop(0.6, shade(hair, 8 - i * 6));
    bg.addColorStop(1, shade(o.pal.accent, -88));
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = "rgba(6,3,18,0.6)"; ctx.lineWidth = 1.9 * s; ctx.stroke();
   }
   // massa espetada do topo (pontas grandes e afiadas)
   ctx.beginPath();
   ctx.moveTo(-r * 1.02, r * 0.5);
   ctx.quadraticCurveTo(-r * 1.22, -r * 0.66, -r * 0.86, -r * 1.34);
   ctx.lineTo(-r * 0.44, -r * 1.02);
   ctx.lineTo(-r * 0.2, -r * 1.72);
   ctx.lineTo(r * 0.12, -r * 1.14);
   ctx.lineTo(r * 0.48, -r * 1.66);
   ctx.lineTo(r * 0.72, -r * 1.08);
   ctx.lineTo(r * 1.2, -r * 1.26);
   ctx.quadraticCurveTo(r * 1.14, -r * 0.4, r * 1.0, -r * 0.02);
   ctx.lineTo(r * 0.78, -r * 0.52);
   ctx.lineTo(r * 0.6, -r * 0.06);
   ctx.lineTo(r * 0.38, -r * 0.6);
   ctx.lineTo(r * 0.14, -r * 0.1);
   ctx.lineTo(-r * 0.1, -r * 0.66);
   ctx.lineTo(-r * 0.36, -r * 0.14);
   ctx.lineTo(-r * 0.62, -r * 0.6);
   ctx.lineTo(-r * 0.84, -r * 0.08);
   ctx.quadraticCurveTo(-r * 0.96, r * 0.16, -r * 1.02, r * 0.5);
   ctx.closePath();
   const g = ctx.createLinearGradient(-r, -r * 1.7, r * 0.6, r * 0.4);
   g.addColorStop(0, shade(hair, 86));
   g.addColorStop(0.4, shade(hair, 34));
   g.addColorStop(0.78, hair);
   g.addColorStop(1, shade(hair, -40));
   ctx.fillStyle = g; ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.68)"; ctx.lineWidth = 2.3 * s; ctx.stroke();
   // brilhos seguindo as mechas + reflexo da cor da aura nas pontas
   ctx.lineCap = "round";
   for (const [x0, y0, x1, y1, a] of [
    [-0.68, -1.12, -0.24, -1.5, 0.85], [0.04, -1.3, 0.44, -1.46, 0.75],
    [-0.88, -0.52, -0.44, -0.86, 0.55], [0.42, -0.8, 0.88, -1.0, 0.6],
   ] as [number, number, number, number, number][]) {
    ctx.strokeStyle = alpha(o.pal.accent, a * 0.8);
    ctx.lineWidth = 2.7 * s;
    ctx.beginPath();
    ctx.moveTo(r * x0, r * y0);
    ctx.quadraticCurveTo(r * (x0 + x1) / 2, r * Math.min(y0, y1) - r * 0.16, r * x1, r * y1);
    ctx.stroke();
   }
   // mecha frontal caída + cacho assinatura sobre a testa
   ctx.beginPath();
   ctx.moveTo(r * 0.62, -r * 0.86);
   ctx.quadraticCurveTo(r * 0.94 + hairWave * 0.5, -r * 0.3, r * 0.84 + hairWave * 0.7 + bounce * 0.4, r * 0.34);
   ctx.quadraticCurveTo(r * 0.58, -r * 0.14, r * 0.46, -r * 0.68);
   ctx.closePath();
   ctx.fillStyle = shade(hair, 22); ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.6)"; ctx.lineWidth = 1.9 * s; ctx.stroke();
   ctx.strokeStyle = "rgba(200,215,255,0.65)"; ctx.lineWidth = 2.6 * s;
   ctx.beginPath();
   ctx.arc(r * 0.1, -r * 0.52, r * 0.2, Math.PI * 0.9, Math.PI * 2.15);
   ctx.stroke();
  } else if (o.head === "nero") {
   // cabelo cacheado preto do Nero (estilo avatar): cachos em camadas, franja de cachos
   const hair = "#101016";
   const curl = (cx2: number, cy2: number, cr: number, light: number) => {
    const g = ctx.createRadialGradient(cx2 - cr * 0.35, cy2 - cr * 0.4, cr * 0.15, cx2, cy2, cr * 1.15);
    g.addColorStop(0, shade(hair, 58 + light));
    g.addColorStop(0.55, shade(hair, 20 + light));
    g.addColorStop(1, shade(hair, -30));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx2, cy2, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(6,3,18,0.5)"; ctx.lineWidth = 1.6 * s; ctx.stroke();
    ctx.strokeStyle = "rgba(190,200,230,0.4)"; ctx.lineWidth = 2 * s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(cx2, cy2, cr * 0.62, Math.PI * 1.05, Math.PI * 1.62); ctx.stroke();
   };
   // volume atrás e laterais
   for (const [fx, fy, fr] of [
    [-0.88, -0.28, 0.4], [-0.92, 0.22, 0.36], [-0.8, 0.68, 0.32],
    [0.9, -0.3, 0.38], [0.94, 0.16, 0.33],
   ] as [number, number, number][]) curl(r * fx + hairWave * 0.3, r * fy, r * fr, -8);
   // topo cheio de cachos
   for (const [fx, fy, fr, li] of [
    [-0.72, -0.78, 0.44, 4], [-0.34, -1.02, 0.5, 14], [0.08, -1.1, 0.54, 20],
    [0.5, -1.0, 0.5, 14], [0.84, -0.72, 0.42, 2], [-0.52, -0.52, 0.42, 8],
    [0.66, -0.5, 0.42, 6],
   ] as [number, number, number, number][]) curl(r * fx + hairWave * 0.4, r * fy, r * fr, li);
   // franja de cachos sobre a testa (acima dos óculos)
   for (const [fx, fy, fr] of [
    [-0.58, -0.34, 0.3], [-0.2, -0.44, 0.33], [0.2, -0.46, 0.34], [0.58, -0.36, 0.31], [0.86, -0.16, 0.27],
   ] as [number, number, number][]) curl(r * fx + hairWave * 0.5, r * fy, r * fr, 10);
  } else {
   // cabelo shounen: mechas espetadas em camadas com brilho, ondulando
   const hair = o.pal.hair;
   // mechas longas atrás
   for (let i = 0; i < 4; i++) {
    const bx = -r * (0.8 - i * 0.24);
    ctx.beginPath();
    ctx.moveTo(bx, -r * 0.62);
    ctx.quadraticCurveTo(bx - r * 0.4 + hairWave, r * 0.45, bx - r * 0.2 + hairWave * 1.6, r * (1.45 - i * 0.18));
    ctx.quadraticCurveTo(bx + r * 0.12, r * 0.35, bx + r * 0.16, -r * 0.5);
    ctx.closePath();
    const bg = ctx.createLinearGradient(bx, -r, bx, r * 1.4);
    bg.addColorStop(0, shade(hair, 26 - i * 8));
    bg.addColorStop(1, shade(hair, -58));
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = "rgba(6,3,18,0.55)"; ctx.lineWidth = 1.8 * s; ctx.stroke();
   }
   // massa superior com pontas
   ctx.beginPath();
   ctx.moveTo(-r * 0.98, r * 0.42);
   ctx.quadraticCurveTo(-r * 1.14, -r * 0.7, -r * 0.72, -r * 1.24);
   ctx.lineTo(-r * 0.34, -r * 0.96);
   ctx.lineTo(-r * 0.06, -r * 1.52);
   ctx.lineTo(r * 0.24, -r * 1.08);
   ctx.lineTo(r * 0.62, -r * 1.44);
   ctx.lineTo(r * 0.78, -r * 1.0);
   ctx.lineTo(r * 1.14, -r * 1.12);
   ctx.quadraticCurveTo(r * 1.06, -r * 0.44, r * 0.96, -r * 0.1);
   ctx.lineTo(r * 0.72, -r * 0.52);
   ctx.lineTo(r * 0.52, -r * 0.12);
   ctx.lineTo(r * 0.3, -r * 0.58);
   ctx.lineTo(r * 0.06, -r * 0.18);
   ctx.lineTo(-r * 0.2, -r * 0.62);
   ctx.lineTo(-r * 0.48, -r * 0.2);
   ctx.lineTo(-r * 0.74, -r * 0.56);
   ctx.quadraticCurveTo(-r * 0.9, -r * 0.05, -r * 0.98, r * 0.42);
   ctx.closePath();
   const g = ctx.createLinearGradient(-r, -r * 1.5, r * 0.5, r * 0.4);
   g.addColorStop(0, shade(hair, 72));
   g.addColorStop(0.42, shade(hair, 22));
   g.addColorStop(0.75, hair);
   g.addColorStop(1, shade(hair, -52));
   ctx.fillStyle = g; ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.62)"; ctx.lineWidth = 2.2 * s; ctx.stroke();
   // fios de brilho seguindo as mechas
   ctx.lineCap = "round";
   for (const [x0, y0, x1, y1, a] of [
    [-0.6, -1.06, -0.16, -1.34, 0.75], [0.02, -1.18, 0.5, -1.28, 0.65],
    [-0.78, -0.5, -0.34, -0.78, 0.5], [0.34, -0.72, 0.8, -0.86, 0.55],
   ] as [number, number, number, number, number][]) {
    ctx.strokeStyle = alpha(o.pal.accent, a * 0.75);
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(r * x0, r * y0);
    ctx.quadraticCurveTo(r * (x0 + x1) / 2, r * Math.min(y0, y1) - r * 0.14, r * x1, r * y1);
    ctx.stroke();
   }
   // mecha frontal caída sobre a testa
   ctx.beginPath();
   ctx.moveTo(r * 0.58, -r * 0.78);
   ctx.quadraticCurveTo(r * 0.86 + hairWave * 0.4, -r * 0.3, r * 0.78 + hairWave * 0.5, r * 0.22);
   ctx.quadraticCurveTo(r * 0.56, -r * 0.18, r * 0.44, -r * 0.62);
   ctx.closePath();
   ctx.fillStyle = shade(hair, 12); ctx.fill();
   ctx.strokeStyle = "rgba(6,3,18,0.55)"; ctx.lineWidth = 1.8 * s; ctx.stroke();
  }
  if (o.glasses) {
   // óculos retangulares pretos (avatar do Nero): armação grossa + haste
   ctx.fillStyle = "rgba(160,200,255,0.1)";
   ctx.fillRect(r * 0.08, -r * 0.26, r * 0.58, r * 0.46);
   ctx.fillRect(-r * 0.62, -r * 0.26, r * 0.54, r * 0.46);
   ctx.strokeStyle = "#08080e"; ctx.lineWidth = 4.6 * s; ctx.lineJoin = "round";
   ctx.strokeRect(r * 0.08, -r * 0.26, r * 0.58, r * 0.46);
   ctx.strokeRect(-r * 0.62, -r * 0.26, r * 0.54, r * 0.46);
   ctx.lineWidth = 4 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(-r * 0.08, -r * 0.14); ctx.lineTo(r * 0.08, -r * 0.14); ctx.stroke();
   ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.18); ctx.lineTo(-r * 0.92, -r * 0.1); ctx.stroke();
   ctx.strokeStyle = "rgba(200,230,255,0.55)"; ctx.lineWidth = 2.4 * s;
   ctx.beginPath(); ctx.moveTo(r * 0.18, r * 0.16); ctx.lineTo(r * 0.5, -r * 0.2); ctx.stroke();
   ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.16); ctx.lineTo(-r * 0.24, -r * 0.2); ctx.stroke();
  }
  /* acessório assinatura da skin equipada */
  if (o.head === "nero" && o.pal.style) {
   const acc = o.pal.accent;
   switch (o.pal.style) {
    case "ninja": {
     poly(ctx, [[-r * 1.02, -r * 0.62], [r * 1.02, -r * 0.7], [r * 0.98, -r * 0.3], [-r * 0.98, -r * 0.24]], "#1e3a5f");
     poly(ctx, [[-r * 0.42, -r * 0.64], [r * 0.5, -r * 0.66], [r * 0.48, -r * 0.32], [-r * 0.4, -r * 0.3]], "#c8cede");
     ctx.strokeStyle = "#1e3a5f"; ctx.lineWidth = 2.6 * s;
     ctx.beginPath(); ctx.arc(r * 0.04, -r * 0.48, r * 0.13, 0.4, Math.PI * 1.9); ctx.stroke();
     const wob = Math.sin(t * 3.2) * r * 0.14;
     poly(ctx, [[-r * 0.98, -r * 0.5], [-r * 1.7, -r * 0.1 + wob], [-r * 1.5, r * 0.34 + wob], [-r * 0.92, -r * 0.16]], "#1e3a5f");
     poly(ctx, [[-r * 0.9, r * 0.34], [r * 0.92, r * 0.3], [r * 0.6, r * 1.0], [-r * 0.55, r * 1.0]], shade(o.pal.clothDark, 18));
     break;
    }
    case "pirata": {
     ctx.beginPath();
     ctx.ellipse(0, -r * 0.86, r * 1.5, r * 0.42, -0.08, 0, Math.PI * 2);
     ctx.fillStyle = shade(o.pal.cloth, -18); ctx.fill();
     ctx.strokeStyle = alpha(acc, 0.95); ctx.lineWidth = 3.4 * s; ctx.stroke();
     poly(ctx, [[-r * 0.78, -r * 0.9], [-r * 0.6, -r * 1.62], [r * 0.66, -r * 1.62], [r * 0.82, -r * 0.9]], shade(o.pal.cloth, 16));
     ball(ctx, r * 0.06, -r * 1.26, r * 0.24, r * 0.24, "#e8e2d2");
     ball(ctx, -r * 0.02, -r * 1.3, r * 0.07, r * 0.09, "#14101e");
     ball(ctx, r * 0.15, -r * 1.3, r * 0.07, r * 0.09, "#14101e");
     break;
    }
    case "rei": {
     for (let i = 0; i < 5; i++) {
      const fx = (i / 4 - 0.5) * 1.5;
      poly(ctx, [[fx * r - r * 0.14, -r * 1.08], [fx * r, -r * (1.72 - Math.abs(fx) * 0.5)], [fx * r + r * 0.14, -r * 1.08]], "#e8c96a");
     }
     poly(ctx, [[-r * 0.88, -r * 1.14], [r * 0.88, -r * 1.14], [r * 0.8, -r * 0.82], [-r * 0.8, -r * 0.82]], "#c9a227");
     ball(ctx, 0, -r * 0.98, r * 0.13, r * 0.13, acc);
     glowDot(ctx, 0, -r * 0.98, r * 0.5, acc, 0.7);
     break;
    }
    case "demonio": {
     for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.55, -r * 0.85);
      ctx.quadraticCurveTo(dir * r * 1.4, -r * 1.55, dir * r * 1.08, -r * 2.3);
      ctx.quadraticCurveTo(dir * r * 0.7, -r * 1.5, dir * r * 0.26, -r * 1.0);
      ctx.closePath();
      const hg2 = ctx.createLinearGradient(0, -r * 2.3, 0, -r * 0.8);
      hg2.addColorStop(0, shade(acc, 30)); hg2.addColorStop(1, "#160a12");
      ctx.fillStyle = hg2; ctx.fill();
      ctx.strokeStyle = "rgba(6,3,18,0.6)"; ctx.lineWidth = 2 * s; ctx.stroke();
     }
     glowDot(ctx, r * 0.38, 0, 13 * s, "#ff2244", 0.9);
     break;
    }
    case "elfo": {
     poly(ctx, [[-r * 0.72, -r * 0.18], [-r * 1.85, -r * 0.78], [-r * 0.8, r * 0.3]], shade(o.skin, -8));
     poly(ctx, [[r * 0.74, -r * 0.2], [r * 1.6, -r * 0.66], [r * 0.84, r * 0.26]], shade(o.skin, 4));
     ball(ctx, -r * 1.62, -r * 0.62, r * 0.09, r * 0.09, acc);
     break;
    }
    case "mecha": {
     poly(ctx, [[-r * 0.95, -r * 0.34], [r * 1.0, -r * 0.4], [r * 0.96, r * 0.16], [-r * 0.9, r * 0.2]], "#14141f");
     ctx.strokeStyle = alpha(acc, 0.98); ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
     ctx.beginPath(); ctx.moveTo(-r * 0.78, -r * 0.08); ctx.lineTo(r * 0.86, -r * 0.14); ctx.stroke();
     glowDot(ctx, r * 0.3, -r * 0.1, 22 * s, acc, 0.8);
     poly(ctx, [[-r * 0.3, -r * 1.0], [0, -r * 1.85], [r * 0.3, -r * 1.0]], shade(acc, -20));
     break;
    }
    case "vampiro": {
     poly(ctx, [[-r * 1.15, r * 1.15], [-r * 0.92, -r * 0.5], [-r * 0.55, r * 0.72]], shade(o.pal.cloth, -26));
     poly(ctx, [[r * 1.12, r * 1.1], [r * 0.9, -r * 0.42], [r * 0.58, r * 0.7]], shade(o.pal.cloth, -14));
     poly(ctx, [[r * 0.3, r * 0.6], [r * 0.4, r * 0.98], [r * 0.52, r * 0.58]], "#ffffff");
     poly(ctx, [[-r * 0.06, r * 0.62], [r * 0.02, r * 0.94], [r * 0.14, r * 0.6]], "#f2ede2");
     glowDot(ctx, r * 0.38, 0, 12 * s, "#ff2244", 0.85);
     break;
    }
    case "anjo": {
     ctx.save();
     ctx.translate(0, -r * 1.78 + Math.sin(t * 2.4) * 2.4 * s);
     ctx.rotate(-0.14);
     ctx.strokeStyle = "rgba(255,220,120,0.98)"; ctx.lineWidth = 5.4 * s;
     ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
     ctx.restore();
     glowDot(ctx, 0, -r * 1.78, 36 * s, "#ffc93c", 0.45);
     break;
    }
    case "cyber": {
     ctx.strokeStyle = alpha(acc, 0.95); ctx.lineWidth = 3 * s; ctx.lineCap = "round";
     ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.72); ctx.lineTo(r * 0.2, -r * 1.18); ctx.lineTo(r * 0.78, -r * 0.6); ctx.stroke();
     ctx.beginPath(); ctx.moveTo(r * 0.72, r * 0.3); ctx.lineTo(r * 0.4, r * 0.78); ctx.stroke();
     ball(ctx, r * 0.86, -r * 0.34, r * 0.1, r * 0.1, acc);
     glowDot(ctx, r * 0.86, -r * 0.34, 18 * s, acc, 0.85);
     break;
    }
    case "samurai": {
     ball(ctx, -r * 0.12, -r * 1.62, r * 0.34, r * 0.3, o.pal.hair);
     ctx.strokeStyle = alpha(acc, 0.95); ctx.lineWidth = 3.6 * s; ctx.lineCap = "round";
     ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 1.5); ctx.quadraticCurveTo(-r * 0.12, -r * 1.34, r * 0.18, -r * 1.52); ctx.stroke();
     poly(ctx, [[-r * 0.95, -r * 0.42], [r * 0.98, -r * 0.48], [r * 0.94, -r * 0.22], [-r * 0.92, -r * 0.16]], shade(acc, -34));
     break;
    }
    default: break;
   }
  }
  if (o.halo) {
   ctx.save();
   ctx.translate(0, -r * 1.62 + Math.sin(t * 2.4) * 2.4 * s);
   ctx.rotate(-0.14);
   ctx.strokeStyle = "rgba(255,220,120,0.95)"; ctx.lineWidth = 5 * s;
   ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r * 0.3, 0, 0.25, Math.PI * 1.72); ctx.stroke();
   ctx.strokeStyle = "rgba(255,220,120,0.4)";
   ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r * 0.3, 0, Math.PI * 1.8, Math.PI * 2.2); ctx.stroke();
   ctx.restore();
   glowDot(ctx, 0, -r * 1.62, 34 * s, "#ffc93c", 0.4);
  }
 }
 ctx.restore();
}

/* ---------- dragão articulado (montaria do Nero / chefão / montarias) ---------- */

interface DragonOpts {
 x: number; ground: number; s: number;
 body: string; belly: string; accent: string; aura: string;
 pose: Pose; t: number; p: number;
 rider?: Rider;
 armor?: boolean; breath?: boolean; crest?: "ice" | "storm" | "gold";
}

function drawDragon(ctx: Ctx, o: DragonOpts) {
 const { t, pose, p, s } = o;
 let bob = Math.sin(t * 2) * 2.4 * s;
 let headSway = Math.sin(t * 1.3) * 0.05;
 let jaw = 0.06 + Math.max(0, Math.sin(t * 0.9)) * 0.1;
 let wingFlap = 0.5 + Math.sin(t * 1.9) * 0.26;
 let lunge = 0, flash = 0, fall = 0, breathK = 0;
 let riderArm = 0.42, riderWeapon = -0.72, riderLean = 0.08, castK = 0;
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.25;

 if (walking) {
  bob = -Math.abs(Math.cos(ph)) * 6 * s + 2 * s;
  headSway = Math.sin(ph) * 0.07;
  wingFlap = 0.5 + Math.sin(t * 2.8) * 0.34;
  jaw = 0.1;
  riderLean = 0.16;
 } else if (pose === "attack") {
  const strike = clamp01((p - 0.3) / 0.3);
  const sw = swingCurve(p);
  lunge = lerp(-8, 34, strike) * s * (p > 0.64 ? 1 - smooth((p - 0.64) / 0.36) * 0.85 : 1);
  jaw = lerp(0.55, 0.04, strike);
  wingFlap = lerp(0.95, 0.12, strike);
  riderArm = lerp(-2.4, 1.0, (sw + 1) / 2);
  riderWeapon = lerp(-2.55, 0.9, (sw + 1) / 2);
  riderLean = lerp(-0.06, 0.34, strike);
  breathK = o.breath ? Math.sin(clamp01((p - 0.34) / 0.4) * Math.PI) : 0;
  bob = -Math.sin(clamp01(p) * Math.PI) * 5 * s;
 } else if (pose === "cast") {
  castK = smooth(p / 0.4) * (p > 0.78 ? 1 - smooth((p - 0.78) / 0.22) : 1);
  riderArm = lerp(0.42, -2.8, castK);
  riderWeapon = lerp(-0.72, -1.7, castK);
  riderLean = lerp(0.08, -0.14, castK);
  wingFlap = lerp(0.5, 1, castK);
  jaw = 0.3 * castK;
  breathK = o.breath ? castK : 0;
  bob = -castK * 6 * s;
 } else if (pose === "hurt") {
  const k = Math.sin(clamp01(p) * Math.PI);
  lunge = -22 * k * s;
  headSway = -0.22 * k;
  jaw = 0.5 * k;
  flash = k;
  riderLean = 0.08 - 0.3 * k;
  riderArm = 0.42 - 0.9 * k;
  wingFlap = 0.9;
 } else if (pose === "die") {
  fall = smooth(p);
  jaw = 0.4 * fall;
  wingFlap = 0.08;
  bob = fall * 34 * s;
  riderLean = 0.08 + 0.5 * fall;
 } else if (pose === "victory") {
  bob = -Math.abs(Math.sin(t * 4.2)) * 8 * s;
  wingFlap = 0.55 + Math.sin(t * 5) * 0.4;
  jaw = 0.3;
  riderArm = -2.9; riderWeapon = -1.7; riderLean = -0.08;
 }

 const ground = o.ground;
 const hipX = o.x - 52 * s + lunge * 0.4;
 const chestX = o.x + 58 * s + lunge;
 const bodyY = ground - 126 * s + bob;
 const hipY = bodyY + 8 * s;
 const chestY = bodyY - 6 * s;

 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;

 /* cauda segmentada ondulando */
 const tailPts: [number, number][] = [];
 for (let i = 0; i <= 6; i++) {
  const k = i / 6;
  tailPts.push([
   hipX - 34 * s - k * 128 * s,
   hipY + 6 * s + Math.sin(k * 2.6 - t * (walking ? 5 : 2.6)) * 17 * s * k + k * k * 52 * s,
  ]);
 }
 for (let i = tailPts.length - 2; i >= 0; i--) {
  const a = tailPts[i]!, b = tailPts[i + 1]!;
  seg(ctx, a[0], a[1], b[0], b[1], (34 - i * 4.4) * s, shade(o.body, -i * 5));
 }
 const tailTip = tailPts[tailPts.length - 1]!;
 poly(ctx, [[tailTip[0] + 8 * s, tailTip[1] - 16 * s], [tailTip[0] - 30 * s, tailTip[1] + 2 * s], [tailTip[0] + 6 * s, tailTip[1] + 18 * s]], o.accent);

 /* asa de trás */
 dragonWing(ctx, chestX - 26 * s, chestY - 44 * s, 196 * s, Math.max(0, wingFlap - 0.16), shade(o.body, -34), o.accent);

 /* patas: pares diagonais no trote, plantadas no chão */
 const legPose = (phase: number, stanceOff: number) => {
  if (walking) {
   const sw = Math.sin(ph + phase);
   const lift = Math.max(0, Math.cos(ph + phase)) * 26 * s;
   return { footX: stanceOff + sw * 44 * s, footY: ground - lift, kneeBend: 14 * s + lift * 0.7 };
  }
  if (pose === "attack") return { footX: stanceOff + (stanceOff > 0 ? 26 : -20) * s, footY: ground, kneeBend: 18 * s };
  return { footX: stanceOff, footY: ground, kneeBend: 13 * s + Math.sin(t * 2 + phase) * 2 * s };
 };
 const drawPaw = (shX: number, shY: number, phase: number, stanceOff: number, back: boolean, front: boolean) => {
  const lp = legPose(phase, stanceOff);
  const footX = shX + lp.footX, footY = lp.footY - fall * 6 * s;
  const kneeX = (shX + footX) / 2 + (front ? -lp.kneeBend : lp.kneeBend);
  const kneeY = (shY + footY) / 2 + 6 * s;
  const col = back ? shade(o.body, -38) : o.body;
  limb(ctx, shX, shY, kneeX, kneeY, (front ? 36 : 46) * s, 22 * s, col, 0.36);
  limb(ctx, kneeX, kneeY, footX, footY - 8 * s, 24 * s, 16 * s, shade(col, 10), 0.3);
  // pé com garras no chão
  ball(ctx, footX + 6 * s, footY - 6 * s, 15 * s, 9 * s, shade(col, 4));
  for (let i = 0; i < 3; i++) {
   poly(ctx, [
    [footX + (12 + i * 8) * s, footY - 9 * s],
    [footX + (30 + i * 8) * s, footY - 1 * s],
    [footX + (12 + i * 8) * s, footY + 1 * s],
   ], "#e8e2d2");
  }
  if (walking && lp.footY > ground - 4 * s) {
   ctx.globalAlpha = 0.35;
   ball(ctx, footX - 16 * s, ground - 4 * s, 22 * s, 8 * s, "#8a7ab8");
   ctx.globalAlpha = 1;
  }
 };
 drawPaw(hipX - 6 * s, hipY + 26 * s, Math.PI, -16 * s, true, false);
 drawPaw(chestX - 4 * s, chestY + 30 * s, 0, 14 * s, true, true);

 /* corpo esculpido numa massa só: dorso curvo, peito largo, ventre */
 ctx.beginPath();
 ctx.moveTo(hipX - 66 * s, hipY - 18 * s);
 ctx.quadraticCurveTo(hipX - 40 * s, bodyY - 66 * s, (hipX + chestX) / 2, bodyY - 62 * s);
 ctx.quadraticCurveTo(chestX + 30 * s, chestY - 66 * s, chestX + 62 * s, chestY - 26 * s);
 ctx.quadraticCurveTo(chestX + 72 * s, chestY + 22 * s, chestX + 34 * s, chestY + 50 * s);
 ctx.quadraticCurveTo((hipX + chestX) / 2, bodyY + 62 * s, hipX - 30 * s, hipY + 48 * s);
 ctx.quadraticCurveTo(hipX - 74 * s, hipY + 30 * s, hipX - 66 * s, hipY - 18 * s);
 ctx.closePath();
 const bodyG = ctx.createLinearGradient(hipX, bodyY - 70 * s, hipX + 40 * s, bodyY + 64 * s);
 bodyG.addColorStop(0, shade(o.body, 66));
 bodyG.addColorStop(0.38, shade(o.body, 20));
 bodyG.addColorStop(0.72, o.body);
 bodyG.addColorStop(1, shade(o.body, -70));
 ctx.fillStyle = bodyG;
 ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)";
 ctx.lineWidth = 2.6 * s;
 ctx.stroke();
 // coxa/haunch e ombro musculosos
 ball(ctx, hipX - 8 * s, hipY + 12 * s, 44 * s, 48 * s, shade(o.body, 16), 0.35);
 ball(ctx, chestX + 16 * s, chestY + 14 * s, 40 * s, 46 * s, shade(o.body, 26), -0.3);
 // luz de borda no dorso
 ctx.strokeStyle = "rgba(220,200,255,0.5)";
 ctx.lineWidth = 3 * s;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(hipX - 52 * s, bodyY - 44 * s);
 ctx.quadraticCurveTo((hipX + chestX) / 2, bodyY - 64 * s, chestX + 44 * s, chestY - 48 * s);
 ctx.stroke();
 for (let i = 0; i < 5; i++) {
  const bx = lerp(hipX - 26 * s, chestX + 30 * s, i / 4);
  ctx.strokeStyle = alpha(o.belly, 0.62);
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.arc(bx, bodyY + 16 * s, 34 * s, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();
 }
 // escamas
 ctx.strokeStyle = "rgba(0,0,0,0.28)";
 ctx.lineWidth = 2 * s;
 for (let row = 0; row < 3; row++) {
  for (let i = 0; i < 6; i++) {
   const sx = hipX - 30 * s + i * 26 * s + (row % 2) * 12 * s;
   const sy = bodyY - 30 * s + row * 24 * s;
   ctx.beginPath();
   ctx.arc(sx, sy, 13 * s, Math.PI * 0.15, Math.PI * 0.85);
   ctx.stroke();
  }
 }
 // espinhos dorsais por tipo de dragão: cristal de gelo, barbatana de tempestade ou ouro
 for (let i = 0; i < 7; i++) {
  const k = i / 6;
  const sx = lerp(hipX - 44 * s, chestX + 30 * s, k);
  const sy = bodyY - 50 * s + Math.sin(k * Math.PI) * -9 * s;
  const hgt = (o.crest === "ice" ? 52 : o.crest === "storm" ? 40 : 30) - Math.abs(k - 0.5) * 24;
  if (o.crest === "storm") {
   ctx.beginPath();
   ctx.moveTo(sx - 14 * s, sy + 10 * s);
   ctx.quadraticCurveTo(sx - 4 * s, sy - hgt * s, sx + 16 * s, sy - hgt * 0.55 * s);
   ctx.quadraticCurveTo(sx + 8 * s, sy - 6 * s, sx + 14 * s, sy + 10 * s);
   ctx.closePath();
   const fg = ctx.createLinearGradient(sx, sy - hgt * s, sx, sy + 10 * s);
   fg.addColorStop(0, "rgba(233,213,255,0.95)");
   fg.addColorStop(1, alpha(o.accent, 0.55));
   ctx.fillStyle = fg; ctx.fill();
  } else {
   poly(ctx, [[sx - 11 * s, sy + 9 * s], [sx - 2 * s, sy - hgt * s], [sx + 7 * s, sy - hgt * 0.55 * s], [sx + 14 * s, sy + 9 * s]], o.crest === "ice" ? "#bfefff" : shade(o.accent, -14));
   if (o.crest === "ice") glowDot(ctx, sx, sy - hgt * 0.7 * s, 18 * s, "#38b6ff", 0.6);
  }
 }
 if (o.crest === "storm") orbitParticles(ctx, (hipX + chestX) / 2, bodyY - 70 * s, 110 * s, t * 1.4, "#c084fc", 8);
 if (o.armor) {
  // armadura dourada no peito e quadril
  ball(ctx, chestX + 30 * s, chestY + 10 * s, 23 * s, 30 * s, "#6e5510");
  ball(ctx, chestX + 34 * s, chestY + 4 * s, 16 * s, 22 * s, "#a8841a");
  ctx.strokeStyle = alpha(o.aura, 0.9); ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(chestX + 22 * s, chestY + 2 * s, 32 * s, -0.7, 1.1); ctx.stroke();
  ball(ctx, chestX + 34 * s, chestY + 4 * s, 9 * s, 9 * s, o.aura);
 }

 /* patas da frente (lado do espectador) */
 drawPaw(hipX + 8 * s, hipY + 30 * s, 0, -8 * s, false, false);
 drawPaw(chestX + 12 * s, chestY + 34 * s, Math.PI, 20 * s, false, true);

 /* pescoço segmentado + cabeça com mandíbula */
 const neckBaseX = chestX + 36 * s, neckBaseY = chestY - 34 * s;
 const headX = chestX + 104 * s + Math.sin(headSway) * 30 * s;
 const headY = chestY - 118 * s + Math.cos(headSway) * 8 * s + (walking ? Math.sin(ph) * 5 * s : 0);
 for (let i = 0; i < 4; i++) {
  const k0 = i / 4, k1 = (i + 1) / 4;
  const curve = (k: number): [number, number] => [
   lerp(neckBaseX, headX, k) + Math.sin(k * Math.PI) * 16 * s,
   lerp(neckBaseY, headY, k),
  ];
  const a = curve(k0), b = curve(k1);
  limb(ctx, a[0], a[1], b[0], b[1], (62 - i * 8) * s, (54 - i * 8) * s, shade(o.body, 8 + i * 5), 0.5);
  poly(ctx, [[a[0] - 12 * s, a[1] - 16 * s], [a[0] - 26 * s, a[1] - 40 * s], [a[0] + 4 * s, a[1] - 22 * s]], shade(o.accent, -14));
 }
 // crânio
 ball(ctx, headX, headY, 46 * s, 36 * s, shade(o.body, 16), -0.15);
 // focinho superior
 poly(ctx, [
  [headX + 8 * s, headY - 26 * s],
  [headX + 76 * s, headY - 8 * s],
  [headX + 82 * s, headY + 6 * s],
  [headX + 30 * s, headY + 14 * s],
  [headX - 6 * s, headY + 8 * s],
 ], shade(o.body, 22));
 // chifres varridos
 for (const [off, col] of [[0, "#e8e2d2"], [14, "#cbbfa2"]] as [number, string][]) {
  ctx.beginPath();
  ctx.moveTo(headX - 14 * s, headY - 24 * s + off * s * 0.4);
  ctx.quadraticCurveTo(headX - 62 * s, headY - 52 * s + off * s, headX - 88 * s, headY - 30 * s + off * s);
  ctx.quadraticCurveTo(headX - 52 * s, headY - 30 * s + off * s, headX - 4 * s, headY - 10 * s + off * s * 0.4);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
 }
 // dentes superiores
 for (let i = 0; i < 4; i++) {
  const tx = headX + (34 + i * 13) * s;
  poly(ctx, [[tx, headY + 10 * s], [tx + 6 * s, headY + 10 * s], [tx + 3 * s, headY + 24 * s]], "#f2ecd8");
 }
 poly(ctx, [[headX + 66 * s, headY + 4 * s], [headX + 74 * s, headY + 4 * s], [headX + 70 * s, headY + 30 * s]], "#f2ecd8");
 // mandíbula articulada
 ctx.save();
 ctx.translate(headX + 6 * s, headY + 12 * s);
 ctx.rotate(jaw);
 poly(ctx, [
  [-16 * s, -2 * s], [58 * s, 2 * s], [72 * s, 10 * s], [40 * s, 20 * s], [-8 * s, 16 * s],
 ], shade(o.body, -8));
 for (let i = 0; i < 3; i++) {
  const tx = (26 + i * 14) * s;
  poly(ctx, [[tx, 4 * s], [tx + 6 * s, 4 * s], [tx + 3 * s, -8 * s]], "#f2ecd8");
 }
 ctx.restore();
 // olho brilhante + sobrancelha óssea
 glowDot(ctx, headX + 22 * s, headY - 12 * s, 20 * s, "#ff2244", 0.9);
 ball(ctx, headX + 22 * s, headY - 12 * s, 6 * s, 7.5 * s, "#ffb020");
 ball(ctx, headX + 23 * s, headY - 12 * s, 2.6 * s, 5.5 * s, "#14060a");
 poly(ctx, [[headX + 2 * s, headY - 26 * s], [headX + 40 * s, headY - 30 * s], [headX + 34 * s, headY - 18 * s], [headX + 6 * s, headY - 16 * s]], shade(o.body, -16));
 // fumaça das narinas no idle
 if (pose === "idle") {
  for (let i = 0; i < 3; i++) {
   const k = ((t * 0.55 + i / 3) % 1);
   ctx.globalAlpha = (1 - k) * 0.32;
   ball(ctx, headX + 84 * s + k * 30 * s, headY - 2 * s - k * 26 * s, (6 + k * 13) * s, (5 + k * 10) * s, "#9a8fc0");
  }
  ctx.globalAlpha = 1;
 }
 // sopro elemental
 if (breathK > 0.03) {
  const mx = headX + 84 * s, my = headY + 8 * s;
  const g = ctx.createLinearGradient(mx, my, mx + 190 * s, my + 26 * s);
  g.addColorStop(0, alpha("#ffffff", 0.9 * breathK));
  g.addColorStop(0.3, alpha(o.aura, 0.75 * breathK));
  g.addColorStop(1, alpha(o.aura, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(mx, my - 8 * s);
  ctx.quadraticCurveTo(mx + 120 * s, my - 34 * s * breathK, mx + 196 * s, my + 6 * s);
  ctx.quadraticCurveTo(mx + 120 * s, my + 44 * s * breathK, mx, my + 16 * s);
  ctx.closePath(); ctx.fill();
  orbitParticles(ctx, mx + 90 * s, my + 6 * s, 44 * s, t * 1.6, o.aura, 8);
 }

 /* asa da frente */
 dragonWing(ctx, chestX - 8 * s, chestY - 58 * s, 204 * s, wingFlap, shade(o.body, 14), o.accent);

 /* cavaleiro montado */
 if (o.rider) {
  const pal = o.rider.pal;
  const saddleX = (hipX + chestX) / 2 + 2 * s;
  const saddleY = bodyY - 52 * s;
  // sela
  poly(ctx, [[saddleX - 34 * s, saddleY + 14 * s], [saddleX + 36 * s, saddleY + 10 * s], [saddleX + 28 * s, saddleY - 8 * s], [saddleX - 26 * s, saddleY - 10 * s]], "#4a2410");
  ctx.strokeStyle = alpha("#c9a227", 0.9); ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.moveTo(saddleX - 32 * s, saddleY + 12 * s); ctx.lineTo(saddleX + 34 * s, saddleY + 8 * s); ctx.stroke();

  const riderBob = walking ? Math.sin(ph * 2) * 3.4 * s : Math.sin(t * 2.2) * 1.6 * s;
  const rHipX = saddleX, rHipY = saddleY - 16 * s + riderBob;
  const rShX = rHipX + Math.sin(riderLean) * 72 * s;
  const rShY = rHipY - Math.cos(riderLean) * 72 * s;
  // capa do cavaleiro fluindo
  cape(ctx, rShX - 6 * s, rShY, 132 * s, 52 * s, t, shade(pal.aura, -72), pal.accent, walking ? 0.5 : castK * 0.7, walking ? 1.9 : 1.2);
  // perna montada (coxa p/ frente, canela p/ baixo, bota no estribo)
  const kneeX = rHipX + 40 * s, kneeY = rHipY + 30 * s;
  const footX = rHipX + 26 * s, footY = rHipY + 86 * s;
  seg(ctx, rHipX, rHipY, kneeX, kneeY, 24 * s, pal.clothDark);
  seg(ctx, kneeX, kneeY, footX, footY, 18 * s, shade(pal.clothDark, 14));
  poly(ctx, [[footX - 8 * s, footY - 8 * s], [footX + 24 * s, footY + 2 * s], [footX + 22 * s, footY + 9 * s], [footX - 10 * s, footY + 8 * s]], "#14101e");
  // tronco
  poly(ctx, [
   [rShX - 29 * s, rShY], [rShX + 32 * s, rShY + 4 * s],
   [rHipX + 21 * s, rHipY + 8 * s], [rHipX - 20 * s, rHipY + 6 * s],
  ], shade(pal.cloth, 16));
  poly(ctx, [
   [rShX + 24 * s, rShY + 6 * s], [rHipX + 16 * s, rHipY + 2 * s],
   [rHipX - 2 * s, rHipY], [rShX + 2 * s, rShY + 4 * s],
  ], shade(pal.cloth, 28));
  ctx.strokeStyle = alpha(pal.accent, 0.95); ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(rShX + 16 * s, rShY + 12 * s); ctx.lineTo(rHipX + 10 * s, rHipY - 2 * s); ctx.stroke();
  ball(ctx, (rShX + rHipX) / 2 + 6 * s, (rShY + rHipY) / 2, 6.4 * s, 6.4 * s, pal.accent);
  // braço das rédeas
  const reinElbowX = rShX + 30 * s, reinElbowY = rShY + 34 * s;
  const reinHandX = rShX + 56 * s, reinHandY = rShY + 52 * s;
  seg(ctx, rShX - 6 * s, rShY + 8 * s, reinElbowX, reinElbowY, 19 * s, shade(pal.cloth, -18));
  seg(ctx, reinElbowX, reinElbowY, reinHandX, reinHandY, 15 * s, shade(pal.cloth, -4));
  ball(ctx, reinHandX, reinHandY, 8.4 * s, 8.4 * s, "#d9a37e");
  ctx.strokeStyle = "rgba(60,38,18,0.9)"; ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(reinHandX, reinHandY);
  ctx.quadraticCurveTo((reinHandX + headX) / 2, Math.max(reinHandY, headY) + 30 * s, headX + 30 * s, headY + 22 * s);
  ctx.stroke();
  // cabeça do Nero
  drawHead(ctx, rShX + 2 * s, rShY - 4 * s, {
   x: 0, ground: 0, s: s * 0.92, bulk: 1, pal, skin: "#d9a37e",
   pose, t, p, head: "nero", weapon: "none", glasses: true, anime: true,
  }, riderLean * 0.5);
  // braço da arma articulado
  const shX = rShX + 10 * s, shY = rShY + 8 * s;
  const elbowAng = riderArm + (pose === "attack" ? 0.15 : 0.65);
  const ex = shX + Math.sin(riderArm) * 46 * s, ey = shY + Math.cos(riderArm) * 46 * s;
  const hx2 = ex + Math.sin(elbowAng) * 42 * s, hy2 = ey + Math.cos(elbowAng) * 42 * s;
  seg(ctx, shX, shY, ex, ey, 20 * s, pal.cloth);
  ball(ctx, shX, shY - 3 * s, 17 * s, 14 * s, shade(pal.cloth, 32));
  ctx.strokeStyle = alpha(pal.accent, 0.9); ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.arc(shX, shY - 2 * s, 15 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  seg(ctx, ex, ey, hx2, hy2, 15 * s, shade(pal.cloth, 16));
  ball(ctx, hx2, hy2, 8.4 * s, 8.4 * s, "#d9a37e");
  if (pose === "attack") {
   const strength = Math.sin(clamp01((p - 0.3) / 0.34) * Math.PI);
   swoosh(ctx, shX, shY, 158 * s, -2.35, 0.8, pal.aura, strength);
  }
  drawWeapon(ctx, hx2, hy2, riderWeapon, {
   x: 0, ground: 0, s, bulk: 1, pal, skin: "#d9a37e", pose, t, p,
   head: "nero", weapon: o.rider.weapon,
  }, t);
  if (castK > 0.03) {
   glowDot(ctx, hx2, hy2 - 30 * s, 80 * s * castK, pal.aura, 0.85);
   orbitParticles(ctx, hx2, hy2 - 30 * s, 54 * s, t, pal.aura, 10);
  }
 }
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.36;
  ctx.fillStyle = "#ff2a3c";
  ctx.beginPath();
  ctx.ellipse(o.x + 10 * s, bodyY - 30 * s, 150 * s, 120 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

/* ---------- lobo das sombras (quadrúpede) ---------- */

function drawWolf(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number) {
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.7;
 let bob = Math.sin(t * 2.4) * 2 * s;
 let jaw = 0.08 + Math.max(0, Math.sin(t * 1.1)) * 0.14;
 let lunge = 0, flash = 0, fall = 0;
 if (walking) bob = -Math.abs(Math.cos(ph)) * 5 * s;
 if (pose === "attack") {
  const strike = clamp01((p - 0.3) / 0.3);
  lunge = lerp(-10, 42, strike) * s * (p > 0.64 ? 1 - smooth((p - 0.64) / 0.36) * 0.85 : 1);
  jaw = lerp(0.7, 0.05, strike);
  bob = -Math.sin(clamp01(p) * Math.PI) * 16 * s;
 }
 if (pose === "cast") { jaw = 0.55; bob = -6 * s; }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -24 * k * s; jaw = 0.55 * k; flash = k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 40 * s; jaw = 0.45 * fall; }
 if (pose === "victory") { bob = -Math.abs(Math.sin(t * 4.4)) * 9 * s; jaw = 0.4; }

 const body = "#3a3f52", mane = "#565e7d";
 const hipX = x - 56 * s + lunge * 0.4, chestX = x + 52 * s + lunge;
 const bodyY = ground - 128 * s + bob;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;
 // cauda
 for (let i = 0; i < 4; i++) {
  const k0 = i / 4, k1 = (i + 1) / 4;
  seg(ctx,
   hipX - 30 * s - k0 * 86 * s, bodyY - 6 * s + Math.sin(k0 * 2.4 - t * 4) * 13 * s * k0 + k0 * 34 * s,
   hipX - 30 * s - k1 * 86 * s, bodyY - 6 * s + Math.sin(k1 * 2.4 - t * 4) * 13 * s * k1 + k1 * 34 * s,
   (30 - i * 5) * s, shade(mane, -i * 8));
 }
 const paw = (shX: number, phase: number, stance: number, back: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 40 * s : stance;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 24 * s : 0;
  const footX = shX + sw, footY = ground - lift;
  const kneeX = (shX + footX) / 2 - 10 * s, kneeY = (bodyY + 34 * s + footY) / 2;
  const col = back ? shade(body, -34) : body;
  seg(ctx, shX, bodyY + 30 * s, kneeX, kneeY, 27 * s, col);
  seg(ctx, kneeX, kneeY, footX, footY - 7 * s, 18 * s, shade(col, 8));
  ball(ctx, footX + 8 * s, footY - 5 * s, 16 * s, 8.6 * s, shade(col, 2));
  for (let i = 0; i < 3; i++) poly(ctx, [[footX + (12 + i * 7) * s, footY - 8 * s], [footX + (27 + i * 7) * s, footY], [footX + (12 + i * 7) * s, footY + 1 * s]], "#e8e2d2");
 };
 paw(hipX, Math.PI, -14 * s, true);
 paw(chestX, 0, 16 * s, true);
 ball(ctx, hipX, bodyY, 54 * s, 44 * s, body, 0.1);
 ball(ctx, chestX, bodyY - 4 * s, 52 * s, 48 * s, shade(body, 12));
 ball(ctx, x, bodyY + 2 * s, 60 * s, 42 * s, shade(body, 4));
 // juba espetada
 for (let i = 0; i < 7; i++) {
  const k = i / 6;
  const sx = lerp(hipX - 26 * s, chestX + 34 * s, k);
  const sy = bodyY - 40 * s - Math.sin(k * Math.PI) * 14 * s;
  poly(ctx, [[sx - 12 * s, sy + 14 * s], [sx - 4 * s, sy - (30 - Math.abs(k - 0.6) * 22) * s], [sx + 14 * s, sy + 12 * s]], shade(mane, -Math.round(k * 22)));
 }
 paw(hipX + 10 * s, 0, -6 * s, false);
 paw(chestX + 12 * s, Math.PI, 24 * s, false);
 // cabeça
 const headX = chestX + 66 * s, headY = bodyY - 52 * s + (walking ? Math.sin(ph) * 4 * s : Math.sin(t * 1.6) * 3 * s);
 seg(ctx, chestX + 26 * s, bodyY - 26 * s, headX - 8 * s, headY + 8 * s, 46 * s, shade(body, 8));
 for (const [off, col] of [[-16, shade(mane, -30)], [2, mane]] as [number, string][]) {
  poly(ctx, [[headX + off * s - 8 * s, headY - 26 * s], [headX + off * s - 2 * s, headY - 66 * s], [headX + off * s + 18 * s, headY - 30 * s]], col);
  poly(ctx, [[headX + off * s + 1 * s, headY - 34 * s], [headX + off * s + 3 * s, headY - 54 * s], [headX + off * s + 12 * s, headY - 34 * s]], "#7a4a5e");
 }
 ball(ctx, headX, headY, 38 * s, 31 * s, shade(body, 18), -0.1);
 poly(ctx, [[headX + 10 * s, headY - 22 * s], [headX + 74 * s, headY - 4 * s], [headX + 78 * s, headY + 8 * s], [headX + 26 * s, headY + 14 * s], [headX - 4 * s, headY + 6 * s]], shade(body, 24));
 ball(ctx, headX + 74 * s, headY + 1 * s, 9 * s, 7.4 * s, "#0c0d14");
 for (let i = 0; i < 4; i++) {
  const tx = headX + (36 + i * 11) * s;
  poly(ctx, [[tx, headY + 10 * s], [tx + 6 * s, headY + 10 * s], [tx + 3 * s, headY + 22 * s]], "#f2ecd8");
 }
 poly(ctx, [[headX + 60 * s, headY + 6 * s], [headX + 68 * s, headY + 6 * s], [headX + 64 * s, headY + 30 * s]], "#f2ecd8");
 ctx.save();
 ctx.translate(headX + 8 * s, headY + 12 * s);
 ctx.rotate(jaw);
 poly(ctx, [[-14 * s, -2 * s], [54 * s, 2 * s], [66 * s, 10 * s], [34 * s, 18 * s], [-6 * s, 14 * s]], shade(body, -6));
 poly(ctx, [[44 * s, 4 * s], [51 * s, 4 * s], [47 * s, -10 * s]], "#f2ecd8");
 ctx.restore();
 glowDot(ctx, headX + 24 * s, headY - 12 * s, 19 * s, "#ff2244", 0.95);
 ball(ctx, headX + 24 * s, headY - 12 * s, 5.6 * s, 6.8 * s, "#ff4757");
 ball(ctx, headX + 25 * s, headY - 12 * s, 2.4 * s, 5 * s, "#14060a");
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c";
  ctx.beginPath(); ctx.ellipse(x + 8 * s, bodyY - 16 * s, 132 * s, 96 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

/* ---------- slime sombrio ---------- */

function drawSlime(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number) {
 let squash = 1 + Math.sin(t * 3.2) * 0.07;
 let lunge = 0, flash = 0, fall = 0, armK = 0;
 if (pose === "walk") squash = 1 + Math.sin(t * 7) * 0.14;
 if (pose === "attack") {
  const strike = clamp01((p - 0.3) / 0.3);
  lunge = lerp(-8, 46, strike) * s * (p > 0.64 ? 1 - smooth((p - 0.64) / 0.36) * 0.85 : 1);
  squash = lerp(0.82, 1.22, strike);
  armK = strike;
 }
 if (pose === "cast") squash = 1.16;
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -26 * k * s; squash = 1 - 0.24 * k; flash = k; }
 if (pose === "die") { fall = smooth(p); squash = 1 - fall * 0.72; }
 if (pose === "victory") squash = 1 + Math.abs(Math.sin(t * 5)) * 0.16;
 const w = 96 * s * (2 - squash) * 0.92;
 const h = 134 * s * squash;
 const cx = x + lunge;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.45;
 const g = ctx.createRadialGradient(cx - w * 0.35, ground - h * 0.85, 10, cx, ground - h * 0.4, w * 1.15);
 g.addColorStop(0, "rgba(196,132,252,0.95)");
 g.addColorStop(0.45, "rgba(124,58,237,0.88)");
 g.addColorStop(1, "rgba(42,16,86,0.92)");
 ctx.fillStyle = g;
 ctx.beginPath();
 ctx.moveTo(cx - w, ground);
 ctx.bezierCurveTo(cx - w, ground - h * 0.92, cx - w * 0.42, ground - h, cx, ground - h);
 ctx.bezierCurveTo(cx + w * 0.46, ground - h, cx + w, ground - h * 0.9, cx + w, ground);
 ctx.closePath(); ctx.fill();
 ctx.strokeStyle = "rgba(233,213,255,0.55)"; ctx.lineWidth = 2.4 * s; ctx.stroke();
 // núcleo interno pulsante
 glowDot(ctx, cx, ground - h * 0.42, 52 * s, "#c084fc", 0.75 + Math.sin(t * 4) * 0.2);
 ball(ctx, cx, ground - h * 0.42, 24 * s, 20 * s, "#7c3aed");
 ball(ctx, cx - 7 * s, ground - h * 0.5, 9 * s, 7 * s, "#e9d5ff");
 // bolhas subindo
 for (let i = 0; i < 5; i++) {
  const k = ((t * 0.4 + i / 5) % 1);
  ctx.globalAlpha = (1 - k) * 0.6;
  ball(ctx, cx + Math.sin(i * 2.4) * w * 0.5, ground - 12 * s - k * h * 0.72, (4 + (i % 3) * 2.4) * s, (4 + (i % 3) * 2.4) * s, "#e9d5ff");
 }
 ctx.globalAlpha = 1 - fall * 0.45;
 // olhos
 const blink = (t % 3.4) > 3.28 ? 0.15 : 1;
 glowDot(ctx, cx + 30 * s, ground - h * 0.66, 18 * s, "#ff2244", 0.9);
 ball(ctx, cx + 30 * s, ground - h * 0.66, 7 * s, 9 * s * blink, "#ff4757");
 ball(ctx, cx - 26 * s, ground - h * 0.66, 6.4 * s, 8.4 * s * blink, "#ff4757");
 ball(ctx, cx + 32 * s, ground - h * 0.69, 2.4 * s, 3 * s, "#ffffff");
 // boca
 ctx.strokeStyle = "rgba(24,6,48,0.9)"; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
 ctx.beginPath();
 if (pose === "attack" || pose === "cast") ctx.arc(cx + 4 * s, ground - h * 0.42, 13 * s, 0.15, Math.PI - 0.15);
 else { ctx.moveTo(cx - 14 * s, ground - h * 0.46); ctx.quadraticCurveTo(cx + 4 * s, ground - h * 0.38, cx + 24 * s, ground - h * 0.46); }
 ctx.stroke();
 // pseudópode que bate no ataque
 if (armK > 0.03) {
  const ax = cx + w * 0.7, ay = ground - h * 0.55;
  const tx = ax + lerp(-20, 92, armK) * s, ty = ay + lerp(-56, 26, armK) * s;
  seg(ctx, ax, ay, tx, ty, 30 * s, "#8b5cf6");
  ball(ctx, tx, ty, 24 * s, 20 * s, "#a855f7");
 }
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.4; ctx.fillStyle = "#ff2a3c";
  ctx.beginPath(); ctx.ellipse(cx, ground - h * 0.45, w, h * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

/* ---------- sylph: flutua com asas de cristal batendo ---------- */

/** Visual próprio de cada sylph: tipo de asa, cabelo e acessório. */
const SYLPH_LOOK: Record<string, { wing: string; hair: string; acc: string }> = {
 fogo: { wing: "chama", hair: "longo", acc: "tiara" },
 gelo: { wing: "cristal", hair: "longo", acc: "tiara" },
 raio: { wing: "raio", hair: "twintail", acc: "tiara" },
 sombra: { wing: "morcego", hair: "longo", acc: "chifres" },
 luz: { wing: "pena", hair: "longo", acc: "aureola" },
 vento: { wing: "borboleta", hair: "curto", acc: "flor" },
 natureza: { wing: "folha", hair: "coque", acc: "flor" },
 agua: { wing: "cristal", hair: "twintail", acc: "tiara" },
 estrela: { wing: "raio", hair: "coque", acc: "aureola" },
 dragao: { wing: "morcego", hair: "curto", acc: "chifres" },
};

function drawSylph(ctx: Ctx, x: number, ground: number, s: number, pal: Palette, pose: Pose, t: number, p: number, awakened: boolean, variant = "fogo") {
 const look = SYLPH_LOOK[variant] ?? SYLPH_LOOK["fogo"]!;
 let floatY = Math.sin(t * 1.9) * 9 * s;
 let sway = Math.sin(t * 1.3) * 6 * s;
 let armL = -0.55 + Math.sin(t * 2.1) * 0.14;
 let armR = 0.55 - Math.sin(t * 2.1) * 0.14;
 let castK = 0, flash = 0, fall = 0, recoil = 0;
 const flap = 0.5 + Math.sin(t * (awakened ? 7.5 : 5.2)) * 0.42;
 if (pose === "attack" || pose === "cast") {
  castK = pose === "cast"
   ? smooth(p / 0.4) * (p > 0.78 ? 1 - smooth((p - 0.78) / 0.22) : 1)
   : Math.sin(clamp01(p) * Math.PI);
  armR = lerp(armR, 1.85, castK);
  armL = lerp(armL, 1.25, castK);
  floatY -= castK * 12 * s;
  sway += castK * 14 * s;
 }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); recoil = -24 * k * s; flash = k; armL -= k; armR -= k * 0.6; }
 if (pose === "die") { fall = smooth(p); floatY = fall * 150 * s; }
 if (pose === "victory") { floatY = -Math.abs(Math.sin(t * 4.6)) * 16 * s; armL = -2.6; armR = 2.6; }
 if (pose === "walk") { sway += Math.sin(t * 2.6) * 10 * s; floatY = Math.sin(t * 3.4) * 11 * s; }

 const cx = x + sway + recoil;
 const hipY = ground - 214 * s + floatY;
 const shY = hipY - 86 * s;
 const headY = shY - 44 * s;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.4;
 if (awakened) {
  glowDot(ctx, cx, (hipY + shY) / 2, 168 * s, pal.aura, 0.5 + Math.sin(t * 5) * 0.14);
  orbitParticles(ctx, cx, hipY - 30 * s, 92 * s, t, pal.aura, 11, 90 * s);
 }
 // asas próprias de cada sylph (chama, morcego, borboleta, folha, raio, pena, cristal)
 const wing = (dir: number, size: number, lag: number) => {
  const lift = lerp(0.5, -0.85, Math.max(0, Math.min(1, flap - lag)));
  if (look.wing === "morcego") {
   const ox = cx + dir * 8 * s, oy = shY + 6 * s;
   const ex = ox + dir * Math.cos(lift) * size * 0.5, ey = oy + Math.sin(lift) * size * 0.5 - size * 0.3;
   const tx2 = ex + dir * Math.cos(lift + 0.45) * size * 0.66, ty2 = ey + Math.sin(lift + 0.45) * size * 0.46 - size * 0.1;
   ctx.beginPath();
   ctx.moveTo(ox, oy);
   ctx.quadraticCurveTo(ex, ey - size * 0.08, tx2, ty2);
   for (let i = 1; i <= 3; i++) {
    const k = i / 3;
    const fx2 = lerp(tx2, ox + dir * size * 0.12, k * 0.88);
    const fy2 = lerp(ty2, oy + size * 0.44, Math.pow(k, 1.35));
    ctx.quadraticCurveTo(fx2 - dir * size * 0.1, fy2 - size * 0.14, fx2, fy2);
   }
   ctx.quadraticCurveTo(ox + dir * size * 0.06, oy + size * 0.28, ox, oy);
   ctx.closePath();
   const mg = ctx.createLinearGradient(ox, oy - size * 0.5, ox + dir * size, oy + size * 0.4);
   mg.addColorStop(0, alpha(pal.aura, 0.92)); mg.addColorStop(0.55, alpha(shade(pal.cloth, 30), 0.95)); mg.addColorStop(1, alpha(shade(pal.cloth, -30), 0.95));
   ctx.fillStyle = mg; ctx.fill();
   ctx.strokeStyle = alpha(pal.aura, 0.85); ctx.lineWidth = 1.8 * s; ctx.stroke();
   seg(ctx, ox, oy, ex, ey, 7 * s, shade(pal.cloth, 6));
   seg(ctx, ex, ey, tx2, ty2, 4.6 * s, shade(pal.cloth, 6));
   return;
  }
  if (look.wing === "borboleta" || look.wing === "folha") {
   const ox = cx + dir * 8 * s, oy = shY + 4 * s;
   const spread = lerp(0.25, 1, Math.max(0, Math.min(1, flap - lag)));
   for (const [dy, len, wid, rot] of [[-0.34, 0.92, 0.5, -0.55], [0.3, 0.72, 0.44, 0.5]] as [number, number, number, number][]) {
    const wx = ox + dir * size * len * 0.52 * spread, wy = oy + size * dy;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(dir * rot * spread);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * len * 0.52, size * wid * 0.52, 0, 0, Math.PI * 2);
    const bg2 = ctx.createRadialGradient(-dir * size * 0.2, -size * 0.12, 4, 0, 0, size * 0.62);
    bg2.addColorStop(0, alpha("#ffffff", 0.85));
    bg2.addColorStop(0.45, alpha(pal.aura, 0.8));
    bg2.addColorStop(1, alpha(shade(pal.cloth, 26), 0.9));
    ctx.fillStyle = bg2; ctx.fill();
    ctx.strokeStyle = alpha("#ffffff", 0.85); ctx.lineWidth = 1.8 * s; ctx.stroke();
    if (look.wing === "borboleta") {
     ball(ctx, dir * size * 0.18, -size * 0.05, size * 0.09, size * 0.09, "#ffffff");
     ball(ctx, dir * size * 0.34, size * 0.08, size * 0.06, size * 0.06, shade(pal.cloth, -10));
    } else {
     ctx.strokeStyle = alpha("#14532d", 0.75); ctx.lineWidth = 2.2 * s;
     ctx.beginPath(); ctx.moveTo(-dir * size * len * 0.48, 0); ctx.lineTo(dir * size * len * 0.48, 0); ctx.stroke();
    }
    ctx.restore();
   }
   return;
  }
  if (look.wing === "raio") {
   const ox = cx + dir * 8 * s, oy = shY + 6 * s;
   for (let i = 0; i < 5; i++) {
    const k = i / 4;
    const ang = lift + k * 1.2;
    const len = size * (0.6 + Math.sin(k * Math.PI) * 0.48);
    const tx2 = ox + dir * Math.cos(ang) * len, ty2 = oy + Math.sin(ang) * len * 0.9;
    const mx = (ox + tx2) / 2 + dir * size * 0.09, my = (oy + ty2) / 2 - size * 0.1;
    glowDot(ctx, mx, my, len * 0.26, pal.aura, 0.4);
    ctx.strokeStyle = alpha(pal.aura, 0.95); ctx.lineWidth = 5.4 * s; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 2.2 * s;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke();
   }
   return;
  }
  if (look.wing === "chama") glowDot(ctx, cx + dir * size * 0.42, shY - size * 0.08, size * 0.6, "#ff5a00", 0.4);
  for (let row = 0; row < 3; row++) {
   for (let i = 0; i < 5 - row; i++) {
    const k = i / Math.max(1, 4 - row);
    const ang = lift + k * 1.25 + row * 0.18;
    const len = size * (1 - row * 0.26) * (0.7 + Math.sin(k * Math.PI) * 0.45);
    const bx = cx + dir * 10 * s, by = shY + 8 * s + row * 12 * s;
    const tx = bx + dir * Math.cos(ang) * len;
    const ty = by + Math.sin(ang) * len * 0.9;
    const mx = (bx + tx) / 2, my = (by + ty) / 2 - size * 0.08;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.quadraticCurveTo(mx + dir * 8 * s, my + size * 0.17, bx + dir * 5 * s, by + 12 * s);
    ctx.closePath();
    const g = ctx.createLinearGradient(bx, by, tx, ty);
    g.addColorStop(0, alpha(pal.aura, 0.45));
    g.addColorStop(0.6, alpha(pal.aura, 0.82));
    g.addColorStop(1, alpha("#ffffff", 0.85));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = alpha("#ffffff", 0.9); ctx.lineWidth = 1.6 * s; ctx.stroke();
   }
  }
 };
 wing(-1, (awakened ? 222 : 204) * s, 0);
 wing(1, (awakened ? 178 : 158) * s, 0.14);

 // cabelo ondulando atrás (comprimento conforme a sylph)
 const hairLen = look.hair === "curto" ? 0.34 : look.hair === "coque" ? 0.5 : 1;
 for (let i = 0; i < 4; i++) {
  const bx = cx - (16 - i * 9) * s;
  const wave = Math.sin(t * 2.7 - i * 0.8) * 13 * s;
  const tipY = headY + (hipY + (86 - i * 13) * s - headY) * hairLen;
  ctx.beginPath();
  ctx.moveTo(bx, headY - 14 * s);
  ctx.quadraticCurveTo(bx - 26 * s + wave, lerp(headY, hipY - 30 * s, hairLen), bx - 14 * s + wave * 1.5, tipY);
  ctx.quadraticCurveTo(bx + 4 * s + wave, lerp(headY, hipY + 10 * s, hairLen), bx + 7 * s, headY - 6 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(bx, headY, bx, tipY);
  g.addColorStop(0, shade(pal.hair, 40));
  g.addColorStop(1, shade(pal.hair, -52));
  ctx.fillStyle = g; ctx.fill();
 }
 if (look.hair === "twintail") {
  for (const dir of [-1, 1]) {
   const wave = Math.sin(t * 3.1 + dir) * 12 * s;
   ctx.beginPath();
   ctx.moveTo(cx + dir * 20 * s, headY - 22 * s);
   ctx.quadraticCurveTo(cx + dir * 58 * s + wave, headY + 44 * s, cx + dir * 44 * s + wave * 1.6, hipY + 78 * s);
   ctx.quadraticCurveTo(cx + dir * 22 * s + wave, hipY + 6 * s, cx + dir * 12 * s, headY - 8 * s);
   ctx.closePath();
   const tg2 = ctx.createLinearGradient(cx, headY, cx, hipY + 80 * s);
   tg2.addColorStop(0, shade(pal.hair, 44)); tg2.addColorStop(1, shade(pal.hair, -48));
   ctx.fillStyle = tg2; ctx.fill();
   ball(ctx, cx + dir * 21 * s, headY - 22 * s, 8.4 * s, 8.4 * s, pal.accent);
   glowDot(ctx, cx + dir * 21 * s, headY - 22 * s, 20 * s, pal.aura, 0.7);
  }
 }
 if (look.hair === "coque") {
  ball(ctx, cx - 4 * s, headY - 42 * s, 17 * s, 15 * s, shade(pal.hair, 22));
  ctx.strokeStyle = alpha(pal.accent, 0.9); ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(cx - 4 * s, headY - 42 * s, 16 * s, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
  seg(ctx, cx - 22 * s, headY - 56 * s, cx + 16 * s, headY - 34 * s, 3.4 * s, "#c9a227");
  ball(ctx, cx + 18 * s, headY - 33 * s, 5.4 * s, 5.4 * s, pal.accent);
 }
 // pernas penduradas com chutezinho
 const kick = Math.sin(t * 2.6) * 0.24;
 const legS = (hipOff: number, phase: number) => {
  const thighAng = 0.24 + Math.sin(t * 2.6 + phase) * 0.2;
  const kx = cx + hipOff + Math.sin(thighAng) * 60 * s;
  const ky = hipY + 34 * s + Math.cos(thighAng) * 60 * s;
  const shinAng = thighAng - 0.5 - kick * (phase === 0 ? 1 : -1);
  const fx = kx + Math.sin(shinAng) * 58 * s;
  const fy = ky + Math.cos(shinAng) * 58 * s;
  limb(ctx, cx + hipOff, hipY + 30 * s, kx, ky, 21 * s, 14 * s, "#e3b08a", 0.36);
  limb(ctx, kx, ky, fx, fy, 16 * s, 11 * s, "#eec39c", 0.3);
  poly(ctx, [[fx - 7 * s, fy - 6 * s], [fx + 18 * s, fy + 3 * s], [fx + 16 * s, fy + 9 * s], [fx - 8 * s, fy + 7 * s]], shade(pal.cloth, 10));
 };
 legS(-10 * s, Math.PI);
 // vestido em camadas fluindo
 for (let layer = 0; layer < 3; layer++) {
  const topY = hipY - 18 * s + layer * 12 * s;
  const hemY = hipY + (56 + layer * 20) * s;
  const wave = Math.sin(t * 3 + layer * 1.2) * 11 * s;
  ctx.beginPath();
  ctx.moveTo(cx - (24 + layer * 7) * s, topY);
  ctx.quadraticCurveTo(cx - (42 + layer * 11) * s + wave, (topY + hemY) / 2, cx - (33 + layer * 9) * s + wave * 1.5, hemY);
  ctx.quadraticCurveTo(cx, hemY + 13 * s + wave * 0.4, cx + (34 + layer * 9) * s - wave, hemY - 6 * s);
  ctx.quadraticCurveTo(cx + (41 + layer * 10) * s - wave, (topY + hemY) / 2, cx + (24 + layer * 7) * s, topY);
  ctx.closePath();
  const col = layer === 1 ? shade(pal.cloth, 72) : shade(pal.cloth, 38);
  const g = ctx.createLinearGradient(cx - 60 * s, topY, cx + 40 * s, hemY);
  g.addColorStop(0, shade(col, 42));
  g.addColorStop(0.55, col);
  g.addColorStop(1, shade(col, -56));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = alpha(pal.accent, 0.55); ctx.lineWidth = 1.8 * s; ctx.stroke();
 }
 legS(12 * s, 0);
 // tronco
 ctx.beginPath();
 ctx.moveTo(cx - 24 * s, shY - 2 * s);
 ctx.quadraticCurveTo(cx, shY - 12 * s, cx + 25 * s, shY);
 ctx.quadraticCurveTo(cx + 22 * s, (shY + hipY) / 2, cx + 15 * s, hipY - 6 * s);
 ctx.lineTo(cx - 14 * s, hipY - 6 * s);
 ctx.quadraticCurveTo(cx - 21 * s, (shY + hipY) / 2, cx - 24 * s, shY - 2 * s);
 ctx.closePath();
 const sylphTg = ctx.createLinearGradient(cx - 24 * s, shY, cx + 25 * s, hipY);
 sylphTg.addColorStop(0, shade(pal.cloth, -30));
 sylphTg.addColorStop(0.45, shade(pal.cloth, 52));
 sylphTg.addColorStop(1, shade(pal.cloth, -44));
 ctx.fillStyle = sylphTg; ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.55)"; ctx.lineWidth = 2 * s; ctx.stroke();
 ball(ctx, cx + 7 * s, shY + 24 * s, 15 * s, 19 * s, shade(pal.cloth, 62), 0.1);
 ball(ctx, cx + 3 * s, shY + 26 * s, 8 * s, 8 * s, pal.accent);
 glowDot(ctx, cx + 3 * s, shY + 26 * s, 24 * s, pal.aura, 0.65);
 // braços articulados
 const armS = (shOff: number, ang: number, back: boolean) => {
  const sx = cx + shOff, sy = shY + 8 * s;
  const ex = sx + Math.sin(ang) * 42 * s, ey = sy + Math.cos(ang) * 42 * s;
  const foreAng = ang + (castK > 0.1 ? -0.25 : 0.45);
  const hx = ex + Math.sin(foreAng) * 40 * s, hy = ey + Math.cos(foreAng) * 40 * s;
  limb(ctx, sx, sy, ex, ey, 20 * s, 14 * s, back ? "#d9a37e" : "#e3b08a", 0.38);
  limb(ctx, ex, ey, hx, hy, 15 * s, 11 * s, back ? "#e3b08a" : "#eec39c", 0.4);
  ball(ctx, hx, hy, 7.6 * s, 7.6 * s, "#eec39c");
  return { hx, hy };
 };
 const handL = armS(-20 * s, armL, true);
 const handR = armS(21 * s, armR, false);
 if (castK > 0.03) {
  const ox = (handL.hx + handR.hx) / 2 + 22 * s, oy = (handL.hy + handR.hy) / 2 - 8 * s;
  glowDot(ctx, ox, oy, 88 * s * castK, pal.aura, 0.9);
  ball(ctx, ox, oy, 18 * s * castK, 18 * s * castK, "#ffffff");
  orbitParticles(ctx, ox, oy, 56 * s, t, pal.aura, 10);
 }
 // cabeça
 const hr = 24 * s;
 poly(ctx, [
  [cx - hr * 0.74, headY - hr * 0.5], [cx + hr * 0.7, headY - hr * 0.56],
  [cx + hr * 0.84, headY + hr * 0.14], [cx + hr * 0.5, headY + hr * 0.8],
  [cx + hr * 0.08, headY + hr * 1.02], [cx - hr * 0.48, headY + hr * 0.84],
  [cx - hr * 0.82, headY + hr * 0.18],
 ], "#eec39c");
 const blink = (t % 3.9) > 3.78 ? 0.15 : 1;
 glowDot(ctx, cx + hr * 0.36, headY + hr * 0.04, 12 * s, pal.aura, 0.75);
 ball(ctx, cx + hr * 0.36, headY + hr * 0.04, 4.8 * s, 6.4 * s * blink, shade(pal.aura, -30));
 ball(ctx, cx - hr * 0.3, headY + hr * 0.04, 4.2 * s, 5.8 * s * blink, shade(pal.aura, -30));
 ball(ctx, cx + hr * 0.4, headY - hr * 0.04, 1.8 * s, 2.2 * s, "#ffffff");
 ctx.strokeStyle = "rgba(90,40,50,0.9)"; ctx.lineWidth = 2.4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(cx + hr * 0.16, headY + hr * 0.56);
 ctx.quadraticCurveTo(cx + hr * 0.38, headY + hr * 0.64, cx + hr * 0.58, headY + hr * 0.54); ctx.stroke();
 // franja + tiara
 ctx.beginPath();
 ctx.moveTo(cx - hr * 0.94, headY + hr * 0.34);
 ctx.quadraticCurveTo(cx - hr * 1.02, headY - hr * 1.02, cx - hr * 0.16, headY - hr * 1.2);
 ctx.quadraticCurveTo(cx + hr * 0.78, headY - hr * 1.26, cx + hr * 0.96, headY - hr * 0.4);
 ctx.quadraticCurveTo(cx + hr * 0.52, headY - hr * 0.82, cx + hr * 0.26, headY - hr * 0.48);
 ctx.quadraticCurveTo(cx - hr * 0.02, headY - hr * 0.88, cx - hr * 0.34, headY - hr * 0.5);
 ctx.quadraticCurveTo(cx - hr * 0.68, headY - hr * 0.78, cx - hr * 0.94, headY + hr * 0.34);
 ctx.closePath();
 const hg = ctx.createLinearGradient(cx - hr, headY - hr * 1.2, cx + hr * 0.4, headY + hr * 0.3);
 hg.addColorStop(0, shade(pal.hair, 46)); hg.addColorStop(0.5, pal.hair); hg.addColorStop(1, shade(pal.hair, -42));
 ctx.fillStyle = hg; ctx.fill();
 ctx.strokeStyle = alpha("#c9a227", 0.95); ctx.lineWidth = 3.4 * s;
 ctx.beginPath(); ctx.arc(cx, headY - hr * 0.34, hr * 0.92, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
 ball(ctx, cx + hr * 0.3, headY - hr * 1.06, 6.4 * s, 6.4 * s, pal.accent);
 glowDot(ctx, cx + hr * 0.3, headY - hr * 1.06, 20 * s, pal.aura, 0.8);
 /* acessório próprio da sylph */
 if (look.acc === "chifres") {
  for (const dir of [-1, 1]) {
   ctx.beginPath();
   ctx.moveTo(cx + dir * hr * 0.55, headY - hr * 0.85);
   ctx.quadraticCurveTo(cx + dir * hr * 1.35, headY - hr * 1.5, cx + dir * hr * 1.05, headY - hr * 2.2);
   ctx.quadraticCurveTo(cx + dir * hr * 0.68, headY - hr * 1.45, cx + dir * hr * 0.24, headY - hr * 0.98);
   ctx.closePath();
   ctx.fillStyle = shade(pal.cloth, 24); ctx.fill();
   ctx.strokeStyle = alpha(pal.aura, 0.8); ctx.lineWidth = 1.8 * s; ctx.stroke();
  }
 } else if (look.acc === "aureola") {
  ctx.save();
  ctx.translate(cx, headY - hr * 1.72 + Math.sin(t * 2.6) * 2.4 * s);
  ctx.rotate(-0.12);
  ctx.strokeStyle = "rgba(255,220,120,0.98)"; ctx.lineWidth = 4.6 * s;
  ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.85, hr * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  glowDot(ctx, cx, headY - hr * 1.72, 32 * s, "#ffc93c", 0.45);
 } else if (look.acc === "flor") {
  const fx = cx + hr * 0.78, fy = headY - hr * 0.82;
  for (let i = 0; i < 5; i++) {
   const a = (i / 5) * Math.PI * 2 + t * 0.4;
   ball(ctx, fx + Math.cos(a) * 8.4 * s, fy + Math.sin(a) * 8.4 * s, 7 * s, 7 * s, shade(pal.accent, 36));
  }
  ball(ctx, fx, fy, 5.6 * s, 5.6 * s, "#ffe9a8");
  glowDot(ctx, fx, fy, 24 * s, pal.aura, 0.65);
 }
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.38; ctx.fillStyle = "#ff2a3c";
  ctx.beginPath(); ctx.ellipse(cx, (hipY + shY) / 2, 66 * s, 118 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

/* ---------- montaria tecnológica (hover) ---------- */

function drawVehicle(ctx: Ctx, x: number, ground: number, s: number, color: string, pose: Pose, t: number, p: number) {
 let bob = Math.sin(t * 2.6) * 5 * s;
 let lunge = 0, flash = 0, fall = 0;
 if (pose === "walk") bob = Math.sin(t * 5.2) * 6 * s;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 36, k) * s; }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -20 * k * s; flash = k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 44 * s; }
 const cx = x + lunge;
 const bodyY = ground - 92 * s + bob;
 ctx.save();
 if (fall > 0) { ctx.globalAlpha = 1 - fall * 0.35; ctx.translate(cx, ground); ctx.rotate(-fall * 0.24); ctx.translate(-cx, -ground); }
 // chamas do propulsor
 for (let i = 0; i < 3; i++) {
  const flick = 0.75 + Math.sin(t * 22 + i * 2.2) * 0.3;
  const fx = cx - 118 * s, fy = bodyY + 16 * s + (i - 1) * 15 * s;
  const g = ctx.createLinearGradient(fx, fy, fx - 92 * s * flick, fy);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, alpha(color, 0.85));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 9 * s);
  ctx.quadraticCurveTo(fx - 60 * s * flick, fy, fx, fy + 9 * s);
  ctx.closePath(); ctx.fill();
 }
 // casco
 poly(ctx, [
  [cx - 128 * s, bodyY + 26 * s], [cx - 96 * s, bodyY - 26 * s],
  [cx - 18 * s, bodyY - 44 * s], [cx + 86 * s, bodyY - 30 * s],
  [cx + 142 * s, bodyY + 8 * s], [cx + 104 * s, bodyY + 34 * s],
  [cx - 60 * s, bodyY + 42 * s],
 ], "#1b1b28");
 poly(ctx, [
  [cx - 96 * s, bodyY - 26 * s], [cx - 18 * s, bodyY - 44 * s],
  [cx + 86 * s, bodyY - 30 * s], [cx + 118 * s, bodyY - 2 * s],
  [cx - 40 * s, bodyY + 4 * s], [cx - 104 * s, bodyY + 6 * s],
 ], shade(color, -52));
 // cabine de vidro
 ctx.beginPath();
 ctx.moveTo(cx - 44 * s, bodyY - 40 * s);
 ctx.quadraticCurveTo(cx + 6 * s, bodyY - 92 * s, cx + 58 * s, bodyY - 40 * s);
 ctx.closePath();
 const cg = ctx.createLinearGradient(cx - 40 * s, bodyY - 90 * s, cx + 50 * s, bodyY - 36 * s);
 cg.addColorStop(0, "rgba(210,240,255,0.92)");
 cg.addColorStop(0.5, alpha(color, 0.75));
 cg.addColorStop(1, "rgba(10,16,40,0.92)");
 ctx.fillStyle = cg; ctx.fill();
 ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = 2.6 * s; ctx.stroke();
 // faixas neon + farol
 ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(cx - 110 * s, bodyY + 18 * s); ctx.quadraticCurveTo(cx, bodyY + 38 * s, cx + 122 * s, bodyY + 14 * s); ctx.stroke();
 glowDot(ctx, cx + 136 * s, bodyY + 8 * s, 34 * s, color, 0.9);
 ball(ctx, cx + 136 * s, bodyY + 8 * s, 8 * s, 6.4 * s, "#ffffff");
 // asa traseira
 poly(ctx, [[cx - 104 * s, bodyY - 20 * s], [cx - 142 * s, bodyY - 66 * s], [cx - 96 * s, bodyY - 58 * s], [cx - 70 * s, bodyY - 24 * s]], shade(color, -30));
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c";
  ctx.beginPath(); ctx.ellipse(cx, bodyY, 140 * s, 66 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}

/* ---------- cavaleiro genérico (monta em qualquer montaria) ---------- */

type RiderMode = "seated" | "standing" | "cockpit" | "shoulder";

function drawRider(ctx: Ctx, hipX: number, hipY: number, s: number, pal: Palette, weapon: WeaponKind, pose: Pose, t: number, p: number, mode: RiderMode = "seated", gear?: GearVisual) {
 let lean = 0.1, armAng = 0.42, weaponAng = -0.72, castK = 0;
 const walking = pose === "walk";
 if (walking) lean = 0.17;
 if (pose === "attack") {
  const sw = swingCurve(p);
  armAng = lerp(-2.4, 1.0, (sw + 1) / 2);
  weaponAng = lerp(-2.55, 0.9, (sw + 1) / 2);
  lean = lerp(-0.05, 0.36, clamp01((p - 0.3) / 0.3));
 }
 if (pose === "cast") {
  castK = smooth(p / 0.4) * (p > 0.78 ? 1 - smooth((p - 0.78) / 0.22) : 1);
  armAng = lerp(0.42, -2.8, castK);
  weaponAng = lerp(-0.72, -1.7, castK);
  lean = lerp(0.1, -0.14, castK);
 }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lean = 0.1 - 0.32 * k; armAng = 0.42 - 0.9 * k; }
 if (pose === "victory") { armAng = -2.9; weaponAng = -1.7; lean = -0.08; }
 const bob = walking ? Math.sin(t * Math.PI * 2 * 2.5) * 3 * s : Math.sin(t * 2.2) * 1.6 * s;
 const hy = hipY + bob;
 const shX = hipX + Math.sin(lean) * 76 * s;
 const shY = hy - Math.cos(lean) * 76 * s;
 if (gear && gear.wingsTier >= 0) {
  equippedWings(ctx, shX - 10 * s, shY + 2 * s, (gear.wingsTier >= 1 ? 196 : 166) * s, 0.5 + Math.sin(t * 2.6) * 0.3, gear);
 }
 cape(ctx, shX - 7 * s, shY, 138 * s, 54 * s, t, shade(pal.aura, -74), pal.accent, walking ? 0.55 : castK * 0.7, walking ? 1.9 : 1.2);
 // capuz do moletom atrás do pescoço
 ball(ctx, shX - 15 * s, shY - 2 * s, 27 * s, 21 * s, "#14141c", lean);
 ball(ctx, shX - 19 * s, shY - 8 * s, 19 * s, 14 * s, "#23232e", lean);
 if (mode === "seated" || mode === "shoulder") {
  const kneeX = hipX + 42 * s, kneeY = hy + 32 * s;
  const footX = hipX + 27 * s, footY = hy + 90 * s;
  limb(ctx, hipX, hy, kneeX, kneeY, 27 * s, 19 * s, pal.clothDark, 0.36);
  ball(ctx, kneeX, kneeY, 11 * s, 10 * s, shade(pal.cloth, 26));
  limb(ctx, kneeX, kneeY, footX, footY, 20 * s, 14 * s, shade(pal.clothDark, 16), 0.3);
  // bolso cargo + tênis chunky
  poly(ctx, [[hipX + 16 * s, hy + 18 * s], [kneeX + 4 * s, kneeY - 6 * s], [kneeX + 10 * s, kneeY + 14 * s], [hipX + 24 * s, hy + 40 * s]], "#1c1c26");
  ball(ctx, kneeX - 2 * s, kneeY + 4 * s, 3 * s, 3 * s, "#c9a227");
  poly(ctx, [[footX - 12 * s, footY - 10 * s], [footX + 12 * s, footY - 11 * s], [footX + 32 * s, footY - 2 * s], [footX + 34 * s, footY + 6 * s], [footX - 14 * s, footY + 7 * s]], "#16161e");
  poly(ctx, [[footX - 14 * s, footY + 2 * s], [footX + 34 * s, footY + 2 * s], [footX + 33 * s, footY + 10 * s], [footX - 14 * s, footY + 10 * s]], "#e8e8f2");
  ctx.strokeStyle = alpha(pal.accent, 0.9); ctx.lineWidth = 2.6 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(footX - 6 * s, footY - 7 * s); ctx.lineTo(footX + 18 * s, footY - 2 * s); ctx.stroke();
 } else if (mode === "standing") {
  const sway = walking ? Math.sin(t * 5) * 4 * s : 0;
  limb(ctx, hipX, hy, hipX + 20 * s + sway, hy + 52 * s, 26 * s, 18 * s, pal.clothDark, 0.36);
  limb(ctx, hipX + 20 * s + sway, hy + 52 * s, hipX + 30 * s, hy + 104 * s, 19 * s, 13 * s, shade(pal.clothDark, 16), 0.3);
  limb(ctx, hipX - 4 * s, hy, hipX - 26 * s - sway, hy + 50 * s, 26 * s, 18 * s, shade(pal.clothDark, -14), 0.36);
  limb(ctx, hipX - 26 * s - sway, hy + 50 * s, hipX - 34 * s, hy + 104 * s, 19 * s, 13 * s, shade(pal.clothDark, 4), 0.3);
  poly(ctx, [[hipX + 18 * s, hy + 98 * s], [hipX + 48 * s, hy + 106 * s], [hipX + 46 * s, hy + 113 * s], [hipX + 16 * s, hy + 111 * s]], "#171126");
  poly(ctx, [[hipX - 46 * s, hy + 98 * s], [hipX - 16 * s, hy + 106 * s], [hipX - 18 * s, hy + 113 * s], [hipX - 48 * s, hy + 111 * s]], "#100b20");
 }
 // tronco esculpido
 ctx.beginPath();
 ctx.moveTo(shX - 30 * s, shY - 4 * s);
 ctx.quadraticCurveTo(shX + 2 * s, shY - 16 * s, shX + 34 * s, shY + 2 * s);
 ctx.quadraticCurveTo(shX + 30 * s, (shY + hy) / 2, hipX + 21 * s, hy + 8 * s);
 ctx.lineTo(hipX - 20 * s, hy + 6 * s);
 ctx.quadraticCurveTo(shX - 28 * s, (shY + hy) / 2, shX - 30 * s, shY - 4 * s);
 ctx.closePath();
 const tg = ctx.createLinearGradient(shX - 30 * s, shY, shX + 34 * s, hy);
 tg.addColorStop(0, shade(pal.cloth, -30));
 tg.addColorStop(0.45, shade(pal.cloth, 74));
 tg.addColorStop(1, shade(pal.cloth, -44));
 ctx.fillStyle = tg;
 ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)";
 ctx.lineWidth = 2.3 * s;
 ctx.stroke();
 ball(ctx, shX + 10 * s, shY + 24 * s, 21 * s, 24 * s, shade(pal.cloth, 44), lean);
 ctx.strokeStyle = alpha(pal.accent, 0.95);
 ctx.lineWidth = 3 * s;
 ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(shX + 24 * s, shY + 12 * s);
 ctx.quadraticCurveTo(shX + 22 * s, (shY + hy) / 2, hipX + 13 * s, hy - 2 * s);
 ctx.stroke();
 glowDot(ctx, shX + 10 * s, shY + 18 * s, 22 * s, pal.aura, 0.7);
 ball(ctx, shX + 10 * s, shY + 18 * s, 6.4 * s, 7.6 * s, pal.accent);
 // jaqueta brilhante aberta + moletom + cordões (base street, armadura por cima)
 poly(ctx, [[shX - 12 * s, shY], [shX + 16 * s, shY + 2 * s], [hipX + 12 * s, hy + 6 * s], [hipX - 10 * s, hy + 6 * s]], "#101016");
 ctx.strokeStyle = "rgba(200,215,255,0.55)"; ctx.lineWidth = 3.2 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(shX + 26 * s, shY + 12 * s); ctx.quadraticCurveTo(shX + 24 * s, (shY + hy) / 2, hipX + 15 * s, hy - 2 * s); ctx.stroke();
 ctx.strokeStyle = "#e8e8f2"; ctx.lineWidth = 2.3 * s;
 for (const off of [-3, 7]) {
  ctx.beginPath();
  ctx.moveTo(shX + off * s, shY + 8 * s);
  ctx.quadraticCurveTo(shX + (off + 3) * s, shY + 30 * s, shX + off * s, shY + 46 * s);
  ctx.stroke();
  ball(ctx, shX + off * s, shY + 49 * s, 2.8 * s, 3.4 * s, "#c9a227");
 }
 if (gear) {
  poly(ctx, [[shX - 27 * s, shY + 2 * s], [shX + 31 * s, shY + 4 * s], [shX + 25 * s, (shY + hy) / 2 + 14 * s], [hipX + 4 * s, hy + 10 * s], [hipX - 18 * s, hy + 6 * s], [shX - 24 * s, (shY + hy) / 2]], shade(gear.armorColor, 22));
  poly(ctx, [[shX - 20 * s, (shY + hy) / 2 + 8 * s], [shX + 24 * s, (shY + hy) / 2 + 12 * s], [hipX + 16 * s, hy + 8 * s], [hipX - 14 * s, hy + 6 * s]], shade(gear.armorColor, -22));
  ctx.strokeStyle = alpha(gear.weaponColor, 0.95); ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(shX + 22 * s, shY + 10 * s); ctx.quadraticCurveTo(shX + 20 * s, (shY + hy) / 2, hipX + 11 * s, hy - 2 * s); ctx.stroke();
  glowDot(ctx, shX + 9 * s, shY + 20 * s, (22 + gear.armorTier * 6) * s, gear.weaponColor, 0.8);
  ball(ctx, shX + 9 * s, shY + 20 * s, (6 + gear.armorTier * 1.5) * s, (7.4 + gear.armorTier * 1.6) * s, gear.weaponColor);
  if (gear.setTier >= 4) orbitParticles(ctx, (shX + hipX) / 2, (shY + hy) / 2, 74 * s, t, gear.weaponColor, 7);
 }
 seg(ctx, hipX - 21 * s, hy + 4 * s, hipX + 21 * s, hy + 4 * s, 11 * s, "#1c130a");
 // braço de apoio (rédea/volante/ombro)
 const reinEx = shX + 30 * s, reinEy = shY + 36 * s;
 const reinHx = mode === "cockpit" ? shX + 52 * s : shX + 58 * s, reinHy = shY + 54 * s;
 limb(ctx, shX - 6 * s, shY + 9 * s, reinEx, reinEy, 22 * s, 16 * s, shade(pal.cloth, -18), 0.36);
 limb(ctx, reinEx, reinEy, reinHx, reinHy, 17 * s, 13 * s, shade(pal.cloth, -2), 0.4);
 ball(ctx, reinHx, reinHy, 8.6 * s, 8.6 * s, "#d9a37e");
 // cabeça do Nero (óculos, cabelo espetado)
 drawHead(ctx, shX + 2 * s, shY - 5 * s, {
  x: 0, ground: 0, s: s * 1.08, bulk: 1, pal, skin: "#e0aa80",
  pose, t, p, head: "nero", weapon: "none", glasses: true, anime: true,
 }, lean * 0.5);
 if (gear && gear.helmetTier >= 0) drawGearHelmet(ctx, shX + 6 * s, shY - 31 * s, s * 1.02, gear);
 // braço da arma com ombreira
 const aShX = shX + 11 * s, aShY = shY + 8 * s;
 const elbowAng = armAng + (pose === "attack" ? 0.15 : 0.65);
 const ex = aShX + Math.sin(armAng) * 48 * s, ey = aShY + Math.cos(armAng) * 48 * s;
 const hx = ex + Math.sin(elbowAng) * 44 * s, hy2 = ey + Math.cos(elbowAng) * 44 * s;
 limb(ctx, aShX, aShY, ex, ey, 25 * s, 17 * s, pal.cloth, 0.38);
 ball(ctx, aShX, aShY - 5 * s, 20 * s, 16 * s, shade(pal.cloth, 46));
 ball(ctx, aShX + 2 * s, aShY + 6 * s, 17 * s, 12 * s, shade(pal.cloth, 16));
 ctx.strokeStyle = alpha(pal.accent, 0.92);
 ctx.lineWidth = 2.6 * s;
 ctx.beginPath(); ctx.arc(aShX, aShY - 3 * s, 18 * s, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
 limb(ctx, ex, ey, hx, hy2, 19 * s, 14 * s, shade(pal.cloth, 20), 0.4);
 ball(ctx, hx, hy2, 9 * s, 9 * s, "#d9a37e");
 if (pose === "attack") {
  const strength = Math.sin(clamp01((p - 0.3) / 0.34) * Math.PI);
  swoosh(ctx, aShX, aShY, 162 * s, -2.35, 0.8, pal.aura, strength);
 }
 drawWeapon(ctx, hx, hy2, weaponAng, {
  x: 0, ground: 0, s, bulk: 1, pal, skin: "#d9a37e", pose, t, p, head: "nero", weapon, gear,
 }, t);
 if (castK > 0.03) {
  glowDot(ctx, hx, hy2 - 32 * s, 84 * s * castK, pal.aura, 0.88);
  orbitParticles(ctx, hx, hy2 - 32 * s, 56 * s, t, pal.aura, 10);
 }
}

/* ---------- fera quadrúpede paramétrica (cavalo, lobo, tigre, grifo...) ---------- */

interface BeastOpts {
 body: string; mane: string; accent: string; aura: string;
 kind: "horse" | "unicorn" | "wolf" | "tiger" | "griffin";
 rider: Rider;
}

function drawBeast(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, o: BeastOpts) {
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.6;
 let bob = Math.sin(t * 2.3) * 2.4 * s, lunge = 0, flash = 0, fall = 0, jaw = 0.08;
 if (walking) bob = -Math.abs(Math.cos(ph)) * 6 * s;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 38, k) * s * (p > 0.64 ? 1 - smooth((p - 0.64) / 0.36) * 0.85 : 1); jaw = lerp(0.6, 0.05, k); bob = -Math.sin(clamp01(p) * Math.PI) * 10 * s; }
 if (pose === "cast") bob = -6 * s;
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -22 * k * s; flash = k; jaw = 0.5 * k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 38 * s; }
 if (pose === "victory") bob = -Math.abs(Math.sin(t * 4.3)) * 8 * s;
 const hipX = x - 58 * s + lunge * 0.4, chestX = x + 56 * s + lunge;
 const bodyY = ground - 132 * s + bob;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;
 // cauda fluindo (chamas no cavalo de fogo)
 for (let i = 0; i < 5; i++) {
  const k0 = i / 5, k1 = (i + 1) / 5;
  const sway = Math.sin(k0 * 2.8 - t * (walking ? 6 : 3)) * 16 * s * k0;
  const sway1 = Math.sin(k1 * 2.8 - t * (walking ? 6 : 3)) * 16 * s * k1;
  const col = o.kind === "horse" ? shade("#ff5a00", -i * 14) : shade(o.mane, -i * 9);
  seg(ctx, hipX - 40 * s - k0 * 96 * s, bodyY - 14 * s + sway + k0 * 66 * s,
   hipX - 40 * s - k1 * 96 * s, bodyY - 14 * s + sway1 + k1 * 66 * s, (30 - i * 4.6) * s, col);
 }
 if (o.kind === "horse") glowDot(ctx, hipX - 80 * s, bodyY + 16 * s, 54 * s, "#ff5a00", 0.5 + Math.sin(t * 6) * 0.15);
 // asas atrás (grifo/unicórnio)
 const flap = 0.5 + Math.sin(t * (walking ? 4.4 : 2.4)) * 0.34;
 if (o.kind === "griffin") featherWing(ctx, chestX - 30 * s, bodyY - 44 * s, 196 * s, flap, "#8a6a3a", o.accent);
 if (o.kind === "unicorn") featherWing(ctx, chestX - 26 * s, bodyY - 40 * s, 158 * s, flap, "#3d2a5e", o.accent);
 // patas em trote diagonal, cascos/garras no chão
 const paw = (shX: number, phase: number, stance: number, back: boolean, front: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 46 * s : stance;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 30 * s : 0;
  const footX = shX + sw, footY = ground - lift;
  const kneeX = (shX + footX) / 2 + (front ? -13 : 15) * s, kneeY = (bodyY + 36 * s + footY) / 2;
  const col = back ? shade(o.body, -38) : o.body;
  limb(ctx, shX, bodyY + 30 * s, kneeX, kneeY, (front ? 30 : 40) * s, 19 * s, col, 0.36);
  limb(ctx, kneeX, kneeY, footX, footY - 7 * s, 20 * s, 13 * s, shade(col, 10), 0.3);
  if (o.kind === "horse" || o.kind === "unicorn") {
   poly(ctx, [[footX - 9 * s, footY - 12 * s], [footX + 13 * s, footY - 11 * s], [footX + 17 * s, footY + 3 * s], [footX - 10 * s, footY + 4 * s]], "#241a30");
   if (o.kind === "horse") glowDot(ctx, footX + 4 * s, footY - 2 * s, 22 * s, "#ff7a1a", 0.65);
  } else {
   ball(ctx, footX + 7 * s, footY - 6 * s, 16 * s, 9 * s, shade(col, 4));
   for (let i = 0; i < 3; i++) poly(ctx, [[footX + (12 + i * 8) * s, footY - 9 * s], [footX + (29 + i * 8) * s, footY], [footX + (12 + i * 8) * s, footY + 1 * s]], "#efe6cf");
  }
 };
 paw(hipX - 4 * s, Math.PI, -15 * s, true, false);
 paw(chestX - 2 * s, 0, 15 * s, true, true);
 // corpo esculpido
 ctx.beginPath();
 ctx.moveTo(hipX - 56 * s, bodyY - 24 * s);
 ctx.quadraticCurveTo(hipX - 26 * s, bodyY - 62 * s, x, bodyY - 56 * s);
 ctx.quadraticCurveTo(chestX + 34 * s, bodyY - 58 * s, chestX + 52 * s, bodyY - 20 * s);
 ctx.quadraticCurveTo(chestX + 56 * s, bodyY + 30 * s, chestX + 18 * s, bodyY + 48 * s);
 ctx.quadraticCurveTo(x, bodyY + 58 * s, hipX - 24 * s, bodyY + 44 * s);
 ctx.quadraticCurveTo(hipX - 62 * s, bodyY + 24 * s, hipX - 56 * s, bodyY - 24 * s);
 ctx.closePath();
 const bg = ctx.createLinearGradient(hipX, bodyY - 62 * s, hipX + 30 * s, bodyY + 58 * s);
 bg.addColorStop(0, shade(o.body, 64));
 bg.addColorStop(0.4, shade(o.body, 18));
 bg.addColorStop(1, shade(o.body, -70));
 ctx.fillStyle = bg; ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)"; ctx.lineWidth = 2.6 * s; ctx.stroke();
 ball(ctx, hipX - 6 * s, bodyY + 10 * s, 40 * s, 44 * s, shade(o.body, 14), 0.35);
 ball(ctx, chestX + 14 * s, bodyY + 10 * s, 36 * s, 42 * s, shade(o.body, 24), -0.3);
 if (o.kind === "tiger") {
  ctx.strokeStyle = "rgba(18,16,28,0.85)"; ctx.lineWidth = 6 * s; ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
   const sx = hipX - 26 * s + i * 26 * s;
   ctx.beginPath(); ctx.moveTo(sx, bodyY - 44 * s); ctx.quadraticCurveTo(sx + 9 * s, bodyY - 8 * s, sx - 3 * s, bodyY + 26 * s); ctx.stroke();
  }
 }
 if (o.kind === "wolf") {
  for (let i = 0; i < 7; i++) {
   const k = i / 6;
   const sx = lerp(hipX - 30 * s, chestX + 36 * s, k);
   poly(ctx, [[sx - 12 * s, bodyY - 34 * s], [sx - 3 * s, bodyY - (66 - Math.abs(k - 0.6) * 26) * s], [sx + 14 * s, bodyY - 32 * s]], shade(o.mane, -Math.round(k * 20)));
  }
  orbitParticles(ctx, x, bodyY - 30 * s, 96 * s, t * 0.7, o.aura, 7);
 }
 paw(hipX + 10 * s, 0, -7 * s, false, false);
 paw(chestX + 12 * s, Math.PI, 22 * s, false, true);
 // pescoço + cabeça por espécie
 const headX = chestX + 82 * s, headY = bodyY - (o.kind === "horse" || o.kind === "unicorn" ? 104 : 76) * s + (walking ? Math.sin(ph) * 4 * s : Math.sin(t * 1.7) * 3 * s);
 limb(ctx, chestX + 26 * s, bodyY - 30 * s, headX - 14 * s, headY + 16 * s, 52 * s, 38 * s, shade(o.body, 12), 0.45);
 if (o.kind === "horse" || o.kind === "unicorn") {
  // crina fluindo (chamas / sombria)
  for (let i = 0; i < 5; i++) {
   const k = i / 4;
   const bx = lerp(chestX + 18 * s, headX - 22 * s, k);
   const by = lerp(bodyY - 58 * s, headY - 26 * s, k);
   const wave = Math.sin(t * 5 - i * 1.1) * 12 * s;
   ctx.beginPath();
   ctx.moveTo(bx, by);
   ctx.quadraticCurveTo(bx - 44 * s + wave, by + 26 * s, bx - 30 * s + wave * 1.5, by + 74 * s);
   ctx.quadraticCurveTo(bx - 6 * s, by + 40 * s, bx + 8 * s, by + 8 * s);
   ctx.closePath();
   const col = o.kind === "horse" ? "#ff5a00" : o.mane;
   const mg = ctx.createLinearGradient(bx, by, bx - 30 * s, by + 74 * s);
   mg.addColorStop(0, shade(col, 58)); mg.addColorStop(1, shade(col, -56));
   ctx.fillStyle = mg; ctx.fill();
  }
  if (o.kind === "horse") glowDot(ctx, chestX + 30 * s, bodyY - 70 * s, 62 * s, "#ff5a00", 0.55);
  ball(ctx, headX, headY, 34 * s, 27 * s, shade(o.body, 20), -0.35);
  poly(ctx, [[headX + 12 * s, headY - 20 * s], [headX + 72 * s, headY + 16 * s], [headX + 66 * s, headY + 34 * s], [headX + 8 * s, headY + 22 * s]], shade(o.body, 26));
  ball(ctx, headX + 62 * s, headY + 26 * s, 7 * s, 6 * s, "#171126");
  for (const [off, col] of [[-14, shade(o.body, -24)], [4, shade(o.body, 6)]] as [number, string][]) {
   poly(ctx, [[headX + off * s - 7 * s, headY - 22 * s], [headX + off * s, headY - 58 * s], [headX + off * s + 15 * s, headY - 26 * s]], col);
  }
  if (o.kind === "unicorn") {
   poly(ctx, [[headX + 16 * s, headY - 30 * s], [headX + 62 * s, headY - 84 * s], [headX + 30 * s, headY - 20 * s]], "#2a1656");
   glowDot(ctx, headX + 48 * s, headY - 66 * s, 30 * s, o.aura, 0.85);
   ctx.strokeStyle = alpha(o.aura, 0.9); ctx.lineWidth = 2.6 * s;
   ctx.beginPath(); ctx.moveTo(headX + 24 * s, headY - 34 * s); ctx.lineTo(headX + 56 * s, headY - 76 * s); ctx.stroke();
  }
 } else if (o.kind === "griffin") {
  ball(ctx, headX, headY, 32 * s, 29 * s, "#e8e2d2", -0.15);
  poly(ctx, [[headX + 16 * s, headY - 14 * s], [headX + 74 * s, headY + 4 * s], [headX + 44 * s, headY + 22 * s], [headX + 58 * s, headY + 40 * s], [headX + 14 * s, headY + 24 * s]], "#e8a41a");
  for (let i = 0; i < 4; i++) {
   poly(ctx, [[headX - (8 + i * 9) * s, headY - 22 * s], [headX - (26 + i * 11) * s, headY - (52 - i * 6) * s], [headX + (4 - i * 8) * s, headY - 26 * s]], shade("#e8e2d2", -i * 16));
  }
 } else {
  ball(ctx, headX, headY, 36 * s, 29 * s, shade(o.body, 20), -0.12);
  poly(ctx, [[headX + 10 * s, headY - 20 * s], [headX + 74 * s, headY - 2 * s], [headX + 78 * s, headY + 12 * s], [headX + 24 * s, headY + 16 * s]], shade(o.body, 28));
  ball(ctx, headX + 72 * s, headY + 4 * s, 8.4 * s, 7 * s, "#0c0d14");
  for (let i = 0; i < 4; i++) {
   const tx = headX + (34 + i * 11) * s;
   poly(ctx, [[tx, headY + 12 * s], [tx + 6 * s, headY + 12 * s], [tx + 3 * s, headY + 24 * s]], "#f2ecd8");
  }
  poly(ctx, [[headX + 58 * s, headY + 8 * s], [headX + 66 * s, headY + 8 * s], [headX + 62 * s, headY + 32 * s]], "#f2ecd8");
  ctx.save();
  ctx.translate(headX + 8 * s, headY + 14 * s);
  ctx.rotate(jaw);
  poly(ctx, [[-14 * s, -2 * s], [54 * s, 2 * s], [66 * s, 10 * s], [34 * s, 18 * s], [-6 * s, 14 * s]], shade(o.body, -6));
  ctx.restore();
  for (const [off, col] of [[-16, shade(o.mane, -28)], [2, o.mane]] as [number, string][]) {
   poly(ctx, [[headX + off * s - 8 * s, headY - 24 * s], [headX + off * s - 2 * s, headY - 62 * s], [headX + off * s + 17 * s, headY - 28 * s]], col);
  }
  if (o.kind === "tiger") {
   ctx.strokeStyle = "rgba(18,16,28,0.85)"; ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
   for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(headX - 8 * s + i * 13 * s, headY - 26 * s); ctx.lineTo(headX - 2 * s + i * 13 * s, headY - 8 * s); ctx.stroke(); }
  }
 }
 glowDot(ctx, headX + 20 * s, headY - 8 * s, 18 * s, o.aura, 0.9);
 ball(ctx, headX + 20 * s, headY - 8 * s, 5.4 * s, 6.6 * s, o.aura);
 ball(ctx, headX + 21 * s, headY - 8 * s, 2.4 * s, 4.8 * s, "#14060a");
 // sela + cavaleiro
 const saddleX = x - 2 * s, saddleY = bodyY - 54 * s;
 poly(ctx, [[saddleX - 36 * s, saddleY + 16 * s], [saddleX + 38 * s, saddleY + 12 * s], [saddleX + 28 * s, saddleY - 8 * s], [saddleX - 26 * s, saddleY - 10 * s]], "#4a2410");
 ctx.strokeStyle = alpha(o.accent, 0.92); ctx.lineWidth = 2.8 * s;
 ctx.beginPath(); ctx.moveTo(saddleX - 34 * s, saddleY + 14 * s); ctx.lineTo(saddleX + 36 * s, saddleY + 10 * s); ctx.stroke();
 if (o.rider) drawRider(ctx, saddleX, saddleY - 14 * s, s * 0.96, o.rider.pal, o.rider.weapon, pose, t, p, "seated", o.rider.gear);
 if (flash > 0.02) {
  ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c";
  ctx.beginPath(); ctx.ellipse(x + 8 * s, bodyY - 20 * s, 140 * s, 104 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
 }
 ctx.restore();
}


/* ---------- fênix, serpente, ciclope, mutante ---------- */

function drawPhoenix(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let bob = Math.sin(t * 2.4) * 8 * s - 26 * s, lunge = 0, flash = 0, fall = 0;
 if (walking) bob = Math.sin(t * 3.6) * 11 * s - 30 * s;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 42, k) * s; bob -= Math.sin(clamp01(p) * Math.PI) * 16 * s; }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -24 * k * s; flash = k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 60 * s; }
 const cx = x + lunge, bodyY = ground - 150 * s + bob;
 const flap = 0.5 + Math.sin(t * (walking ? 6.4 : 4.2)) * 0.46;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;
 glowDot(ctx, cx, bodyY, 170 * s, "#ff5a00", 0.42 + Math.sin(t * 5) * 0.1);
 // cauda de penas de fogo
 for (let i = 0; i < 6; i++) {
  const k = i / 5;
  const wave = Math.sin(t * 4.4 - i * 0.9) * 18 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 44 * s, bodyY + 6 * s);
  ctx.quadraticCurveTo(cx - (120 + k * 40) * s, bodyY + (18 + k * 44) * s + wave, cx - (168 + k * 30) * s, bodyY + (66 + k * 52) * s + wave * 1.4);
  ctx.quadraticCurveTo(cx - 96 * s, bodyY + (34 + k * 30) * s + wave, cx - 34 * s, bodyY + 22 * s);
  ctx.closePath();
  const col = i % 2 ? "#7c2a8f" : "#ff5a00";
  const g = ctx.createLinearGradient(cx, bodyY, cx - 190 * s, bodyY + 110 * s);
  g.addColorStop(0, shade(col, 66)); g.addColorStop(1, shade(col, -52));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "rgba(6,3,18,0.5)"; ctx.lineWidth = 1.8 * s; ctx.stroke();
 }
 featherWing(ctx, cx - 16 * s, bodyY - 26 * s, 224 * s, Math.max(0, flap - 0.14), "#4a1440", "#ff7a1a");
 // corpo
 ball(ctx, cx, bodyY, 62 * s, 48 * s, "#2e1230", -0.18);
 ball(ctx, cx + 30 * s, bodyY - 8 * s, 40 * s, 38 * s, "#571d4a", -0.2);
 for (let i = 0; i < 4; i++) {
  ctx.strokeStyle = `rgba(255,${122 + i * 22},26,0.75)`;
  ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx + 18 * s - i * 18 * s, bodyY + 14 * s, 26 * s, Math.PI * 0.15, Math.PI * 0.8);
  ctx.stroke();
 }
 // garras recolhidas
 for (const off of [-16, 18]) {
  limb(ctx, cx + off * s, bodyY + 38 * s, cx + (off - 8) * s, bodyY + 74 * s, 17 * s, 11 * s, "#8a5a10", 0.4);
  for (let i = 0; i < 3; i++) poly(ctx, [[cx + (off - 16 + i * 9) * s, bodyY + 72 * s], [cx + (off - 6 + i * 10) * s, bodyY + 92 * s], [cx + (off - 4 + i * 9) * s, bodyY + 70 * s]], "#e8c96a");
 }
 featherWing(ctx, cx + 2 * s, bodyY - 40 * s, 238 * s, flap, "#6e1d5e", "#ffb020");
 // pescoço + cabeça com crista de chamas
 const headX = cx + 92 * s, headY = bodyY - 78 * s + Math.sin(t * 2.8) * 4 * s;
 limb(ctx, cx + 42 * s, bodyY - 30 * s, headX - 16 * s, headY + 14 * s, 40 * s, 28 * s, "#571d4a", 0.45);
 for (let i = 0; i < 5; i++) {
  const wave = Math.sin(t * 6 - i * 1.2) * 9 * s;
  ctx.beginPath();
  ctx.moveTo(headX - (6 + i * 8) * s, headY - 20 * s);
  ctx.quadraticCurveTo(headX - (34 + i * 13) * s + wave, headY - (52 + i * 4) * s, headX - (58 + i * 15) * s + wave * 1.5, headY - (26 - i * 7) * s);
  ctx.quadraticCurveTo(headX - (24 + i * 9) * s, headY - 18 * s, headX - (2 + i * 7) * s, headY - 8 * s);
  ctx.closePath();
  const col = i % 2 ? "#a855f7" : "#ff7a1a";
  const g = ctx.createLinearGradient(headX, headY - 50 * s, headX - 90 * s, headY);
  g.addColorStop(0, shade(col, 70)); g.addColorStop(1, shade(col, -46));
  ctx.fillStyle = g; ctx.fill();
 }
 ball(ctx, headX, headY, 29 * s, 25 * s, "#6e2458", -0.15);
 poly(ctx, [[headX + 14 * s, headY - 12 * s], [headX + 68 * s, headY + 6 * s], [headX + 38 * s, headY + 20 * s], [headX + 52 * s, headY + 36 * s], [headX + 12 * s, headY + 20 * s]], "#e8a41a");
 glowDot(ctx, headX + 16 * s, headY - 6 * s, 18 * s, "#ffb020", 0.95);
 ball(ctx, headX + 16 * s, headY - 6 * s, 5.4 * s, 6.6 * s, "#ffb020");
 ball(ctx, headX + 17 * s, headY - 6 * s, 2.4 * s, 4.8 * s, "#14060a");
 if (rider) drawRider(ctx, cx - 6 * s, bodyY - 52 * s, s * 0.94, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 if (flash > 0.02) { ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c"; ctx.beginPath(); ctx.ellipse(cx, bodyY - 20 * s, 150 * s, 110 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
 ctx.restore();
}

function drawSerpent(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let lunge = 0, flash = 0, fall = 0, jaw = 0.1;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 44, k) * s; jaw = lerp(0.65, 0.05, k); }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -24 * k * s; flash = k; jaw = 0.5 * k; }
 if (pose === "die") fall = smooth(p);
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;
 // ondas de energia sob a serpente
 for (let i = 0; i < 3; i++) {
  ctx.strokeStyle = `rgba(45,212,191,${0.55 - i * 0.15})`;
  ctx.lineWidth = 4 * s; ctx.lineCap = "round";
  ctx.beginPath();
  for (let px = -190; px <= 190; px += 16) {
   const yy = ground - (4 + i * 9) * s + Math.sin(px * 0.045 + t * 5 + i) * 6 * s;
   if (px === -190) ctx.moveTo(x + px * s, yy); else ctx.lineTo(x + px * s, yy);
  }
  ctx.stroke();
 }
 // corpo ondulando em segmentos
 const pts: [number, number][] = [];
 for (let i = 0; i <= 10; i++) {
  const k = i / 10;
  pts.push([
   x - 180 * s + k * 300 * s + lunge * k,
   ground - (34 + Math.sin(k * Math.PI * 2.1 - t * (walking ? 7 : 3.4)) * 30 + k * k * 128) * s + fall * 60 * s * k,
  ]);
 }
 for (let i = pts.length - 2; i >= 0; i--) {
  const a = pts[i]!, b = pts[i + 1]!;
  seg(ctx, a[0], a[1], b[0], b[1], (16 + i * 4.4) * s, shade("#0f5e56", i * 7));
 }
 // barbatana dorsal translúcida
 for (let i = 2; i < pts.length - 1; i++) {
  const a = pts[i]!;
  poly(ctx, [[a[0] - 12 * s, a[1] - 18 * s], [a[0] - 2 * s, a[1] - 52 * s], [a[0] + 14 * s, a[1] - 16 * s]], "#2dd4bf");
 }
 const head = pts[pts.length - 1]!;
 const headX = head[0] + 34 * s, headY = head[1] - 12 * s;
 ball(ctx, headX, headY, 42 * s, 31 * s, "#12806e", -0.14);
 poly(ctx, [[headX + 14 * s, headY - 22 * s], [headX + 80 * s, headY - 4 * s], [headX + 84 * s, headY + 10 * s], [headX + 28 * s, headY + 16 * s]], "#17a58c");
 for (let i = 0; i < 4; i++) {
  const tx = headX + (38 + i * 12) * s;
  poly(ctx, [[tx, headY + 12 * s], [tx + 6 * s, headY + 12 * s], [tx + 3 * s, headY + 26 * s]], "#f2ecd8");
 }
 ctx.save();
 ctx.translate(headX + 10 * s, headY + 14 * s);
 ctx.rotate(jaw);
 poly(ctx, [[-14 * s, -2 * s], [60 * s, 2 * s], [72 * s, 10 * s], [36 * s, 19 * s], [-6 * s, 15 * s]], "#0d6e5e");
 ctx.restore();
 // língua bifurcada + chifres de coral
 ctx.strokeStyle = "#ff5d8f"; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
 const tongue = 18 + Math.sin(t * 7) * 8;
 ctx.beginPath(); ctx.moveTo(headX + 80 * s, headY + 8 * s); ctx.lineTo(headX + (80 + tongue) * s, headY + 12 * s);
 ctx.moveTo(headX + (80 + tongue) * s, headY + 12 * s); ctx.lineTo(headX + (94 + tongue) * s, headY + 4 * s);
 ctx.moveTo(headX + (80 + tongue) * s, headY + 12 * s); ctx.lineTo(headX + (94 + tongue) * s, headY + 20 * s); ctx.stroke();
 for (const off of [0, 16]) {
  ctx.beginPath();
  ctx.moveTo(headX - 12 * s, headY - 24 * s + off * s * 0.4);
  ctx.quadraticCurveTo(headX - 54 * s, headY - 56 * s + off * s, headX - 80 * s, headY - 34 * s + off * s);
  ctx.quadraticCurveTo(headX - 46 * s, headY - 30 * s + off * s, headX - 2 * s, headY - 12 * s + off * s * 0.4);
  ctx.closePath();
  ctx.fillStyle = off ? "#c9b8a3" : "#e8e2d2"; ctx.fill();
 }
 glowDot(ctx, headX + 24 * s, headY - 10 * s, 19 * s, "#2dd4bf", 0.95);
 ball(ctx, headX + 24 * s, headY - 10 * s, 6 * s, 7.4 * s, "#2dd4bf");
 ball(ctx, headX + 25 * s, headY - 10 * s, 2.6 * s, 5.4 * s, "#04140f");
 const saddle = pts[6]!;
 if (rider) drawRider(ctx, saddle[0] + 6 * s, saddle[1] - 34 * s, s * 0.94, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 if (flash > 0.02) { ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c"; ctx.beginPath(); ctx.ellipse(x, ground - 110 * s, 170 * s, 110 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
 ctx.restore();
}

function drawCyclops(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.15;
 let bob = Math.sin(t * 1.9) * 3 * s, lunge = 0, flash = 0, fall = 0, armSwing = Math.sin(t * 1.9) * 0.1;
 if (walking) { bob = -Math.abs(Math.cos(ph)) * 7 * s; armSwing = Math.sin(ph) * 0.5; }
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-10, 40, k) * s; armSwing = lerp(-1.7, 0.9, (swingCurve(p) + 1) / 2); }
 if (pose === "cast") armSwing = -1.9;
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -26 * k * s; flash = k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 60 * s; }
 const hipX = x + lunge * 0.5, hipY = ground - 196 * s + bob;
 const shX = hipX + 16 * s, shY = hipY - 132 * s;
 ctx.save();
 if (fall > 0) { ctx.globalAlpha = 1 - fall * 0.3; ctx.translate(x, ground); ctx.rotate(-fall * 0.5); ctx.translate(-x, -ground); }
 // pernas gigantes pisando firme
 const legC = (phase: number, stance: number, back: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 62 * s : stance;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 34 * s : 0;
  const footX = hipX + sw, footY = ground - lift;
  const kneeX = (hipX + footX) / 2 + 16 * s, kneeY = (hipY + footY) / 2;
  const col = back ? "#4a5a44" : "#64755a";
  limb(ctx, hipX, hipY, kneeX, kneeY, 58 * s, 36 * s, col, 0.38);
  limb(ctx, kneeX, kneeY, footX, footY - 10 * s, 38 * s, 26 * s, shade(col, 10), 0.32);
  poly(ctx, [[footX - 20 * s, footY - 14 * s], [footX + 26 * s, footY - 12 * s], [footX + 48 * s, footY + 2 * s], [footX + 44 * s, footY + 9 * s], [footX - 22 * s, footY + 9 * s]], shade(col, -18));
  for (let i = 0; i < 3; i++) ball(ctx, footX + (30 + i * 11) * s, footY + 2 * s, 7 * s, 6 * s, shade(col, 22));
  if (walking && lift < 5 * s) { ctx.globalAlpha = 0.4; ball(ctx, footX - 24 * s, ground - 4 * s, 34 * s, 10 * s, "#8a7ab8"); ctx.globalAlpha = 1; }
 };
 legC(Math.PI, -34 * s, true);
 // braço de trás com clava de pedra
 const bShX = shX - 34 * s, bShY = shY + 16 * s;
 const bEx = bShX + Math.sin(-armSwing - 0.3) * 86 * s, bEy = bShY + Math.cos(-armSwing - 0.3) * 86 * s;
 const bHx = bEx + Math.sin(-armSwing + 0.25) * 80 * s, bHy = bEy + Math.cos(-armSwing + 0.25) * 80 * s;
 limb(ctx, bShX, bShY, bEx, bEy, 48 * s, 34 * s, "#55654e", 0.38);
 limb(ctx, bEx, bEy, bHx, bHy, 36 * s, 27 * s, "#64755a", 0.4);
 ball(ctx, bHx, bHy, 19 * s, 18 * s, "#71856a");
 seg(ctx, bHx - 10 * s, bHy + 26 * s, bHx + 34 * s, bHy - 108 * s, 20 * s, "#3d2a16");
 ball(ctx, bHx + 40 * s, bHy - 124 * s, 34 * s, 40 * s, "#5a5a68", 0.4);
 ball(ctx, bHx + 24 * s, bHy - 96 * s, 24 * s, 28 * s, "#6e6e7e", 0.3);
 // tronco colossal com barriga e peitoral
 ctx.beginPath();
 ctx.moveTo(shX - 62 * s, shY - 8 * s);
 ctx.quadraticCurveTo(shX + 6 * s, shY - 34 * s, shX + 66 * s, shY + 6 * s);
 ctx.quadraticCurveTo(shX + 78 * s, (shY + hipY) / 2, hipX + 52 * s, hipY + 16 * s);
 ctx.lineTo(hipX - 52 * s, hipY + 16 * s);
 ctx.quadraticCurveTo(shX - 72 * s, (shY + hipY) / 2, shX - 62 * s, shY - 8 * s);
 ctx.closePath();
 const tg = ctx.createLinearGradient(shX - 66 * s, shY, shX + 70 * s, hipY);
 tg.addColorStop(0, "#46543f"); tg.addColorStop(0.45, "#7d9172"); tg.addColorStop(1, "#39462f");
 ctx.fillStyle = tg; ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)"; ctx.lineWidth = 3 * s; ctx.stroke();
 ball(ctx, shX + 22 * s, shY + 44 * s, 42 * s, 38 * s, "#8ba380", 0.15);
 ball(ctx, hipX + 12 * s, hipY - 34 * s, 44 * s, 36 * s, "#71856a");
 // cicatrizes + tatuagem tribal
 ctx.strokeStyle = "rgba(30,20,24,0.75)"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(shX - 30 * s, shY + 30 * s); ctx.lineTo(shX + 6 * s, shY + 78 * s); ctx.stroke();
 ctx.strokeStyle = "rgba(20,14,30,0.8)";
 ctx.beginPath(); ctx.arc(shX + 30 * s, shY + 52 * s, 24 * s, 0.4, Math.PI * 1.7); ctx.stroke();
 // tanga de couro + cinto de ossos
 poly(ctx, [[hipX - 54 * s, hipY + 8 * s], [hipX + 54 * s, hipY + 8 * s], [hipX + 34 * s, hipY + 66 * s], [hipX, hipY + 84 * s], [hipX - 34 * s, hipY + 66 * s]], "#4a2c14");
 seg(ctx, hipX - 54 * s, hipY + 6 * s, hipX + 54 * s, hipY + 6 * s, 16 * s, "#2c1a0a");
 for (let i = -2; i <= 2; i++) ball(ctx, hipX + i * 24 * s, hipY + 22 * s, 8 * s, 11 * s, "#e8e2d2");
 legC(0, 36 * s, false);
 // cabeça: UM olho gigante, presa, orelhas pontudas
 const headX = shX + 26 * s, headY = shY - 58 * s;
 ball(ctx, headX, headY, 52 * s, 48 * s, "#7d9172", -0.06);
 poly(ctx, [[headX - 40 * s, headY - 34 * s], [headX - 84 * s, headY - 66 * s], [headX - 30 * s, headY - 6 * s]], "#64755a");
 poly(ctx, [[headX + 34 * s, headY - 40 * s], [headX + 66 * s, headY - 78 * s], [headX + 48 * s, headY - 18 * s]], "#71856a");
 // tufo de cabelo espetado
 for (let i = 0; i < 5; i++) {
  poly(ctx, [[headX - (34 - i * 16) * s, headY - 40 * s], [headX - (46 - i * 20) * s, headY - (86 - Math.abs(i - 2) * 10) * s], [headX - (14 - i * 16) * s, headY - 44 * s]], "#1c2416");
 }
 glowDot(ctx, headX + 12 * s, headY - 10 * s, 44 * s, "#ffb020", 0.9);
 ctx.fillStyle = "#f7f2ea";
 ctx.beginPath(); ctx.ellipse(headX + 12 * s, headY - 10 * s, 24 * s, 27 * s, 0, 0, Math.PI * 2); ctx.fill();
 const ig = ctx.createRadialGradient(headX + 12 * s, headY - 22 * s, 4 * s, headX + 12 * s, headY - 10 * s, 24 * s);
 ig.addColorStop(0, "#ffd76a"); ig.addColorStop(0.55, "#e08a00"); ig.addColorStop(1, "#6e3c00");
 ctx.fillStyle = ig;
 ctx.beginPath(); ctx.ellipse(headX + 14 * s, headY - 10 * s, 16 * s, 21 * s, 0, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = "#140a06";
 ctx.beginPath(); ctx.ellipse(headX + 15 * s, headY - 10 * s, 7 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = "#ffffff";
 ctx.beginPath(); ctx.arc(headX + 21 * s, headY - 22 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
 ctx.strokeStyle = "rgba(20,26,16,0.9)"; ctx.lineWidth = 9 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(headX - 22 * s, headY - 44 * s); ctx.lineTo(headX + 44 * s, headY - 36 * s); ctx.stroke();
 // nariz largo + boca com presas
 ball(ctx, headX + 34 * s, headY + 16 * s, 15 * s, 11 * s, "#8ba380");
 ctx.strokeStyle = "rgba(40,26,20,0.92)"; ctx.lineWidth = 5 * s;
 ctx.beginPath(); ctx.moveTo(headX - 8 * s, headY + 36 * s); ctx.quadraticCurveTo(headX + 24 * s, headY + 46 * s, headX + 48 * s, headY + 32 * s); ctx.stroke();
 poly(ctx, [[headX + 30 * s, headY + 40 * s], [headX + 40 * s, headY + 40 * s], [headX + 35 * s, headY + 12 * s]], "#f2ecd8");
 poly(ctx, [[headX + 2 * s, headY + 42 * s], [headX + 11 * s, headY + 42 * s], [headX + 6 * s, headY + 20 * s]], "#e2d6ba");
 // braço da frente gigante
 const fShX = shX + 44 * s, fShY = shY + 22 * s;
 const fEx = fShX + Math.sin(armSwing + 0.35) * 88 * s, fEy = fShY + Math.cos(armSwing + 0.35) * 88 * s;
 const fHx = fEx + Math.sin(armSwing - 0.2) * 82 * s, fHy = fEy + Math.cos(armSwing - 0.2) * 82 * s;
 limb(ctx, fShX, fShY, fEx, fEy, 52 * s, 37 * s, "#71856a", 0.38);
 ball(ctx, fShX, fShY - 8 * s, 34 * s, 28 * s, "#8ba380");
 limb(ctx, fEx, fEy, fHx, fHy, 40 * s, 29 * s, "#7d9172", 0.42);
 ball(ctx, fHx, fHy, 21 * s, 20 * s, "#8ba380");
 for (let i = 0; i < 3; i++) ball(ctx, fHx + (10 + i * 11) * s, fHy + 12 * s, 8 * s, 9 * s, "#71856a");
 // Nero sentado no ombro do ciclope
 if (rider) drawRider(ctx, shX - 40 * s, shY - 30 * s, s * 0.82, rider.pal, rider.weapon, pose, t, p, "shoulder", rider.gear);
 if (flash > 0.02) { ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c"; ctx.beginPath(); ctx.ellipse(x, ground - 220 * s, 150 * s, 210 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
 ctx.restore();
}

function drawMutant(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.45;
 let bob = Math.sin(t * 2.6) * 3 * s, lunge = 0, flash = 0, fall = 0, jaw = 0.12, armSwing = Math.sin(t * 2.2) * 0.14;
 if (walking) { bob = -Math.abs(Math.cos(ph)) * 7 * s; armSwing = Math.sin(ph) * 0.55; }
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-10, 46, k) * s; jaw = lerp(0.7, 0.05, k); armSwing = lerp(-1.9, 1.1, (swingCurve(p) + 1) / 2); }
 if (pose === "cast") { armSwing = -2.1; jaw = 0.5; }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -26 * k * s; flash = k; jaw = 0.6 * k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 54 * s; }
 const hipX = x - 18 * s + lunge * 0.5, hipY = ground - 168 * s + bob;
 const shX = hipX + 52 * s, shY = hipY - 104 * s;
 ctx.save();
 if (fall > 0) ctx.globalAlpha = 1 - fall * 0.3;
 // cauda com ferrão
 for (let i = 0; i < 5; i++) {
  const k0 = i / 5, k1 = (i + 1) / 5;
  seg(ctx, hipX - 30 * s - k0 * 130 * s, hipY + 10 * s + Math.sin(k0 * 3 - t * 4) * 18 * s * k0 - k0 * k0 * 70 * s,
   hipX - 30 * s - k1 * 130 * s, hipY + 10 * s + Math.sin(k1 * 3 - t * 4) * 18 * s * k1 - k1 * k1 * 70 * s,
   (30 - i * 4.4) * s, shade("#3d2a5e", -i * 6));
 }
 poly(ctx, [[hipX - 158 * s, hipY - 66 * s], [hipX - 196 * s, hipY - 96 * s], [hipX - 150 * s, hipY - 40 * s]], "#c084fc");
 glowDot(ctx, hipX - 172 * s, hipY - 72 * s, 26 * s, "#a855f7", 0.85);
 // pernas digitígradas musculosas
 const legM = (phase: number, stance: number, back: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 56 * s : stance;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 32 * s : 0;
  const footX = hipX + sw, footY = ground - lift;
  const kneeX = (hipX + footX) / 2 + 30 * s, kneeY = (hipY + footY) / 2 - 8 * s;
  const col = back ? "#33234e" : "#4a3470";
  limb(ctx, hipX, hipY, kneeX, kneeY, 52 * s, 32 * s, col, 0.4);
  limb(ctx, kneeX, kneeY, footX - 16 * s, footY - 26 * s, 30 * s, 20 * s, shade(col, 12), 0.34);
  limb(ctx, footX - 16 * s, footY - 26 * s, footX + 8 * s, footY - 6 * s, 20 * s, 15 * s, shade(col, 20), 0.4);
  for (let i = 0; i < 3; i++) poly(ctx, [[footX + (8 + i * 10) * s, footY - 11 * s], [footX + (36 + i * 11) * s, footY], [footX + (8 + i * 10) * s, footY + 2 * s]], "#e8e2d2");
 };
 legM(Math.PI, -36 * s, true);
 // braço extra nas costas (mutante!)
 const xShX = shX - 30 * s, xShY = shY - 26 * s;
 const xEx = xShX + Math.sin(-armSwing - 0.9) * 76 * s, xEy = xShY + Math.cos(-armSwing - 0.9) * 76 * s;
 const xHx = xEx + Math.sin(-armSwing - 0.2) * 70 * s, xHy = xEy + Math.cos(-armSwing - 0.2) * 70 * s;
 limb(ctx, xShX, xShY, xEx, xEy, 34 * s, 24 * s, "#3d2a5e", 0.38);
 limb(ctx, xEx, xEy, xHx, xHy, 26 * s, 19 * s, "#4a3470", 0.42);
 for (let i = 0; i < 3; i++) poly(ctx, [[xHx + (i - 1) * 12 * s, xHy + 8 * s], [xHx + (i - 1) * 17 * s, xHy + 40 * s], [xHx + (i - 1) * 12 * s + 8 * s, xHy + 6 * s]], "#e8e2d2");
 // tronco curvado colossal + espinhos de cristal nas costas
 ctx.beginPath();
 ctx.moveTo(shX - 56 * s, shY - 16 * s);
 ctx.quadraticCurveTo(shX + 26 * s, shY - 40 * s, shX + 62 * s, shY + 16 * s);
 ctx.quadraticCurveTo(shX + 56 * s, (shY + hipY) / 2, hipX + 44 * s, hipY + 14 * s);
 ctx.lineTo(hipX - 46 * s, hipY + 14 * s);
 ctx.quadraticCurveTo(shX - 66 * s, (shY + hipY) / 2, shX - 56 * s, shY - 16 * s);
 ctx.closePath();
 const tg = ctx.createLinearGradient(shX - 60 * s, shY, shX + 64 * s, hipY);
 tg.addColorStop(0, "#2e1e4a"); tg.addColorStop(0.45, "#5e4390"); tg.addColorStop(1, "#241640");
 ctx.fillStyle = tg; ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.62)"; ctx.lineWidth = 3 * s; ctx.stroke();
 ball(ctx, shX + 20 * s, shY + 38 * s, 40 * s, 36 * s, "#6e52a8", 0.2);
 // veias de energia roxa
 ctx.strokeStyle = `rgba(192,132,252,${0.65 + Math.sin(t * 4) * 0.25})`;
 ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(shX - 34 * s, shY + 6 * s);
 ctx.lineTo(shX - 4 * s, shY + 48 * s);
 ctx.lineTo(shX + 26 * s, shY + 30 * s);
 ctx.lineTo(shX + 8 * s, hipY - 26 * s);
 ctx.stroke();
 glowDot(ctx, shX + 2 * s, shY + 44 * s, 40 * s, "#a855f7", 0.55);
 for (let i = 0; i < 6; i++) {
  const k = i / 5;
  const sx = lerp(hipX - 34 * s, shX - 6 * s, k);
  const sy = lerp(hipY - 26 * s, shY - 34 * s, k);
  poly(ctx, [[sx - 11 * s, sy + 12 * s], [sx - 30 * s, sy - (34 - Math.abs(k - 0.5) * 22) * s], [sx + 13 * s, sy + 8 * s]], i % 2 ? "#8b5cf6" : "#c084fc");
 }
 legM(0, 38 * s, false);
 // cabeça bestial com mandíbula e chifres
 const headX = shX + 78 * s, headY = shY - 34 * s + (walking ? Math.sin(ph) * 4 * s : 0);
 limb(ctx, shX + 34 * s, shY + 6 * s, headX - 24 * s, headY + 16 * s, 48 * s, 36 * s, "#543e82", 0.45);
 ball(ctx, headX, headY, 44 * s, 36 * s, "#5e4390", -0.12);
 poly(ctx, [[headX + 14 * s, headY - 24 * s], [headX + 82 * s, headY - 4 * s], [headX + 86 * s, headY + 12 * s], [headX + 30 * s, headY + 18 * s]], "#6e52a8");
 for (let i = 0; i < 4; i++) {
  const tx = headX + (40 + i * 12) * s;
  poly(ctx, [[tx, headY + 13 * s], [tx + 7 * s, headY + 13 * s], [tx + 3 * s, headY + 28 * s]], "#f2ecd8");
 }
 poly(ctx, [[headX + 64 * s, headY + 8 * s], [headX + 73 * s, headY + 8 * s], [headX + 68 * s, headY + 38 * s]], "#f2ecd8");
 ctx.save();
 ctx.translate(headX + 10 * s, headY + 16 * s);
 ctx.rotate(jaw);
 poly(ctx, [[-16 * s, -2 * s], [64 * s, 2 * s], [76 * s, 11 * s], [38 * s, 20 * s], [-8 * s, 16 * s]], "#46306e");
 poly(ctx, [[48 * s, 4 * s], [56 * s, 4 * s], [52 * s, -12 * s]], "#f2ecd8");
 ctx.restore();
 for (const off of [0, 18]) {
  ctx.beginPath();
  ctx.moveTo(headX - 16 * s, headY - 28 * s + off * s * 0.4);
  ctx.quadraticCurveTo(headX - 66 * s, headY - 70 * s + off * s, headX - 94 * s, headY - 40 * s + off * s);
  ctx.quadraticCurveTo(headX - 54 * s, headY - 36 * s + off * s, headX - 4 * s, headY - 14 * s + off * s * 0.4);
  ctx.closePath();
  ctx.fillStyle = off ? "#b8a888" : "#e8e2d2"; ctx.fill();
 }
 glowDot(ctx, headX + 26 * s, headY - 12 * s, 22 * s, "#ff2244", 0.95);
 ball(ctx, headX + 26 * s, headY - 12 * s, 6.4 * s, 7.8 * s, "#ff4757");
 ball(ctx, headX + 27 * s, headY - 12 * s, 2.8 * s, 5.8 * s, "#14060a");
 glowDot(ctx, headX - 8 * s, headY - 18 * s, 14 * s, "#ff2244", 0.8);
 ball(ctx, headX - 8 * s, headY - 18 * s, 4.4 * s, 5.6 * s, "#ff4757");
 // braço principal com garras enormes
 const fShX = shX + 40 * s, fShY = shY + 24 * s;
 const fEx = fShX + Math.sin(armSwing + 0.4) * 92 * s, fEy = fShY + Math.cos(armSwing + 0.4) * 92 * s;
 const fHx = fEx + Math.sin(armSwing - 0.25) * 86 * s, fHy = fEy + Math.cos(armSwing - 0.25) * 86 * s;
 limb(ctx, fShX, fShY, fEx, fEy, 52 * s, 36 * s, "#543e82", 0.4);
 ball(ctx, fShX, fShY - 8 * s, 34 * s, 28 * s, "#6e52a8");
 limb(ctx, fEx, fEy, fHx, fHy, 40 * s, 28 * s, "#5e4390", 0.44);
 ball(ctx, fHx, fHy, 21 * s, 20 * s, "#6e52a8");
 for (let i = 0; i < 3; i++) {
  poly(ctx, [[fHx + (8 + i * 13) * s, fHy + 10 * s], [fHx + (30 + i * 16) * s, fHy + 48 * s], [fHx + (18 + i * 13) * s, fHy + 6 * s]], "#f2ecd8");
 }
 if (rider) drawRider(ctx, hipX + 6 * s, hipY - 66 * s, s * 0.88, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 if (flash > 0.02) { ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c"; ctx.beginPath(); ctx.ellipse(x + 10 * s, ground - 190 * s, 160 * s, 190 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
 ctx.restore();
}


/* ---------- veículos: skate, moto, carros, tanque, nave, mecha ---------- */

function wheel(ctx: Ctx, x: number, y: number, r: number, t: number, color: string, speed = 9) {
 ctx.fillStyle = "#0c0c14";
 ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.8)"; ctx.lineWidth = 2.4; ctx.stroke();
 ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = Math.max(2.4, r * 0.14);
 ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
 ctx.strokeStyle = "#c8cede"; ctx.lineWidth = Math.max(2, r * 0.12); ctx.lineCap = "round";
 for (let i = 0; i < 5; i++) {
  const a = t * speed + (i / 5) * Math.PI * 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
  ctx.stroke();
 }
 ball(ctx, x, y, r * 0.24, r * 0.24, color);
}

function drawSkate(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let bob = Math.sin(t * 3) * 5 * s - 14 * s, lunge = 0, tilt = Math.sin(t * 2.2) * 0.04;
 if (walking) { bob = Math.sin(t * 4.6) * 7 * s - 16 * s; tilt = Math.sin(t * 3.4) * 0.07; }
 if (pose === "attack") { lunge = lerp(-8, 40, clamp01((p - 0.3) / 0.3)) * s; tilt = -0.12; }
 if (pose === "hurt") lunge = -22 * Math.sin(clamp01(p) * Math.PI) * s;
 const cx = x + lunge, deckY = ground - 26 * s + bob;
 ctx.save();
 ctx.translate(cx, deckY);
 ctx.rotate(tilt);
 ctx.translate(-cx, -deckY);
 glowDot(ctx, cx, deckY + 16 * s, 120 * s, "#a855f7", 0.6);
 // rastro neon
 const trail = ctx.createLinearGradient(cx - 90 * s, deckY, cx - 220 * s, deckY + 10 * s);
 trail.addColorStop(0, "rgba(168,85,247,0.75)");
 trail.addColorStop(1, "rgba(168,85,247,0)");
 ctx.fillStyle = trail;
 ctx.beginPath();
 ctx.moveTo(cx - 88 * s, deckY - 2 * s);
 ctx.lineTo(cx - 224 * s, deckY + 16 * s);
 ctx.lineTo(cx - 88 * s, deckY + 14 * s);
 ctx.closePath(); ctx.fill();
 // prancha futurista com ponta levantada
 poly(ctx, [
  [cx - 104 * s, deckY - 8 * s], [cx - 70 * s, deckY + 4 * s], [cx + 74 * s, deckY + 2 * s],
  [cx + 112 * s, deckY - 22 * s], [cx + 118 * s, deckY - 8 * s], [cx + 80 * s, deckY + 16 * s],
  [cx - 76 * s, deckY + 18 * s], [cx - 110 * s, deckY + 4 * s],
 ], "#1b1430");
 ctx.strokeStyle = "rgba(192,132,252,0.95)"; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(cx - 96 * s, deckY + 8 * s); ctx.quadraticCurveTo(cx, deckY + 18 * s, cx + 104 * s, deckY - 10 * s); ctx.stroke();
 for (const off of [-62, 62]) {
  glowDot(ctx, cx + off * s, deckY + 24 * s, 30 * s, "#38e1ff", 0.85);
  ball(ctx, cx + off * s, deckY + 20 * s, 13 * s, 8 * s, "#123a4a");
 }
 if (rider) drawRider(ctx, cx - 2 * s, deckY - 118 * s, s * 0.98, rider.pal, rider.weapon, pose, t, p, "standing", rider.gear);
 ctx.restore();
}

function drawMoto(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let bob = Math.sin(t * 9) * 1.6 * s, lunge = 0;
 if (pose === "attack") lunge = lerp(-8, 42, clamp01((p - 0.3) / 0.3)) * s;
 if (pose === "hurt") lunge = -22 * Math.sin(clamp01(p) * Math.PI) * s;
 const cx = x + lunge;
 const rearX = cx - 104 * s, frontX = cx + 112 * s, wheelY = ground - 40 * s + bob;
 ctx.save();
 // escapamento com chamas
 for (let i = 0; i < 2; i++) {
  const flick = 0.8 + Math.sin(t * 24 + i * 2.4) * 0.32;
  const fx = cx - 118 * s, fy = ground - 52 * s + i * 13 * s;
  const g = ctx.createLinearGradient(fx, fy, fx - 96 * s * flick, fy);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, "rgba(255,93,143,0.85)");
  g.addColorStop(1, "rgba(255,93,143,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(fx, fy - 8 * s); ctx.quadraticCurveTo(fx - 64 * s * flick, fy, fx, fy + 8 * s); ctx.closePath(); ctx.fill();
 }
 wheel(ctx, rearX, wheelY, 40 * s, t, "#ff5d8f", walking ? 11 : 2);
 // balança + motor
 seg(ctx, rearX, wheelY, cx - 16 * s, ground - 74 * s + bob, 13 * s, "#26263a");
 ball(ctx, cx - 6 * s, ground - 70 * s + bob, 34 * s, 27 * s, "#1e1e30");
 ctx.strokeStyle = "rgba(255,93,143,0.9)"; ctx.lineWidth = 3 * s;
 ctx.beginPath(); ctx.arc(cx - 6 * s, ground - 70 * s + bob, 24 * s, 0.3, Math.PI * 1.5); ctx.stroke();
 // carenagem esportiva
 poly(ctx, [
  [cx - 96 * s, ground - 96 * s + bob], [cx - 44 * s, ground - 128 * s + bob],
  [cx + 34 * s, ground - 134 * s + bob], [cx + 96 * s, ground - 112 * s + bob],
  [cx + 118 * s, ground - 78 * s + bob], [cx + 52 * s, ground - 62 * s + bob],
  [cx - 30 * s, ground - 58 * s + bob], [cx - 88 * s, ground - 72 * s + bob],
 ], "#2a0f22");
 poly(ctx, [
  [cx - 44 * s, ground - 128 * s + bob], [cx + 34 * s, ground - 134 * s + bob],
  [cx + 88 * s, ground - 114 * s + bob], [cx + 30 * s, ground - 96 * s + bob], [cx - 40 * s, ground - 100 * s + bob],
 ], "#571d3e");
 ctx.strokeStyle = "rgba(255,93,143,0.95)"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(cx - 84 * s, ground - 84 * s + bob); ctx.quadraticCurveTo(cx + 10 * s, ground - 66 * s + bob, cx + 104 * s, ground - 84 * s + bob); ctx.stroke();
 // garfo + guidão + farol
 seg(ctx, frontX, wheelY, cx + 66 * s, ground - 138 * s + bob, 11 * s, "#3a3a52");
 seg(ctx, cx + 66 * s, ground - 138 * s + bob, cx + 44 * s, ground - 150 * s + bob, 8 * s, "#14141f");
 glowDot(ctx, cx + 112 * s, ground - 98 * s + bob, 36 * s, "#ffe9a8", 0.95);
 ball(ctx, cx + 110 * s, ground - 98 * s + bob, 10 * s, 7 * s, "#ffffff");
 wheel(ctx, frontX, wheelY, 40 * s, t, "#ff5d8f", walking ? 11 : 2);
 if (rider) drawRider(ctx, cx - 26 * s, ground - 138 * s + bob, s * 0.94, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 ctx.restore();
}

type CarStyle = "esportivo" | "muscle" | "conversivel" | "hiper" | "voador";

function drawCar(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, style: CarStyle, color: string, rider: Rider) {
 const walking = pose === "walk";
 const flying = style === "voador";
 let bob = flying ? Math.sin(t * 2.8) * 8 * s - 34 * s : Math.sin(t * 10) * 1.4 * s;
 let lunge = 0;
 if (pose === "attack") lunge = lerp(-8, 44, clamp01((p - 0.3) / 0.3)) * s;
 if (pose === "hurt") lunge = -24 * Math.sin(clamp01(p) * Math.PI) * s;
 const cx = x + lunge;
 const baseY = ground - 34 * s + bob;
 ctx.save();
 // chamas do escapamento / propulsores
 for (let i = 0; i < 2; i++) {
  const flick = 0.8 + Math.sin(t * 22 + i * 2.2) * 0.34;
  const fx = cx - 158 * s, fy = baseY - 6 * s + i * 14 * s;
  const g = ctx.createLinearGradient(fx, fy, fx - (flying ? 130 : 92) * s * flick, fy);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, alpha(color, 0.88));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(fx, fy - 8 * s); ctx.quadraticCurveTo(fx - 70 * s * flick, fy, fx, fy + 8 * s); ctx.closePath(); ctx.fill();
 }
 if (flying) {
  // asas laterais com turbinas
  poly(ctx, [[cx - 40 * s, baseY - 52 * s], [cx - 150 * s, baseY - 104 * s], [cx - 128 * s, baseY - 44 * s], [cx - 30 * s, baseY - 30 * s]], shade(color, -56));
  poly(ctx, [[cx + 30 * s, baseY - 48 * s], [cx - 44 * s, baseY - 118 * s], [cx - 16 * s, baseY - 40 * s]], shade(color, -30));
  glowDot(ctx, cx - 138 * s, baseY - 78 * s, 34 * s, color, 0.9);
 }
 const muscle = style === "muscle";
 const roofY = baseY - (muscle ? 104 : 92) * s;
 // carroceria por estilo (silhuetas diferentes de verdade)
 const bodyPts: [number, number][] = muscle
  ? [[cx - 162 * s, baseY - 18 * s], [cx - 158 * s, baseY - 66 * s], [cx - 96 * s, baseY - 72 * s], [cx - 66 * s, roofY], [cx + 6 * s, roofY - 4 * s], [cx + 44 * s, baseY - 70 * s], [cx + 150 * s, baseY - 64 * s], [cx + 166 * s, baseY - 30 * s], [cx + 156 * s, baseY + 8 * s], [cx - 148 * s, baseY + 10 * s]]
  : style === "conversivel"
   ? [[cx - 160 * s, baseY - 14 * s], [cx - 150 * s, baseY - 58 * s], [cx - 70 * s, baseY - 64 * s], [cx + 52 * s, baseY - 62 * s], [cx + 142 * s, baseY - 52 * s], [cx + 168 * s, baseY - 24 * s], [cx + 156 * s, baseY + 8 * s], [cx - 148 * s, baseY + 10 * s]]
   : [[cx - 164 * s, baseY - 12 * s], [cx - 146 * s, baseY - 52 * s], [cx - 72 * s, baseY - 66 * s], [cx - 30 * s, roofY], [cx + 38 * s, roofY + 4 * s], [cx + 96 * s, baseY - 58 * s], [cx + 158 * s, baseY - 38 * s], [cx + 170 * s, baseY - 16 * s], [cx + 156 * s, baseY + 8 * s], [cx - 150 * s, baseY + 10 * s]];
 ctx.beginPath();
 bodyPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
 ctx.closePath();
 const bg = ctx.createLinearGradient(cx - 160 * s, roofY, cx + 120 * s, baseY + 12 * s);
 bg.addColorStop(0, shade(color, -72));
 bg.addColorStop(0.38, shade(color, -18));
 bg.addColorStop(0.68, "#14141f");
 bg.addColorStop(1, "#08080f");
 ctx.fillStyle = bg; ctx.fill();
 ctx.strokeStyle = "rgba(6,3,18,0.7)"; ctx.lineWidth = 2.6 * s; ctx.stroke();
 // faixa de luz ao longo da carroceria
 ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
 ctx.beginPath();
 ctx.moveTo(cx - 150 * s, baseY - 30 * s);
 ctx.quadraticCurveTo(cx, baseY - 46 * s, cx + 156 * s, baseY - 28 * s);
 ctx.stroke();
 ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2.2 * s;
 ctx.beginPath();
 ctx.moveTo(cx - 138 * s, baseY - 52 * s);
 ctx.quadraticCurveTo(cx - 20 * s, baseY - 66 * s, cx + 120 * s, baseY - 48 * s);
 ctx.stroke();
 if (muscle) {
  // entrada de ar no capô + escapamento lateral cromado
  poly(ctx, [[cx + 66 * s, baseY - 72 * s], [cx + 118 * s, baseY - 70 * s], [cx + 112 * s, baseY - 54 * s], [cx + 70 * s, baseY - 56 * s]], "#0c0c14");
  seg(ctx, cx - 120 * s, baseY + 14 * s, cx + 90 * s, baseY + 14 * s, 9 * s, "#9aa6c8");
 }
 if (style === "hiper" || style === "esportivo") {
  // aerofólio traseiro
  seg(ctx, cx - 140 * s, baseY - 52 * s, cx - 152 * s, baseY - 96 * s, 9 * s, "#14141f");
  poly(ctx, [[cx - 196 * s, baseY - 104 * s], [cx - 104 * s, baseY - 112 * s], [cx - 100 * s, baseY - 96 * s], [cx - 190 * s, baseY - 88 * s]], shade(color, -34));
  ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(cx - 192 * s, baseY - 102 * s); ctx.lineTo(cx - 108 * s, baseY - 110 * s); ctx.stroke();
 }
 // cabine de vidro (conversível: aberta, Nero visível dirigindo)
 if (style === "conversivel") {
  poly(ctx, [[cx + 30 * s, baseY - 62 * s], [cx + 66 * s, baseY - 96 * s], [cx + 78 * s, baseY - 60 * s]], "rgba(180,225,255,0.75)");
  if (rider) drawRider(ctx, cx - 34 * s, baseY - 66 * s, s * 0.9, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
 } else {
  ctx.beginPath();
  if (muscle) {
   ctx.moveTo(cx - 58 * s, baseY - 70 * s);
   ctx.lineTo(cx - 52 * s, roofY + 8 * s);
   ctx.lineTo(cx + 2 * s, roofY + 6 * s);
   ctx.lineTo(cx + 36 * s, baseY - 68 * s);
  } else {
   ctx.moveTo(cx - 62 * s, baseY - 64 * s);
   ctx.quadraticCurveTo(cx - 26 * s, roofY + 2 * s, cx + 30 * s, roofY + 8 * s);
   ctx.quadraticCurveTo(cx + 70 * s, baseY - 62 * s, cx + 84 * s, baseY - 56 * s);
  }
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - 60 * s, roofY, cx + 70 * s, baseY - 54 * s);
  cg.addColorStop(0, "rgba(215,242,255,0.95)");
  cg.addColorStop(0.45, alpha(color, 0.72));
  cg.addColorStop(1, "rgba(8,12,34,0.95)");
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = alpha(color, 0.9); ctx.lineWidth = 2.4 * s; ctx.stroke();
  // silhueta do Nero ao volante dentro da cabine
  if (rider) {
   ctx.save();
   ctx.globalAlpha = 0.92;
   drawRider(ctx, cx - 16 * s, baseY - 62 * s, s * 0.72, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
   ctx.restore();
  }
 }
 // farol + lanterna
 glowDot(ctx, cx + 162 * s, baseY - 30 * s, 38 * s, "#ffe9a8", 0.95);
 ball(ctx, cx + 160 * s, baseY - 30 * s, 11 * s, 6.4 * s, "#ffffff");
 glowDot(ctx, cx - 158 * s, baseY - 34 * s, 26 * s, "#ff2244", 0.9);
 ball(ctx, cx - 156 * s, baseY - 34 * s, 8 * s, 5.4 * s, "#ff4757");
 // rodas (voador: trem recolhido com luzes)
 if (flying) {
  for (const off of [-104, 104]) glowDot(ctx, cx + off * s, baseY + 18 * s, 30 * s, color, 0.9);
 } else {
  wheel(ctx, cx - 104 * s, ground - 34 * s + bob * 0.4, muscle ? 38 * s : 34 * s, t, color, walking ? 10 : 1.6);
  wheel(ctx, cx + 106 * s, ground - 34 * s + bob * 0.4, muscle ? 38 * s : 34 * s, t, color, walking ? 10 : 1.6);
 }
 ctx.restore();
}

function drawTank(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let bob = walking ? Math.sin(t * 7) * 2.4 * s : Math.sin(t * 2) * 1.2 * s, lunge = 0, recoil = 0;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-6, 30, k) * s; recoil = Math.sin(clamp01((p - 0.34) / 0.3) * Math.PI); }
 if (pose === "hurt") lunge = -20 * Math.sin(clamp01(p) * Math.PI) * s;
 const cx = x + lunge;
 ctx.save();
 // esteiras com rodas internas girando
 poly(ctx, [[cx - 150 * s, ground - 62 * s + bob], [cx + 138 * s, ground - 62 * s + bob], [cx + 158 * s, ground - 30 * s + bob], [cx + 140 * s, ground - 4 * s + bob], [cx - 140 * s, ground - 4 * s + bob], [cx - 162 * s, ground - 32 * s + bob]], "#17171f");
 for (let i = 0; i < 6; i++) wheel(ctx, cx + (-116 + i * 46) * s, ground - 32 * s + bob, 21 * s, t, "#84cc16", walking ? 6 : 0.8);
 ctx.strokeStyle = "rgba(132,204,22,0.55)"; ctx.lineWidth = 3 * s;
 ctx.beginPath(); ctx.moveTo(cx - 146 * s, ground - 58 * s + bob); ctx.lineTo(cx + 140 * s, ground - 58 * s + bob); ctx.stroke();
 // casco blindado em placas
 poly(ctx, [[cx - 138 * s, ground - 66 * s + bob], [cx - 104 * s, ground - 104 * s + bob], [cx + 96 * s, ground - 104 * s + bob], [cx + 150 * s, ground - 70 * s + bob], [cx + 128 * s, ground - 60 * s + bob], [cx - 120 * s, ground - 60 * s + bob]], "#2c331f");
 poly(ctx, [[cx - 104 * s, ground - 104 * s + bob], [cx + 96 * s, ground - 104 * s + bob], [cx + 120 * s, ground - 84 * s + bob], [cx - 84 * s, ground - 84 * s + bob]], "#46543a");
 for (let i = 0; i < 5; i++) ball(ctx, cx + (-92 + i * 46) * s, ground - 94 * s + bob, 5 * s, 5 * s, "#84cc16");
 // torre + canhão com recuo e clarão
 const turretX = cx - 8 * s - recoil * 16 * s, turretY = ground - 132 * s + bob;
 poly(ctx, [[turretX - 72 * s, turretY + 30 * s], [turretX - 48 * s, turretY - 16 * s], [turretX + 52 * s, turretY - 16 * s], [turretX + 76 * s, turretY + 30 * s]], "#39462c");
 ball(ctx, turretX, turretY + 2 * s, 30 * s, 20 * s, "#55654a");
 seg(ctx, turretX + 44 * s, turretY - 4 * s, turretX + 196 * s, turretY - 18 * s, 17 * s, "#22281c");
 seg(ctx, turretX + 150 * s, turretY - 13 * s, turretX + 204 * s, turretY - 19 * s, 23 * s, "#2c331f");
 if (recoil > 0.05) {
  glowDot(ctx, turretX + 222 * s, turretY - 20 * s, 64 * s * recoil, "#ffb020", 0.95);
  ball(ctx, turretX + 216 * s, turretY - 20 * s, 18 * s * recoil, 13 * s * recoil, "#ffffff");
 }
 // antena + bandeira
 seg(ctx, turretX - 58 * s, turretY - 10 * s, turretX - 78 * s, turretY - 92 * s, 4 * s, "#14141f");
 poly(ctx, [[turretX - 78 * s, turretY - 92 * s], [turretX - 38 * s, turretY - 80 * s + Math.sin(t * 5) * 4 * s], [turretX - 76 * s, turretY - 64 * s]], "#4c1d95");
 if (rider) drawRider(ctx, turretX - 30 * s, turretY - 18 * s, s * 0.78, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
 ctx.restore();
}

function drawShip(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 let bob = Math.sin(t * 2.2) * 9 * s - 44 * s, lunge = 0;
 if (walking) bob = Math.sin(t * 3.2) * 11 * s - 48 * s;
 if (pose === "attack") lunge = lerp(-8, 46, clamp01((p - 0.3) / 0.3)) * s;
 if (pose === "hurt") lunge = -24 * Math.sin(clamp01(p) * Math.PI) * s;
 const cx = x + lunge, bodyY = ground - 96 * s + bob;
 ctx.save();
 glowDot(ctx, cx, bodyY, 190 * s, "#a855f7", 0.4);
 for (let i = 0; i < 3; i++) {
  const flick = 0.8 + Math.sin(t * 20 + i * 2.1) * 0.34;
  const fx = cx - 150 * s, fy = bodyY - 8 * s + (i - 1) * 22 * s;
  const g = ctx.createLinearGradient(fx, fy, fx - 150 * s * flick, fy);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, "rgba(192,132,252,0.88)");
  g.addColorStop(1, "rgba(192,132,252,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(fx, fy - 11 * s); ctx.quadraticCurveTo(fx - 100 * s * flick, fy, fx, fy + 11 * s); ctx.closePath(); ctx.fill();
 }
 // asas varridas
 poly(ctx, [[cx - 30 * s, bodyY - 30 * s], [cx - 168 * s, bodyY - 108 * s], [cx - 132 * s, bodyY - 26 * s], [cx - 24 * s, bodyY - 6 * s]], "#2a1656");
 poly(ctx, [[cx - 10 * s, bodyY + 26 * s], [cx - 120 * s, bodyY + 84 * s], [cx - 84 * s, bodyY + 22 * s]], "#1c1038");
 glowDot(ctx, cx - 152 * s, bodyY - 92 * s, 28 * s, "#c084fc", 0.95);
 // fuselagem
 poly(ctx, [
  [cx - 158 * s, bodyY + 22 * s], [cx - 118 * s, bodyY - 34 * s], [cx - 20 * s, bodyY - 52 * s],
  [cx + 96 * s, bodyY - 38 * s], [cx + 178 * s, bodyY + 2 * s], [cx + 120 * s, bodyY + 34 * s], [cx - 80 * s, bodyY + 42 * s],
 ], "#241a44");
 poly(ctx, [[cx - 118 * s, bodyY - 34 * s], [cx - 20 * s, bodyY - 52 * s], [cx + 96 * s, bodyY - 38 * s], [cx + 130 * s, bodyY - 8 * s], [cx - 60 * s, bodyY - 6 * s]], "#3d2a6e");
 ctx.strokeStyle = "rgba(192,132,252,0.95)"; ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(cx - 142 * s, bodyY + 16 * s); ctx.quadraticCurveTo(cx, bodyY + 36 * s, cx + 150 * s, bodyY + 8 * s); ctx.stroke();
 // cúpula com o Nero pilotando
 ctx.beginPath();
 ctx.moveTo(cx - 34 * s, bodyY - 48 * s);
 ctx.quadraticCurveTo(cx + 16 * s, bodyY - 104 * s, cx + 66 * s, bodyY - 46 * s);
 ctx.closePath();
 const cg = ctx.createLinearGradient(cx - 30 * s, bodyY - 100 * s, cx + 60 * s, bodyY - 44 * s);
 cg.addColorStop(0, "rgba(215,242,255,0.95)");
 cg.addColorStop(0.5, "rgba(168,85,247,0.72)");
 cg.addColorStop(1, "rgba(10,8,34,0.95)");
 ctx.fillStyle = cg; ctx.fill();
 ctx.strokeStyle = "rgba(192,132,252,0.95)"; ctx.lineWidth = 2.6 * s; ctx.stroke();
 if (rider) drawRider(ctx, cx + 8 * s, bodyY - 48 * s, s * 0.66, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
 glowDot(ctx, cx + 170 * s, bodyY + 2 * s, 36 * s, "#e9d5ff", 0.95);
 orbitParticles(ctx, cx - 40 * s, bodyY - 20 * s, 120 * s, t * 0.8, "#c084fc", 8);
 ctx.restore();
}

function drawMecha(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.2;
 let bob = Math.sin(t * 2) * 2.4 * s, lunge = 0, armSwing = Math.sin(t * 2) * 0.1, flash = 0;
 if (walking) { bob = -Math.abs(Math.cos(ph)) * 6 * s; armSwing = Math.sin(ph) * 0.48; }
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 40, k) * s; armSwing = lerp(-1.8, 1.0, (swingCurve(p) + 1) / 2); }
 if (pose === "cast") armSwing = -2.0;
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -24 * k * s; flash = k; }
 const hipX = x + lunge * 0.5, hipY = ground - 178 * s + bob;
 const shX = hipX + 14 * s, shY = hipY - 118 * s;
 ctx.save();
 // pernas robóticas com pistões
 const legR = (phase: number, stance: number, back: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 58 * s : stance;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 30 * s : 0;
  const footX = hipX + sw, footY = ground - lift;
  const kneeX = (hipX + footX) / 2 + 22 * s, kneeY = (hipY + footY) / 2;
  const col = back ? "#232338" : "#34344e";
  limb(ctx, hipX, hipY, kneeX, kneeY, 46 * s, 30 * s, col, 0.36);
  ball(ctx, kneeX, kneeY, 19 * s, 19 * s, shade(col, 26));
  glowDot(ctx, kneeX, kneeY, 20 * s, "#38e1ff", 0.7);
  limb(ctx, kneeX, kneeY, footX, footY - 12 * s, 34 * s, 22 * s, shade(col, 12), 0.32);
  seg(ctx, kneeX - 14 * s, kneeY + 8 * s, footX - 16 * s, footY - 20 * s, 7 * s, "#9aa6c8");
  poly(ctx, [[footX - 22 * s, footY - 16 * s], [footX + 24 * s, footY - 14 * s], [footX + 50 * s, footY + 2 * s], [footX + 46 * s, footY + 9 * s], [footX - 24 * s, footY + 9 * s]], shade(col, -14));
  ctx.strokeStyle = "rgba(56,225,255,0.9)"; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(footX - 18 * s, footY - 13 * s); ctx.lineTo(footX + 26 * s, footY - 11 * s); ctx.stroke();
 };
 legR(Math.PI, -34 * s, true);
 // braço de trás: canhão de plasma
 const bShX = shX - 40 * s, bShY = shY + 14 * s;
 const bEx = bShX + Math.sin(-armSwing - 0.25) * 80 * s, bEy = bShY + Math.cos(-armSwing - 0.25) * 80 * s;
 const bHx = bEx + Math.sin(-armSwing + 0.5) * 74 * s, bHy = bEy + Math.cos(-armSwing + 0.5) * 74 * s;
 limb(ctx, bShX, bShY, bEx, bEy, 42 * s, 30 * s, "#2a2a42", 0.38);
 ball(ctx, bShX, bShY - 8 * s, 30 * s, 25 * s, "#43435e");
 limb(ctx, bEx, bEy, bHx, bHy, 34 * s, 26 * s, "#34344e", 0.4);
 seg(ctx, bHx, bHy, bHx + 74 * s, bHy - 16 * s, 22 * s, "#1c1c2c");
 glowDot(ctx, bHx + 82 * s, bHy - 18 * s, 30 * s, "#38e1ff", pose === "attack" ? 0.98 : 0.65);
 // torso blindado com núcleo
 poly(ctx, [
  [shX - 58 * s, shY - 14 * s], [shX + 60 * s, shY - 8 * s], [shX + 50 * s, hipY - 24 * s],
  [hipX + 38 * s, hipY + 14 * s], [hipX - 40 * s, hipY + 14 * s], [shX - 50 * s, hipY - 30 * s],
 ], "#2e2e48");
 poly(ctx, [[shX - 58 * s, shY - 14 * s], [shX + 60 * s, shY - 8 * s], [shX + 46 * s, shY + 40 * s], [shX - 44 * s, shY + 36 * s]], "#43435e");
 glowDot(ctx, shX + 8 * s, shY + 52 * s, 44 * s, "#38e1ff", 0.9);
 ball(ctx, shX + 8 * s, shY + 52 * s, 16 * s, 16 * s, "#38e1ff");
 ball(ctx, shX + 8 * s, shY + 52 * s, 8 * s, 8 * s, "#ffffff");
 ctx.strokeStyle = "rgba(56,225,255,0.85)"; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(shX - 44 * s, shY + 28 * s); ctx.lineTo(shX + 48 * s, shY + 34 * s); ctx.stroke();
 // mochila propulsora com chamas
 poly(ctx, [[shX - 66 * s, shY - 30 * s], [shX - 40 * s, shY - 38 * s], [shX - 38 * s, shY + 44 * s], [shX - 64 * s, shY + 40 * s]], "#1e1e30");
 for (let i = 0; i < 2; i++) {
  const flick = 0.8 + Math.sin(t * 20 + i * 2.3) * 0.32;
  const fx = shX - 54 * s, fy = shY + 48 * s + i * 4 * s;
  const g = ctx.createLinearGradient(fx, fy, fx - 14 * s, fy + 74 * s * flick);
  g.addColorStop(0, "rgba(255,255,255,0.92)");
  g.addColorStop(0.4, "rgba(56,225,255,0.85)");
  g.addColorStop(1, "rgba(56,225,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(fx - 11 * s, fy); ctx.quadraticCurveTo(fx - 8 * s, fy + 58 * s * flick, fx + 2 * s, fy + 80 * s * flick); ctx.quadraticCurveTo(fx + 12 * s, fy + 50 * s * flick, fx + 11 * s, fy); ctx.closePath(); ctx.fill();
 }
 legR(0, 36 * s, false);
 // cabeça robótica com visor + antenas
 const headX = shX + 24 * s, headY = shY - 52 * s;
 poly(ctx, [[headX - 30 * s, headY - 26 * s], [headX + 34 * s, headY - 22 * s], [headX + 40 * s, headY + 16 * s], [headX + 12 * s, headY + 34 * s], [headX - 24 * s, headY + 26 * s]], "#3a3a56");
 poly(ctx, [[headX - 6 * s, headY - 30 * s], [headX + 6 * s, headY - 74 * s], [headX + 20 * s, headY - 28 * s]], "#e11d48");
 seg(ctx, headX - 24 * s, headY - 20 * s, headX - 52 * s, headY - 70 * s, 5 * s, "#9aa6c8");
 glowDot(ctx, headX - 54 * s, headY - 74 * s, 16 * s, "#ff2244", 0.9);
 ctx.fillStyle = "#0a1420";
 ctx.beginPath(); ctx.ellipse(headX + 14 * s, headY - 2 * s, 22 * s, 11 * s, -0.08, 0, Math.PI * 2); ctx.fill();
 glowDot(ctx, headX + 18 * s, headY - 2 * s, 24 * s, "#38e1ff", 0.95);
 ctx.fillStyle = "#bffcff";
 ctx.beginPath(); ctx.ellipse(headX + 18 * s, headY - 2 * s, 15 * s, 5.4 * s, -0.08, 0, Math.PI * 2); ctx.fill();
 // braço da frente: lâmina de energia
 const fShX = shX + 46 * s, fShY = shY + 18 * s;
 const fEx = fShX + Math.sin(armSwing + 0.4) * 84 * s, fEy = fShY + Math.cos(armSwing + 0.4) * 84 * s;
 const fHx = fEx + Math.sin(armSwing - 0.2) * 78 * s, fHy = fEy + Math.cos(armSwing - 0.2) * 78 * s;
 limb(ctx, fShX, fShY, fEx, fEy, 46 * s, 32 * s, "#3a3a56", 0.38);
 ball(ctx, fShX, fShY - 10 * s, 33 * s, 27 * s, "#55556e");
 ctx.strokeStyle = "rgba(56,225,255,0.92)"; ctx.lineWidth = 3.4 * s;
 ctx.beginPath(); ctx.arc(fShX, fShY - 6 * s, 29 * s, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
 limb(ctx, fEx, fEy, fHx, fHy, 38 * s, 28 * s, "#43435e", 0.42);
 ball(ctx, fHx, fHy, 20 * s, 19 * s, "#55556e");
 blade(ctx, fHx + 10 * s, fHy - 6 * s, armSwing - 1.15, 128 * s, "#38e1ff", 10 * s);
 // Nero no cockpit do ombro
 if (rider) drawRider(ctx, shX - 34 * s, shY - 34 * s, s * 0.8, rider.pal, rider.weapon, pose, t, p, "shoulder", rider.gear);
 if (flash > 0.02) { ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c"; ctx.beginPath(); ctx.ellipse(x, ground - 200 * s, 150 * s, 200 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
 ctx.restore();
}

/* ---------- despacho de montarias: cada uma com silhueta própria ---------- */

/* ---------- montarias novas: sapo, raposa 9 caudas, nuvem, espada, dino... ---------- */

function mountMotion(pose: Pose, t: number, p: number, s: number, hop = false) {
 let bob = Math.sin(t * 2.3) * 3 * s, lunge = 0, flash = 0, fall = 0;
 if (pose === "walk") bob = hop ? -Math.abs(Math.sin(t * Math.PI * 1.9)) * 34 * s : -Math.abs(Math.cos(t * Math.PI * 3.1)) * 6 * s;
 if (pose === "attack") { const k = clamp01((p - 0.3) / 0.3); lunge = lerp(-8, 40, k) * s; bob = -Math.sin(clamp01(p) * Math.PI) * (hop ? 44 : 12) * s; }
 if (pose === "hurt") { const k = Math.sin(clamp01(p) * Math.PI); lunge = -22 * k * s; flash = k; }
 if (pose === "die") { fall = smooth(p); bob = fall * 40 * s; }
 if (pose === "victory") bob = -Math.abs(Math.sin(t * 4.3)) * (hop ? 26 : 9) * s;
 return { bob, lunge, flash, fall };
}
function mountFlash(ctx: Ctx, x: number, y: number, s: number, flash: number) {
 if (flash <= 0.02) return;
 ctx.globalAlpha = flash * 0.36; ctx.fillStyle = "#ff2a3c";
 ctx.beginPath(); ctx.ellipse(x, y, 120 * s, 84 * s, 0, 0, Math.PI * 2); ctx.fill();
 ctx.globalAlpha = 1;
}

/** Sapo gigante estilo invocação ninja: você monta na cabeça/costas, ele pula. */
function drawFrog(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider, golden = false) {
 const m = mountMotion(pose, t, p, s, true);
 const body = golden ? "#8a6a10" : "#2e6b34";
 const belly = golden ? "#ffe9a8" : "#d8e8b8";
 const accent = golden ? "#ffc93c" : "#a3e635";
 const cx = x + m.lunge;
 const bodyY = ground - 104 * s + m.bob;
 const squash = pose === "walk" ? 1 + Math.sin(t * Math.PI * 3.8) * 0.07 : 1 + Math.sin(t * 2.2) * 0.02;
 ctx.save();
 if (m.fall > 0) ctx.globalAlpha = 1 - m.fall * 0.3;
 glowDot(ctx, cx, bodyY, 150 * s, accent, 0.22);
 // pernas traseiras dobradas (pulo)
 for (const back of [true, false]) {
  const hipX = cx - (back ? 66 : 40) * s, hipY = bodyY + 34 * s;
  const kneeX = cx - (back ? 118 : 92) * s, kneeY = bodyY - 6 * s;
  const footX = cx - (back ? 58 : 26) * s, footY = ground - (pose === "walk" ? Math.abs(Math.sin(t * Math.PI * 1.9)) * 26 * s : 0);
  limb(ctx, hipX, hipY, kneeX, kneeY, 40 * s, 26 * s, shade(body, back ? -36 : -8), 0.4);
  limb(ctx, kneeX, kneeY, footX, footY - 8 * s, 24 * s, 15 * s, shade(body, back ? -24 : 6), 0.34);
  for (let i = 0; i < 3; i++) seg(ctx, footX, footY - 6 * s, footX + (26 + i * 12) * s, footY - 2 * s, 8 * s, shade(body, 14));
 }
 // corpo redondo gigante
 ball(ctx, cx, bodyY, 118 * s, 84 * s * squash, body, -0.06);
 ball(ctx, cx + 34 * s, bodyY + 34 * s, 76 * s, 48 * s, belly, -0.1);
 // manchas
 for (const [dx, dy, r] of [[-64, -34, 17], [-24, -58, 13], [18, -66, 11], [-88, 4, 12]] as [number, number, number][]) {
  ball(ctx, cx + dx * s, bodyY + dy * s, r * s, r * 0.72 * s, shade(body, -44));
 }
 // colete ninja + cinto
 poly(ctx, [[cx - 30 * s, bodyY - 78 * s], [cx + 52 * s, bodyY - 66 * s], [cx + 40 * s, bodyY - 6 * s], [cx - 42 * s, bodyY - 16 * s]], golden ? "#5c4306" : "#7a2436");
 ctx.strokeStyle = alpha(accent, 0.9); ctx.lineWidth = 3.4 * s;
 ctx.beginPath(); ctx.moveTo(cx - 42 * s, bodyY - 16 * s); ctx.lineTo(cx + 40 * s, bodyY - 6 * s); ctx.stroke();
 // cabeça larga, boca gigante, olhos no topo
 const headX = cx + 88 * s, headY = bodyY - 44 * s;
 ball(ctx, headX, headY, 66 * s, 48 * s, shade(body, 14), -0.08);
 const jaw = pose === "attack" ? Math.sin(clamp01(p) * Math.PI) * 0.5 : 0.06 + Math.sin(t * 2.2) * 0.03;
 ctx.beginPath();
 ctx.moveTo(headX - 44 * s, headY + 18 * s);
 ctx.quadraticCurveTo(headX + 30 * s, headY + (30 + jaw * 44) * s, headX + 62 * s, headY + 6 * s);
 ctx.quadraticCurveTo(headX + 20 * s, headY + 26 * s, headX - 44 * s, headY + 18 * s);
 ctx.closePath();
 ctx.fillStyle = "#4c1220"; ctx.fill();
 if (pose === "attack") {
  const k = Math.sin(clamp01(p) * Math.PI);
  ctx.strokeStyle = "#ff8fab"; ctx.lineWidth = 11 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(headX + 40 * s, headY + 22 * s);
  ctx.quadraticCurveTo(headX + (90 + k * 70) * s, headY + 6 * s, headX + (120 + k * 90) * s, headY - 14 * s); ctx.stroke();
  ball(ctx, headX + (122 + k * 90) * s, headY - 14 * s, 11 * s, 11 * s, "#ff8fab");
 }
 for (const [dx, back] of [[-16, true], [30, false]] as [number, boolean][]) {
  ball(ctx, headX + dx * s, headY - 48 * s, 19 * s, 19 * s, shade(body, back ? -16 : 22));
  ball(ctx, headX + dx * s, headY - 48 * s, 13.4 * s, 13.4 * s, "#f7f2ea");
  ball(ctx, headX + (dx + 4) * s, headY - 48 * s, 6.4 * s, 8.6 * s, "#14101e");
  ball(ctx, headX + (dx + 7) * s, headY - 53 * s, 2.6 * s, 2.6 * s, "#ffffff");
 }
 // bandana / coroa
 if (golden) {
  for (let i = 0; i < 5; i++) {
   const fx = headX + (i / 4 - 0.5) * 74 * s;
   poly(ctx, [[fx - 9 * s, headY - 66 * s], [fx, headY - (96 - Math.abs(i - 2) * 8) * s], [fx + 9 * s, headY - 66 * s]], "#e8c96a");
  }
  poly(ctx, [[headX - 44 * s, headY - 72 * s], [headX + 44 * s, headY - 72 * s], [headX + 38 * s, headY - 54 * s], [headX - 38 * s, headY - 54 * s]], "#c9a227");
 } else {
  poly(ctx, [[headX - 52 * s, headY - 62 * s], [headX + 52 * s, headY - 66 * s], [headX + 50 * s, headY - 40 * s], [headX - 50 * s, headY - 38 * s]], "#1e3a5f");
  poly(ctx, [[headX - 24 * s, headY - 63 * s], [headX + 28 * s, headY - 64 * s], [headX + 27 * s, headY - 42 * s], [headX - 23 * s, headY - 42 * s]], "#c8cede");
  ctx.strokeStyle = "#1e3a5f"; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(headX + 2 * s, headY - 53 * s, 8 * s, 0.4, Math.PI * 1.9); ctx.stroke();
 }
 // braços da frente apoiados
 for (const back of [true, false]) {
  const shX = cx + (back ? 44 : 74) * s, shY = bodyY + 26 * s;
  const handX = cx + (back ? 78 : 112) * s, handY = ground - 6 * s + m.bob * 0.4;
  limb(ctx, shX, shY, handX, handY, 26 * s, 16 * s, shade(body, back ? -30 : 4), 0.36);
  for (let i = 0; i < 3; i++) seg(ctx, handX, handY, handX + (20 + i * 11) * s, handY + 3 * s, 7.4 * s, shade(body, 16));
 }
 if (rider) drawRider(ctx, cx - 6 * s, bodyY - 96 * s, s * 0.92, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 mountFlash(ctx, cx, bodyY, s, m.flash);
 ctx.restore();
}

/** Raposa gigante de nove caudas de chakra. */
function drawFox9(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider) {
 const m = mountMotion(pose, t, p, s);
 const cx = x + m.lunge;
 const bodyY = ground - 128 * s + m.bob;
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.6;
 ctx.save();
 if (m.fall > 0) ctx.globalAlpha = 1 - m.fall * 0.3;
 glowDot(ctx, cx, bodyY, 190 * s, "#ff7a1a", 0.34 + Math.sin(t * 3.4) * 0.08);
 // nove caudas de chakra ondulando
 for (let i = 0; i < 9; i++) {
  const k = i / 8;
  const baseAng = -2.5 + k * 1.9;
  const wave = Math.sin(t * 2.6 - i * 0.7) * 0.22;
  const len = (150 + Math.sin(k * Math.PI) * 70) * s;
  const ox = cx - 74 * s, oy = bodyY - 6 * s;
  const mx = ox + Math.cos(baseAng + wave) * len * 0.55, my = oy + Math.sin(baseAng + wave) * len * 0.55;
  const tx2 = ox + Math.cos(baseAng + wave * 1.8) * len, ty2 = oy + Math.sin(baseAng + wave * 1.8) * len;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.quadraticCurveTo(mx - 16 * s, my, tx2, ty2);
  ctx.quadraticCurveTo(mx + 18 * s, my + 14 * s, ox + 8 * s, oy + 18 * s);
  ctx.closePath();
  const tg = ctx.createLinearGradient(ox, oy, tx2, ty2);
  tg.addColorStop(0, "rgba(255,90,0,0.92)"); tg.addColorStop(0.6, "rgba(255,150,30,0.85)"); tg.addColorStop(1, "rgba(255,220,120,0.9)");
  ctx.fillStyle = tg; ctx.fill();
 }
 // patas
 const paw = (shX: number, phase: number, back: boolean) => {
  const sw = walking ? Math.sin(ph + phase) * 42 * s : (phase > 3 ? -18 : 20) * s;
  const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 26 * s : 0;
  const footX = shX + sw, footY = ground - lift;
  const kneeX = (shX + footX) / 2 - 10 * s, kneeY = (bodyY + 34 * s + footY) / 2;
  limb(ctx, shX, bodyY + 28 * s, kneeX, kneeY, 30 * s, 18 * s, shade("#c2571b", back ? -40 : 0), 0.36);
  limb(ctx, kneeX, kneeY, footX, footY - 6 * s, 18 * s, 12 * s, shade("#c2571b", back ? -28 : 12), 0.3);
  ball(ctx, footX + 8 * s, footY - 5 * s, 15 * s, 8.4 * s, "#3a1c0c");
  for (let i = 0; i < 3; i++) poly(ctx, [[footX + (14 + i * 7) * s, footY - 8 * s], [footX + (28 + i * 7) * s, footY], [footX + (14 + i * 7) * s, footY + 1 * s]], "#efe6cf");
 };
 paw(cx - 62 * s, Math.PI, true); paw(cx + 58 * s, 0.4, true);
 // corpo
 ball(ctx, cx, bodyY, 104 * s, 58 * s, "#c2571b", -0.04);
 ball(ctx, cx + 26 * s, bodyY + 26 * s, 66 * s, 34 * s, "#e8c9a3", -0.06);
 paw(cx - 48 * s, 0, false); paw(cx + 72 * s, Math.PI + 0.4, false);
 // cabeça com orelhas longas e focinho
 const headX = cx + 118 * s, headY = bodyY - 52 * s;
 for (const [dx, back] of [[-20, true], [6, false]] as [number, boolean][]) {
  poly(ctx, [[headX + dx * s - 12 * s, headY - 22 * s], [headX + dx * s - 4 * s, headY - 92 * s], [headX + dx * s + 18 * s, headY - 30 * s]], shade("#c2571b", back ? -30 : 6));
  poly(ctx, [[headX + dx * s - 5 * s, headY - 34 * s], [headX + dx * s - 3 * s, headY - 76 * s], [headX + dx * s + 9 * s, headY - 38 * s]], "#2a1408");
 }
 ball(ctx, headX, headY, 42 * s, 34 * s, shade("#c2571b", 18), -0.14);
 poly(ctx, [[headX + 18 * s, headY - 16 * s], [headX + 84 * s, headY + 8 * s], [headX + 78 * s, headY + 24 * s], [headX + 22 * s, headY + 22 * s]], shade("#c2571b", 28));
 ball(ctx, headX + 80 * s, headY + 14 * s, 8 * s, 6.4 * s, "#160a06");
 for (let i = 0; i < 3; i++) poly(ctx, [[headX + (44 + i * 12) * s, headY + 22 * s], [headX + (50 + i * 12) * s, headY + 22 * s], [headX + (47 + i * 12) * s, headY + 36 * s]], "#f2ecd8");
 glowDot(ctx, headX + 22 * s, headY - 8 * s, 16 * s, "#ff2244", 0.95);
 ball(ctx, headX + 22 * s, headY - 8 * s, 5.4 * s, 7.4 * s, "#7a0a18");
 ctx.strokeStyle = "rgba(20,8,4,0.9)"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
 ctx.beginPath(); ctx.moveTo(headX + 6 * s, headY - 24 * s); ctx.lineTo(headX + 38 * s, headY - 16 * s); ctx.stroke();
 if (rider) drawRider(ctx, cx - 8 * s, bodyY - 72 * s, s * 0.92, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 mountFlash(ctx, cx, bodyY, s, m.flash);
 ctx.restore();
}

/** Nuvem voadora dourada / tapete voador / espada gigante voadora (rider em pé). */
function drawFlyer(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider, kind: "nuvem" | "tapete" | "espada") {
 const m = mountMotion(pose, t, p, s);
 const cx = x + m.lunge;
 const baseY = ground - 92 * s + m.bob + Math.sin(t * 2.1) * 6 * s;
 ctx.save();
 if (m.fall > 0) ctx.globalAlpha = 1 - m.fall * 0.3;
 if (kind === "nuvem") {
  glowDot(ctx, cx, baseY, 150 * s, "#ffc93c", 0.4);
  for (const [dx, dy, r, col] of [[-86, 8, 44, "#e8a41a"], [-38, -14, 56, "#ffc93c"], [22, -20, 62, "#ffd76a"], [78, -4, 48, "#ffc93c"], [118, 12, 34, "#e8a41a"], [-8, 16, 52, "#ffb020"]] as [number, number, number, string][]) {
   ball(ctx, cx + dx * s + Math.sin(t * 2.4 + dx) * 4 * s, baseY + dy * s, r * s, r * 0.62 * s, col);
  }
  ctx.strokeStyle = "rgba(255,243,196,0.9)"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
   const wy = baseY + (26 + i * 14) * s;
   ctx.beginPath(); ctx.moveTo(cx - (120 + i * 22) * s, wy); ctx.lineTo(cx - (52 + i * 10) * s, wy); ctx.stroke();
  }
 } else if (kind === "tapete") {
  const wave = Math.sin(t * 3.2) * 8 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 132 * s, baseY + wave);
  ctx.quadraticCurveTo(cx - 40 * s, baseY - 22 * s - wave, cx + 40 * s, baseY - 8 * s);
  ctx.quadraticCurveTo(cx + 104 * s, baseY + 2 * s, cx + 140 * s, baseY - 26 * s - wave);
  ctx.lineTo(cx + 128 * s, baseY + 16 * s - wave);
  ctx.quadraticCurveTo(cx + 30 * s, baseY + 30 * s, cx - 60 * s, baseY + 26 * s);
  ctx.quadraticCurveTo(cx - 112 * s, baseY + 24 * s, cx - 132 * s, baseY + wave);
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - 130 * s, baseY, cx + 140 * s, baseY);
  cg.addColorStop(0, "#5c1a4c"); cg.addColorStop(0.5, "#8a2456"); cg.addColorStop(1, "#5c1a4c");
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = "#e8c96a"; ctx.lineWidth = 3.4 * s; ctx.stroke();
  ctx.strokeStyle = alpha("#38e1ff", 0.85); ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 104 * s, baseY + 4 * s + wave * 0.6);
  ctx.quadraticCurveTo(cx, baseY - 14 * s, cx + 112 * s, baseY - 12 * s - wave * 0.6);
  ctx.stroke();
  for (const dir of [-1, 1]) {
   for (let i = 0; i < 4; i++) {
    seg(ctx, cx + dir * (128 - i * 4) * s, baseY + (2 + i * 5) * s - wave * dir * 0.4, cx + dir * (152 - i * 3) * s, baseY + (16 + i * 6) * s, 3.4 * s, "#e8c96a");
   }
  }
  glowDot(ctx, cx, baseY, 130 * s, "#ff5d8f", 0.3);
 } else {
  glowDot(ctx, cx, baseY, 160 * s, "#38e1ff", 0.38);
  poly(ctx, [
   [cx - 96 * s, baseY - 13 * s], [cx + 118 * s, baseY - 9 * s], [cx + 162 * s, baseY],
   [cx + 118 * s, baseY + 9 * s], [cx - 96 * s, baseY + 13 * s],
  ], "#cfd8f2");
  ctx.strokeStyle = alpha("#38e1ff", 0.95); ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - 92 * s, baseY); ctx.lineTo(cx + 156 * s, baseY); ctx.stroke();
  seg(ctx, cx - 104 * s, baseY - 34 * s, cx - 104 * s, baseY + 34 * s, 9 * s, "#c9a227");
  seg(ctx, cx - 152 * s, baseY, cx - 104 * s, baseY, 11 * s, "#241a30");
  ball(ctx, cx - 158 * s, baseY, 10 * s, 10 * s, "#38e1ff");
  ctx.strokeStyle = "rgba(191,239,255,0.85)"; ctx.lineWidth = 3 * s;
  for (let i = 0; i < 3; i++) {
   const wy = baseY + (24 + i * 13) * s;
   ctx.beginPath(); ctx.moveTo(cx - (150 + i * 20) * s, wy); ctx.lineTo(cx - (76 + i * 8) * s, wy); ctx.stroke();
  }
 }
 if (rider) drawRider(ctx, cx - 4 * s, baseY - 122 * s, s * 0.94, rider.pal, rider.weapon, pose, t, p, "standing", rider.gear);
 mountFlash(ctx, cx, baseY - 40 * s, s, m.flash);
 ctx.restore();
}

/** T-rex / águia gigante / morcego gigante / tartaruga ilha. */
function drawWildMount(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider, kind: "trex" | "aguia" | "morcego" | "tartaruga") {
 const m = mountMotion(pose, t, p, s);
 const cx = x + m.lunge;
 const walking = pose === "walk";
 const ph = t * Math.PI * 2 * 1.5;
 ctx.save();
 if (m.fall > 0) ctx.globalAlpha = 1 - m.fall * 0.3;
 if (kind === "trex") {
  const bodyY = ground - 150 * s + m.bob;
  // cauda grossa
  for (let i = 0; i < 4; i++) {
   const k0 = i / 4, k1 = (i + 1) / 4;
   seg(ctx, cx - 60 * s - k0 * 130 * s, bodyY + 6 * s + Math.sin(t * 2.6 - k0 * 2) * 12 * s * k0 + k0 * 52 * s,
    cx - 60 * s - k1 * 130 * s, bodyY + 6 * s + Math.sin(t * 2.6 - k1 * 2) * 12 * s * k1 + k1 * 52 * s,
    (44 - i * 9) * s, shade("#3d5a2a", -i * 10));
  }
  const leg = (hipX: number, phase: number, back: boolean) => {
   const sw = walking ? Math.sin(ph + phase) * 40 * s : (phase > 3 ? -16 : 18) * s;
   const lift = walking ? Math.max(0, Math.cos(ph + phase)) * 24 * s : 0;
   const footX = hipX + sw, footY = ground - lift;
   const kneeX = (hipX + footX) / 2 + 22 * s, kneeY = (bodyY + 40 * s + footY) / 2;
   limb(ctx, hipX, bodyY + 34 * s, kneeX, kneeY, 42 * s, 24 * s, shade("#3d5a2a", back ? -38 : 0), 0.38);
   limb(ctx, kneeX, kneeY, footX, footY - 8 * s, 24 * s, 15 * s, shade("#3d5a2a", back ? -26 : 12), 0.32);
   for (let i = 0; i < 3; i++) poly(ctx, [[footX + (10 + i * 11) * s, footY - 9 * s], [footX + (30 + i * 11) * s, footY], [footX + (10 + i * 11) * s, footY + 1 * s]], "#efe6cf");
  };
  leg(cx - 34 * s, Math.PI, true);
  ball(ctx, cx, bodyY, 104 * s, 62 * s, "#3d5a2a", -0.1);
  ball(ctx, cx + 30 * s, bodyY + 30 * s, 64 * s, 36 * s, "#c9c39a", -0.1);
  for (let i = 0; i < 6; i++) {
   const dx = -72 + i * 26;
   poly(ctx, [[cx + dx * s, bodyY - 52 * s], [cx + (dx + 12) * s, bodyY - 84 * s], [cx + (dx + 24) * s, bodyY - 50 * s]], shade("#2a4020", i * 6));
  }
  leg(cx + 6 * s, 0, false);
  // bracinhos
  limb(ctx, cx + 74 * s, bodyY + 6 * s, cx + 102 * s, bodyY + 34 * s, 15 * s, 10 * s, shade("#3d5a2a", 10), 0.4);
  // cabeça gigante com mandíbula
  const headX = cx + 128 * s, headY = bodyY - 66 * s;
  const jaw = pose === "attack" ? Math.sin(clamp01(p) * Math.PI) * 0.55 : 0.1;
  ball(ctx, headX, headY, 56 * s, 40 * s, shade("#3d5a2a", 16), -0.08);
  poly(ctx, [[headX + 24 * s, headY - 24 * s], [headX + 96 * s, headY - 6 * s], [headX + 92 * s, headY + 14 * s], [headX + 30 * s, headY + 16 * s]], shade("#3d5a2a", 26));
  poly(ctx, [[headX + 26 * s, headY + 18 * s], [headX + 90 * s, headY + 16 * s], [headX + 84 * s, headY + (34 + jaw * 36) * s], [headX + 34 * s, headY + (40 + jaw * 26) * s]], shade("#3d5a2a", -6));
  for (let i = 0; i < 5; i++) {
   const tx2 = headX + (44 + i * 11) * s;
   poly(ctx, [[tx2, headY + 14 * s], [tx2 + 7 * s, headY + 14 * s], [tx2 + 3 * s, headY + 30 * s]], "#f2ecd8");
  }
  glowDot(ctx, headX + 30 * s, headY - 16 * s, 15 * s, "#ffb020", 0.95);
  ball(ctx, headX + 30 * s, headY - 16 * s, 5.4 * s, 7 * s, "#1a0e04");
  ctx.strokeStyle = "rgba(10,16,6,0.9)"; ctx.lineWidth = 5 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(headX + 12 * s, headY - 32 * s); ctx.lineTo(headX + 46 * s, headY - 24 * s); ctx.stroke();
  if (rider) drawRider(ctx, cx - 16 * s, bodyY - 84 * s, s * 0.9, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 } else if (kind === "aguia" || kind === "morcego") {
  const bodyY = ground - 132 * s + m.bob + Math.sin(t * 2.4) * 7 * s;
  const flap = 0.5 + Math.sin(t * (walking ? 6.4 : 3.6)) * 0.45;
  const wingCol = kind === "aguia" ? "#5e4326" : "#2a1638";
  const wingAcc = kind === "aguia" ? "#ffc93c" : "#a855f7";
  if (kind === "aguia") {
   featherWing(ctx, cx - 16 * s, bodyY - 22 * s, 216 * s, flap, wingCol, wingAcc);
   featherWing(ctx, cx + 30 * s, bodyY - 14 * s, 168 * s, Math.max(0, flap - 0.2), shade(wingCol, 26), wingAcc, 1);
  } else {
   dragonWing(ctx, cx - 10 * s, bodyY - 20 * s, 212 * s, flap, wingCol, wingAcc);
  }
  // cauda de penas / membrana
  for (let i = 0; i < 4; i++) {
   poly(ctx, [[cx - 62 * s, bodyY + 8 * s], [cx - (128 + i * 6) * s, bodyY + (34 - i * 16) * s], [cx - 58 * s, bodyY + 26 * s]], shade(wingCol, -i * 12));
  }
  ball(ctx, cx, bodyY, 84 * s, 50 * s, kind === "aguia" ? "#6e4f2c" : "#3a2148", -0.08);
  ball(ctx, cx + 26 * s, bodyY + 20 * s, 50 * s, 30 * s, kind === "aguia" ? "#e8e2d2" : "#5b3a72", -0.08);
  // garras penduradas
  for (const dx of [6, 44]) {
   limb(ctx, cx + dx * s, bodyY + 36 * s, cx + (dx + 8) * s, bodyY + 76 * s, 17 * s, 12 * s, kind === "aguia" ? "#c98a1a" : "#2a1638", 0.36);
   for (let i = 0; i < 3; i++) poly(ctx, [[cx + (dx + 6 + i * 9) * s, bodyY + 76 * s], [cx + (dx + 22 + i * 9) * s, bodyY + 92 * s], [cx + (dx + 4 + i * 9) * s, bodyY + 90 * s]], "#241a30");
  }
  const headX = cx + 88 * s, headY = bodyY - 44 * s;
  if (kind === "aguia") {
   ball(ctx, headX, headY, 36 * s, 32 * s, "#f2ede2", -0.12);
   poly(ctx, [[headX + 20 * s, headY - 14 * s], [headX + 76 * s, headY + 6 * s], [headX + 46 * s, headY + 22 * s], [headX + 60 * s, headY + 42 * s], [headX + 18 * s, headY + 24 * s]], "#e8a41a");
   glowDot(ctx, headX + 20 * s, headY - 8 * s, 14 * s, "#ffb020", 0.95);
   ball(ctx, headX + 20 * s, headY - 8 * s, 5 * s, 6.6 * s, "#160a06");
   ctx.strokeStyle = "rgba(30,18,6,0.9)"; ctx.lineWidth = 4.4 * s; ctx.lineCap = "round";
   ctx.beginPath(); ctx.moveTo(headX + 2 * s, headY - 24 * s); ctx.lineTo(headX + 36 * s, headY - 16 * s); ctx.stroke();
  } else {
   for (const [dx, back] of [[-16, true], [10, false]] as [number, boolean][]) {
    poly(ctx, [[headX + dx * s - 10 * s, headY - 18 * s], [headX + dx * s - 2 * s, headY - 74 * s], [headX + dx * s + 16 * s, headY - 24 * s]], shade("#3a2148", back ? -24 : 8));
    poly(ctx, [[headX + dx * s - 3 * s, headY - 30 * s], [headX + dx * s, headY - 60 * s], [headX + dx * s + 8 * s, headY - 32 * s]], "#ff8fab");
   }
   ball(ctx, headX, headY, 38 * s, 32 * s, shade("#3a2148", 18), -0.1);
   poly(ctx, [[headX + 16 * s, headY - 12 * s], [headX + 58 * s, headY + 4 * s], [headX + 52 * s, headY + 22 * s], [headX + 18 * s, headY + 20 * s]], shade("#3a2148", 28));
   poly(ctx, [[headX + 34 * s, headY + 18 * s], [headX + 42 * s, headY + 18 * s], [headX + 38 * s, headY + 38 * s]], "#ffffff");
   glowDot(ctx, headX + 20 * s, headY - 8 * s, 15 * s, "#ff2244", 0.95);
   ball(ctx, headX + 20 * s, headY - 8 * s, 5 * s, 6.6 * s, "#2a050c");
  }
  if (rider) drawRider(ctx, cx - 12 * s, bodyY - 74 * s, s * 0.9, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 } else {
  /* tartaruga ilha: casco gigante com árvore e cristal nas costas */
  const bodyY = ground - 96 * s + m.bob;
  const leg = (hipX: number, phase: number, back: boolean) => {
   const sw = walking ? Math.sin(ph * 0.7 + phase) * 26 * s : (phase > 3 ? -12 : 14) * s;
   const lift = walking ? Math.max(0, Math.cos(ph * 0.7 + phase)) * 14 * s : 0;
   limb(ctx, hipX, bodyY + 30 * s, hipX + sw, ground - lift - 8 * s, 34 * s, 24 * s, shade("#2e5a44", back ? -36 : 0), 0.36);
   ball(ctx, hipX + sw + 10 * s, ground - lift - 6 * s, 20 * s, 10 * s, shade("#2e5a44", back ? -24 : 12));
  };
  leg(cx - 72 * s, Math.PI, true); leg(cx + 62 * s, 0.4, true);
  ball(ctx, cx, bodyY, 128 * s, 74 * s, "#2e5a44", -0.03);
  // casco em placas
  ctx.beginPath();
  ctx.ellipse(cx - 6 * s, bodyY - 18 * s, 118 * s, 72 * s, -0.03, Math.PI * 1.02, Math.PI * 2.02);
  ctx.quadraticCurveTo(cx + 90 * s, bodyY + 26 * s, cx - 6 * s, bodyY + 30 * s);
  ctx.quadraticCurveTo(cx - 104 * s, bodyY + 24 * s, cx - 124 * s, bodyY - 16 * s);
  ctx.closePath();
  const sg = ctx.createLinearGradient(cx - 120 * s, bodyY - 90 * s, cx + 100 * s, bodyY + 30 * s);
  sg.addColorStop(0, "#4a8a5e"); sg.addColorStop(0.55, "#2e6b44"); sg.addColorStop(1, "#173a28");
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = "rgba(6,20,12,0.65)"; ctx.lineWidth = 2.6 * s; ctx.stroke();
  for (const [dx, dy, r] of [[-64, -52, 30], [-6, -72, 34], [52, -54, 28], [-34, -22, 26], [28, -20, 24]] as [number, number, number][]) {
   ctx.strokeStyle = "rgba(190,240,200,0.4)"; ctx.lineWidth = 2.4 * s;
   ctx.beginPath(); ctx.ellipse(cx + dx * s, bodyY + dy * s, r * s, r * 0.68 * s, -0.1, 0, Math.PI * 2); ctx.stroke();
  }
  // árvore + cristal da ilha
  seg(ctx, cx - 58 * s, bodyY - 78 * s, cx - 66 * s, bodyY - 128 * s, 13 * s, "#3d2a16");
  for (const [dx, dy, r] of [[-84, -142, 30], [-52, -156, 34], [-24, -138, 26]] as [number, number, number][]) {
   ball(ctx, cx + dx * s, bodyY + dy * s, r * s, r * 0.8 * s, "#2e7a44");
  }
  poly(ctx, [[cx + 58 * s, bodyY - 74 * s], [cx + 72 * s, bodyY - 124 * s], [cx + 88 * s, bodyY - 72 * s]], "#38e1ff");
  glowDot(ctx, cx + 72 * s, bodyY - 100 * s, 40 * s, "#38e1ff", 0.7);
  leg(cx - 52 * s, 0, false); leg(cx + 82 * s, Math.PI + 0.4, false);
  const headX = cx + 142 * s, headY = bodyY - 26 * s;
  limb(ctx, cx + 104 * s, bodyY - 6 * s, headX - 16 * s, headY + 8 * s, 30 * s, 22 * s, shade("#2e5a44", 14), 0.36);
  ball(ctx, headX, headY, 34 * s, 27 * s, shade("#2e5a44", 24), -0.08);
  ball(ctx, headX + 16 * s, headY - 8 * s, 5.4 * s, 7 * s, "#101c12");
  ball(ctx, headX + 18 * s, headY - 11 * s, 2 * s, 2 * s, "#ffffff");
  ctx.strokeStyle = "rgba(10,26,16,0.85)"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(headX + 8 * s, headY + 14 * s); ctx.quadraticCurveTo(headX + 24 * s, headY + 20 * s, headX + 34 * s, headY + 10 * s); ctx.stroke();
  if (rider) drawRider(ctx, cx + 6 * s, bodyY - 104 * s, s * 0.9, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 }
 mountFlash(ctx, cx, ground - 130 * s, s, m.flash);
 ctx.restore();
}

/** Monster truck / helicóptero / foguete. */
function drawTechMount(ctx: Ctx, x: number, ground: number, s: number, pose: Pose, t: number, p: number, rider: Rider, kind: "monster" | "heli" | "foguete") {
 const m = mountMotion(pose, t, p, s);
 const cx = x + m.lunge;
 const walking = pose === "walk";
 ctx.save();
 if (m.fall > 0) ctx.globalAlpha = 1 - m.fall * 0.3;
 if (kind === "monster") {
  const bodyY = ground - 148 * s + m.bob;
  for (const [dx, r] of [[-92, 56], [92, 56]] as [number, number][]) {
   wheel(ctx, cx + dx * s, ground - r * s + 6 * s, r * s, t, "#ff5a00", walking ? 9 : 1.2);
   for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * (walking ? 9 : 1.2);
    poly(ctx, [
     [cx + dx * s + Math.cos(a) * r * 0.92 * s, ground - r * s + 6 * s + Math.sin(a) * r * 0.92 * s],
     [cx + dx * s + Math.cos(a + 0.3) * r * 1.08 * s, ground - r * s + 6 * s + Math.sin(a + 0.3) * r * 1.08 * s],
     [cx + dx * s + Math.cos(a + 0.55) * r * 0.92 * s, ground - r * s + 6 * s + Math.sin(a + 0.55) * r * 0.92 * s],
    ], "#1c1c26");
   }
  }
  seg(ctx, cx - 92 * s, ground - 56 * s, cx - 40 * s, bodyY + 30 * s, 12 * s, "#3a3f52");
  seg(ctx, cx + 92 * s, ground - 56 * s, cx + 40 * s, bodyY + 30 * s, 12 * s, "#3a3f52");
  poly(ctx, [
   [cx - 128 * s, bodyY + 26 * s], [cx - 122 * s, bodyY - 22 * s], [cx - 58 * s, bodyY - 30 * s],
   [cx - 34 * s, bodyY - 76 * s], [cx + 44 * s, bodyY - 76 * s], [cx + 76 * s, bodyY - 34 * s],
   [cx + 130 * s, bodyY - 22 * s], [cx + 136 * s, bodyY + 26 * s],
  ], "#7a1f2e");
  poly(ctx, [[cx - 26 * s, bodyY - 68 * s], [cx + 38 * s, bodyY - 68 * s], [cx + 62 * s, bodyY - 36 * s], [cx - 44 * s, bodyY - 36 * s]], "#9fd8f2");
  ctx.strokeStyle = alpha("#ffc93c", 0.95); ctx.lineWidth = 5 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - 120 * s, bodyY + 8 * s); ctx.lineTo(cx + 128 * s, bodyY + 2 * s); ctx.stroke();
  for (const dx of [-70, -34, 66]) seg(ctx, cx + dx * s, bodyY - 30 * s, cx + dx * s, bodyY - 62 * s, 9 * s, "#c8cede");
  glowDot(ctx, cx + 132 * s, bodyY - 8 * s, 34 * s, "#ffe9a8", 0.85);
  ball(ctx, cx + 128 * s, bodyY - 8 * s, 10 * s, 12 * s, "#fff3c4");
  if (rider) drawRider(ctx, cx + 2 * s, bodyY - 92 * s, s * 0.82, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
 } else if (kind === "heli") {
  const bodyY = ground - 150 * s + m.bob + Math.sin(t * 2.6) * 6 * s;
  seg(ctx, cx - 40 * s, bodyY - 6 * s, cx - 168 * s, bodyY - 34 * s, 20 * s, "#2e4a5e");
  poly(ctx, [[cx - 168 * s, bodyY - 66 * s], [cx - 146 * s, bodyY - 30 * s], [cx - 176 * s, bodyY - 8 * s]], "#ff4757");
  const tailSpin = Math.sin(t * 40) * 26 * s;
  seg(ctx, cx - 168 * s, bodyY - 34 * s - tailSpin, cx - 168 * s, bodyY - 34 * s + tailSpin, 5 * s, "#c8cede");
  ball(ctx, cx, bodyY, 96 * s, 56 * s, "#2e4a5e", -0.04);
  ball(ctx, cx + 44 * s, bodyY - 8 * s, 52 * s, 42 * s, "#9fd8f2", -0.06);
  ctx.strokeStyle = alpha("#ffc93c", 0.95); ctx.lineWidth = 5 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - 84 * s, bodyY + 26 * s); ctx.lineTo(cx + 88 * s, bodyY + 18 * s); ctx.stroke();
  seg(ctx, cx - 8 * s, bodyY - 52 * s, cx - 8 * s, bodyY - 76 * s, 12 * s, "#1c2a38");
  const rotor = Math.cos(t * 26) * 168 * s;
  ctx.strokeStyle = "rgba(220,232,250,0.9)"; ctx.lineWidth = 6 * s;
  ctx.beginPath(); ctx.moveTo(cx - 8 * s - rotor, bodyY - 80 * s); ctx.lineTo(cx - 8 * s + rotor, bodyY - 80 * s); ctx.stroke();
  ctx.strokeStyle = "rgba(160,190,230,0.35)"; ctx.lineWidth = 12 * s;
  ctx.beginPath(); ctx.ellipse(cx - 8 * s, bodyY - 80 * s, 168 * s, 9 * s, 0, 0, Math.PI * 2); ctx.stroke();
  for (const dx of [-52, 52]) {
   seg(ctx, cx + dx * s, bodyY + 48 * s, cx + dx * s, bodyY + 82 * s, 8 * s, "#3a3f52");
  }
  seg(ctx, cx - 84 * s, bodyY + 86 * s, cx + 88 * s, bodyY + 86 * s, 9 * s, "#3a3f52");
  glowDot(ctx, cx + 92 * s, bodyY + 4 * s, 28 * s, "#ffe9a8", 0.8);
  if (rider) drawRider(ctx, cx + 30 * s, bodyY - 58 * s, s * 0.78, rider.pal, rider.weapon, pose, t, p, "cockpit", rider.gear);
 } else {
  const bodyY = ground - 128 * s + m.bob + Math.sin(t * 2.8) * 6 * s;
  // chama do foguete
  const flick = 0.8 + Math.sin(t * 24) * 0.3;
  ctx.beginPath();
  ctx.moveTo(cx - 118 * s, bodyY - 22 * s);
  ctx.quadraticCurveTo(cx - (190 + flick * 60) * s, bodyY, cx - 118 * s, bodyY + 22 * s);
  ctx.closePath();
  const fl = ctx.createLinearGradient(cx - 240 * s, bodyY, cx - 110 * s, bodyY);
  fl.addColorStop(0, "rgba(255,90,0,0)"); fl.addColorStop(0.55, "rgba(255,140,20,0.85)"); fl.addColorStop(1, "#fff3c4");
  ctx.fillStyle = fl; ctx.fill();
  glowDot(ctx, cx - 130 * s, bodyY, 70 * s, "#ff7a1a", 0.6);
  // corpo
  ctx.beginPath();
  ctx.moveTo(cx - 118 * s, bodyY - 34 * s);
  ctx.quadraticCurveTo(cx + 40 * s, bodyY - 52 * s, cx + 128 * s, bodyY - 16 * s);
  ctx.quadraticCurveTo(cx + 158 * s, bodyY, cx + 128 * s, bodyY + 16 * s);
  ctx.quadraticCurveTo(cx + 40 * s, bodyY + 52 * s, cx - 118 * s, bodyY + 34 * s);
  ctx.closePath();
  const rg = ctx.createLinearGradient(cx, bodyY - 52 * s, cx, bodyY + 52 * s);
  rg.addColorStop(0, "#f2f5fc"); rg.addColorStop(0.5, "#b8c4dc"); rg.addColorStop(1, "#5e6a86");
  ctx.fillStyle = rg; ctx.fill();
  ctx.strokeStyle = "rgba(10,14,30,0.55)"; ctx.lineWidth = 2.4 * s; ctx.stroke();
  poly(ctx, [[cx + 92 * s, bodyY - 30 * s], [cx + 128 * s, bodyY - 16 * s], [cx + 158 * s, bodyY], [cx + 128 * s, bodyY + 16 * s], [cx + 92 * s, bodyY + 30 * s]], "#e05252");
  // aletas
  poly(ctx, [[cx - 92 * s, bodyY - 30 * s], [cx - 138 * s, bodyY - 84 * s], [cx - 58 * s, bodyY - 40 * s]], "#e05252");
  poly(ctx, [[cx - 92 * s, bodyY + 30 * s], [cx - 138 * s, bodyY + 84 * s], [cx - 58 * s, bodyY + 40 * s]], "#c23a3a");
  // janela
  ball(ctx, cx + 34 * s, bodyY - 8 * s, 27 * s, 27 * s, "#38b6ff");
  ball(ctx, cx + 26 * s, bodyY - 16 * s, 9 * s, 9 * s, "#ffffff");
  ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 4.4 * s;
  ctx.beginPath(); ctx.arc(cx + 34 * s, bodyY - 8 * s, 28 * s, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = alpha("#38e1ff", 0.9); ctx.lineWidth = 4 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - 108 * s, bodyY + 22 * s); ctx.lineTo(cx + 84 * s, bodyY + 26 * s); ctx.stroke();
  if (rider) drawRider(ctx, cx - 30 * s, bodyY - 78 * s, s * 0.84, rider.pal, rider.weapon, pose, t, p, "seated", rider.gear);
 }
 mountFlash(ctx, cx, ground - 140 * s, s, m.flash);
 ctx.restore();
}

function drawMount(ctx: Ctx, variant: string, x: number, ground: number, s: number, accent: string, pose: Pose, t: number, p: number, rider: Rider) {
 switch (variant) {
  case "dragao-gelo":
   drawDragon(ctx, { x: x - 14 * s, ground, s: s * 1.04, body: "#1d3a5e", belly: "#bfefff", accent: "#7dd3fc", aura: "#38b6ff", pose, t, p, armor: false, crest: "ice", rider });
   return;
  case "dragao-tempestade":
   drawDragon(ctx, { x: x - 14 * s, ground, s: s * 1.04, body: "#1a1440", belly: "#a855f7", accent: "#c084fc", aura: "#a855f7", pose, t, p, armor: false, crest: "storm", rider });
   return;
  case "cavalo-fogo":
   drawBeast(ctx, x, ground, s * 1.02, pose, t, p, { body: "#2a1420", mane: "#ff5a00", accent: "#ff7a3c", aura: "#ff5a00", kind: "horse", rider });
   return;
  case "unicornio-sombrio":
   drawBeast(ctx, x, ground, s * 1.02, pose, t, p, { body: "#241a3d", mane: "#7c3aed", accent: "#c084fc", aura: "#c084fc", kind: "unicorn", rider });
   return;
  case "lobo-celestial":
   drawBeast(ctx, x, ground, s * 1.04, pose, t, p, { body: "#24304e", mane: "#5e7ab8", accent: "#38b6ff", aura: "#38b6ff", kind: "wolf", rider });
   return;
  case "tigre-branco":
   drawBeast(ctx, x, ground, s * 1.04, pose, t, p, { body: "#c8cede", mane: "#e8ecf7", accent: "#e8e4f5", aura: "#bfefff", kind: "tiger", rider });
   return;
  case "grifo":
   drawBeast(ctx, x, ground, s * 1.02, pose, t, p, { body: "#6e4a22", mane: "#e8e2d2", accent: "#ffc93c", aura: "#ffc93c", kind: "griffin", rider });
   return;
  case "fenix":
   drawPhoenix(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "serpente-marinha":
   drawSerpent(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "ciclope-gigante":
   drawCyclops(ctx, x, ground, s * 0.92, pose, t, p, rider);
   return;
  case "fera-mutante":
   drawMutant(ctx, x, ground, s * 0.96, pose, t, p, rider);
   return;
  case "skate-voador":
   drawSkate(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "moto-futurista":
   drawMoto(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "carro-esportivo":
   drawCar(ctx, x, ground, s, pose, t, p, "esportivo", "#ff4757", rider);
   return;
  case "muscle-v8":
   drawCar(ctx, x, ground, s, pose, t, p, "muscle", "#ffb020", rider);
   return;
  case "conversivel-neon":
   drawCar(ctx, x, ground, s, pose, t, p, "conversivel", "#ff5d8f", rider);
   return;
  case "hipercarro-neon":
   drawCar(ctx, x, ground, s, pose, t, p, "hiper", "#38e1ff", rider);
   return;
  case "carro-voador":
   drawCar(ctx, x, ground, s, pose, t, p, "voador", "#7dd3fc", rider);
   return;
  case "tanque":
   drawTank(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "nave":
   drawShip(ctx, x, ground, s, pose, t, p, rider);
   return;
  case "mecha-mount":
   drawMecha(ctx, x, ground, s * 0.94, pose, t, p, rider);
   return;
  case "sapo-gigante":
   drawFrog(ctx, x, ground, s * 1.1, pose, t, p, rider, false);
   return;
  case "sapo-dourado":
   drawFrog(ctx, x, ground, s * 1.13, pose, t, p, rider, true);
   return;
  case "raposa-nove-caudas":
   drawFox9(ctx, x, ground, s * 1.0, pose, t, p, rider);
   return;
  case "nuvem-voadora":
   drawFlyer(ctx, x, ground, s, pose, t, p, rider, "nuvem");
   return;
  case "tapete-voador":
   drawFlyer(ctx, x, ground, s, pose, t, p, rider, "tapete");
   return;
  case "espada-voadora":
   drawFlyer(ctx, x, ground, s, pose, t, p, rider, "espada");
   return;
  case "trex":
   drawWildMount(ctx, x, ground, s * 0.98, pose, t, p, rider, "trex");
   return;
  case "aguia-gigante":
   drawWildMount(ctx, x, ground, s, pose, t, p, rider, "aguia");
   return;
  case "morcego-gigante":
   drawWildMount(ctx, x, ground, s, pose, t, p, rider, "morcego");
   return;
  case "tartaruga-ilha":
   drawWildMount(ctx, x, ground, s * 0.98, pose, t, p, rider, "tartaruga");
   return;
  case "monster-truck":
   drawTechMount(ctx, x, ground, s, pose, t, p, rider, "monster");
   return;
  case "helicoptero":
   drawTechMount(ctx, x, ground, s, pose, t, p, rider, "heli");
   return;
  case "foguete":
   drawTechMount(ctx, x, ground, s, pose, t, p, rider, "foguete");
   return;
  default: /* dragao-divino e qualquer outra: dragão dourado blindado */
   drawDragon(ctx, { x: x - 14 * s, ground, s: s * 1.04, body: "#2e2350", belly: "#a8841a", accent: accent || "#ffc93c", aura: accent || "#ffc93c", pose, t, p, armor: true, crest: "gold", rider });
 }
}

/* ---------- paletas por variante ---------- */

const CLASS_WEAPON: Record<string, WeaponKind> = {
 guerreiro: "sword", mago: "staff", arqueiro: "bow", assassino: "daggers", deus: "greatsword",
};

function mobFigure(ctx: Ctx, mobId: string, x: number, ground: number, s: number, pose: Pose, t: number, p: number) {
 switch (mobId) {
  case "slime": drawSlime(ctx, x, ground, s, pose, t, p); return;
  case "lobo": drawWolf(ctx, x, ground, s, pose, t, p); return;
  case "dragao":
   drawDragon(ctx, {
    x: x - 10 * s, ground, s: s * 1.06, body: "#241a3d", belly: "#8a6a10",
    accent: "#a855f7", aura: "#ff5a00", pose, t, p, breath: true,
   });
   return;
  case "goblin":
   drawHumanoid(ctx, {
    x, ground, s: s * 0.72, bulk: 0.82, skin: "#5d8f3e", pose, t, p,
    pal: { cloth: "#4a3520", clothDark: "#2a1c10", hair: "#1c2a12", accent: "#ffc93c", aura: "#a3e635" },
    head: "goblin", weapon: "daggers", capeColor: null,
   });
   return;
  case "orc":
   drawHumanoid(ctx, {
    x, ground, s: s * 1.04, bulk: 1.42, skin: "#6d9c4a", pose, t, p,
    pal: { cloth: "#3d2c1c", clothDark: "#211710", hair: "#14100a", accent: "#c9a227", aura: "#84cc16" },
    head: "orc", weapon: "axe", capeColor: "#2a1a10",
   });
   return;
  case "esqueleto":
   drawHumanoid(ctx, {
    x, ground, s, bulk: 0.78, skin: "#ddd6c2", pose, t, p,
    pal: { cloth: "#3a3f52", clothDark: "#1e2130", hair: "#ddd6c2", accent: "#38e1ff", aura: "#38e1ff" },
    head: "skull", weapon: "sword", shield: true, capeColor: "#232338",
   });
   return;
  case "deus-caido":
   drawHumanoid(ctx, {
    x, ground, s: s * 1.12, bulk: 1.08, skin: "#cbb59a", pose, t, p,
    pal: { cloth: "#4a4266", clothDark: "#241e3d", hair: "#e8e2d2", accent: "#ffc93c", aura: "#c084fc" },
    head: "god", weapon: "spear", wings: "feather", wingColor: "#3d3358",
    capeColor: "#1c1633", halo: true,
   });
   return;
  default: /* rei-demonio */
   drawHumanoid(ctx, {
    x, ground, s: s * 1.14, bulk: 1.3, skin: "#8a4a3a", pose, t, p,
    pal: { cloth: "#2a1420", clothDark: "#140810", hair: "#0c0508", accent: "#ff5a00", aura: "#ff5a00" },
    head: "demon", weapon: "greatsword", wings: "demon", wingColor: "#33102a",
    capeColor: "#1a0812", lava: true,
   });
 }
}

const TROOP_WEAPON: Record<string, WeaponKind> = {
 lanceiros: "spear", arqueiros: "bow", cavaleiros: "sword", magos: "staff",
};

export interface FigureProps {
 kind: FigureKind;
 variant?: string;
 pose?: Pose;
 facing?: 1 | -1;
 palette?: Palette;
 godGlow?: boolean;
 awakened?: boolean;
 enter?: boolean;
 phaseOffset?: number;
 zoom?: number;
 mount?: string;
 weapon?: string;
 riderPalette?: Palette;
 gear?: GearVisual;
 street?: boolean;
 label: string;
 className?: string;
}

/**
 * Personagem animado articulado em canvas.
 * Ocupa 100% do contêiner; pés/patas ancorados na base com sombra.
 */
export function FigureCanvas(props: FigureProps) {
 const canvasRef = useRef<HTMLCanvasElement | null>(null);
 const propsRef = useRef(props);
 propsRef.current = props;
 const poseStartRef = useRef<{ pose: Pose; at: number }>({ pose: props.pose ?? "idle", at: 0 });
 const mountAtRef = useRef(0);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  mountAtRef.current = performance.now();
  poseStartRef.current = { pose: propsRef.current.pose ?? "idle", at: performance.now() };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Performance: tamanho em cache (sem ler layout a cada frame), desenho
  // pausado fora da tela e teto de fps por pose (idle/walk mais leves).
  let cw = canvas.clientWidth, ch = canvas.clientHeight;
  const ro = new ResizeObserver(() => { cw = canvas.clientWidth; ch = canvas.clientHeight; });
  ro.observe(canvas);
  let visible = true;
  const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); }, { rootMargin: "80px" });
  io.observe(canvas);
  let raf = 0;
  let lastDraw = 0;
  const draw = (now: number) => {
   raf = requestAnimationFrame(draw);
   if (!visible || document.hidden) return;
   const pr = propsRef.current;
   const poseNow: Pose = pr.pose ?? "idle";
   const minGap = poseNow === "idle" ? 42 : poseNow === "walk" || poseNow === "victory" ? 22 : 0;
   if (now - lastDraw < minGap) return;
   lastDraw = now;
   const w = cw, h = ch;
   if (w < 4 || h < 4) return;
   const dpr = Math.min(w < 150 ? 1.25 : 1.5, window.devicePixelRatio || 1);
   if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
   }
   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   ctx.clearRect(0, 0, w, h);

   let pose: Pose = pr.pose ?? "idle";
   if (poseStartRef.current.pose !== pose) poseStartRef.current = { pose, at: now };
   const elapsed = now - poseStartRef.current.at;
   const dur = POSE_MS[pose];
   let p = dur > 0 ? clamp01(elapsed / dur) : 0;
   if (dur > 0 && elapsed > dur && pose !== "die") { pose = "idle"; p = 0; }
   if (pr.enter && now - mountAtRef.current < 980 && pose === "idle") pose = "walk";

   const t = reduced ? 0.6 : now / 1000 + (pr.phaseOffset ?? 0);
   const fit = pr.kind === "sylph" ? 402 : pr.kind === "hero" || pr.kind === "mount" ? 408 : pr.kind === "heroFoot" ? 382 : 418;
   const zoom = pr.zoom ?? 1;
   const unit = (Math.min(w, h) / fit) * zoom;
   const cx = w / 2;
   const ground = zoom > 1 ? h * (0.965 + (zoom - 1) * 0.75) : h - Math.max(6, h * 0.035);
   const facing = pr.facing ?? 1;
   ctx.save();
   ctx.translate(cx, 0);
   ctx.scale(facing, 1);
   ctx.translate(-cx, 0);

   const pal: Palette = pr.palette ?? { cloth: "#2a2a38", clothDark: "#0c0c14", hair: "#0b0b12", accent: "#a855f7", aura: "#a855f7" };
   const variant = pr.variant ?? "";
   const shadowW = pr.kind === "hero" || pr.kind === "mount" || (pr.kind === "mob" && (variant === "dragao" || variant === "lobo"))
    ? 168 * unit : pr.kind === "sylph" ? 74 * unit : 104 * unit;
   groundShadow(ctx, cx, ground + 4 * unit, shadowW, pr.kind === "sylph" ? 0.42 : 0.58);

   switch (pr.kind) {
    case "hero":
     drawMount(ctx, pr.mount ?? "dragao-divino", cx, ground, unit * 1.06, pal.accent, pose, t, p,
      { pal, weapon: CLASS_WEAPON[variant] ?? "greatsword", gear: pr.gear });
     if (pr.godGlow) glowDot(ctx, cx, ground - 210 * unit, 190 * unit, "#ffc93c", 0.32 + Math.sin(t * 3) * 0.1);
     break;
    case "heroFoot":
     drawHumanoid(ctx, {
      x: cx, ground, s: unit * 1.28, bulk: 1.14, skin: "#d9a37e", pose, t, p, pal,
      head: "nero", weapon: CLASS_WEAPON[variant] ?? "greatsword",
      shield: variant === "guerreiro",
      wings: variant === "deus" ? "feather" : "none",
      wingColor: "#2e2160", capeColor: shade(pal.aura, -74),
      glasses: true, halo: variant === "deus", godGlow: pr.godGlow, gear: pr.gear, street: pr.street, anime: true,
     });
     break;
    case "sylph":
     drawSylph(ctx, cx, ground, unit * 1.12, pal, pose, t, p, !!pr.awakened, variant || "fogo");
     break;
    case "mob":
     mobFigure(ctx, variant, cx, ground, unit * 1.12, pose, t, p);
     break;
    case "guardian":
     drawHumanoid(ctx, {
      x: cx, ground, s: unit * 1.3, bulk: 1.12, skin: "#cbb59a", pose, t, p, pal,
      head: "helm", weapon: "halberd", wings: "feather",
      wingColor: shade(pal.cloth, -6), capeColor: shade(pal.clothDark, 8),
     });
     break;
    case "troop":
     drawHumanoid(ctx, {
      x: cx, ground, s: unit * 1.28, bulk: 1.02, skin: "#c99a72", pose, t, p, pal,
      head: "helm", weapon: TROOP_WEAPON[variant] ?? "spear",
      shield: variant === "lanceiros" || variant === "cavaleiros",
      capeColor: shade(pal.clothDark, 6),
     });
     break;
    case "mount":
     drawMount(ctx, variant, cx, ground, unit * 1.06, pal.accent, pose, t, p,
      { pal: pr.riderPalette ?? { cloth: "#2a2a38", clothDark: "#0c0c14", hair: "#0b0b12", accent: "#a855f7", aura: "#a855f7" },
        weapon: CLASS_WEAPON[pr.weapon ?? ""] ?? "greatsword", gear: pr.gear });
     break;
   }
   ctx.restore();
  };
  raf = requestAnimationFrame(draw);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
 }, []);

 return (
  <canvas
   ref={canvasRef}
   role="img"
   aria-label={props.label}
   className={props.className ?? "block h-full w-full"}
   style={{ width: "100%", height: "100%" }}
  />
 );
}
