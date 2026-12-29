import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import type { Pose } from "./anim";
import reiDemonio from "./assets/rei-demonio.webp";
import sylphPrateada from "./assets/sylph-prateada.webp";
import ragnarNegro from "./assets/ragnar-negro.webp";

/* ============================================================
   Capital Sombria explorável (modelo Naruto Online):
   tocar/clicar no chão e o Nero montado anda até lá com ciclo
   de andar, câmera acompanha, colisão com prédios e fonte,
   NPCs andando pela cidade com nome/função sobre a cabeça e
   diálogo ao aproximar. Cidade desenhada em camadas 2.5D:
   céu com aurora e ilhas flutuantes, muralha distante, prédios
   com identidade própria (castelo, coliseu de arcos, templo de
   cristal, quartel, estábulo, forja com chaminé), praça de
   mosaico com fonte de cristal, ruas de pedra com meio-fio,
   jardins, estátuas, lampiões e vagalumes. Nada de imagem única.
   ============================================================ */

export const CITY_W = 1680;
export const CITY_H = 1050;

interface Building {
 id: string; name: string; x: number; y: number; w: number; h: number;
 wall: string; wallDark: string; roof: string; roofDark: string; accent: string; emblem: string;
 kind: "castle" | "coliseum" | "temple" | "barracks" | "stable" | "forge";
}
const BUILDINGS: Building[] = [
 { id: "prefeitura", name: "Prefeitura", x: 640, y: 40, w: 400, h: 250, wall: "#4a3a7a", wallDark: "#241845", roof: "#6d28d9", roofDark: "#2e1065", accent: "#ffc93c", emblem: "♜", kind: "castle" },
 { id: "coliseu-b", name: "Coliseu", x: 1240, y: 90, w: 340, h: 240, wall: "#5e3a4a", wallDark: "#2e1a26", roof: "#9a2a3a", roofDark: "#3d0f1c", accent: "#ff8a5c", emblem: "⚔", kind: "coliseum" },
 { id: "templo", name: "Templo Sylph", x: 90, y: 80, w: 320, h: 240, wall: "#2a4a5e", wallDark: "#12262e", roof: "#0e7a8a", roofDark: "#083a44", accent: "#38e1ff", emblem: "✦", kind: "temple" },
 { id: "quartel", name: "Quartel", x: 70, y: 560, w: 330, h: 230, wall: "#3d4a3a", wallDark: "#1c261a", roof: "#4a6a2a", roofDark: "#22330f", accent: "#a3e635", emblem: "♞", kind: "barracks" },
 { id: "estabulo", name: "Estábulo", x: 1260, y: 560, w: 340, h: 230, wall: "#5e4630", wallDark: "#2e2114", roof: "#8a5a1a", roofDark: "#3d2708", accent: "#ffb020", emblem: "◆", kind: "stable" },
 { id: "forja", name: "Forja Real", x: 640, y: 800, w: 400, h: 220, wall: "#4a2a30", wallDark: "#241014", roof: "#7a2a1a", roofDark: "#330f08", accent: "#ff7a1a", emblem: "♨", kind: "forge" },
];
const FOUNTAIN = { x: CITY_W / 2, y: 545, r: 105 };

export interface CityNpc { id: string; name: string; func: string; home: { x: number; y: number }; ambient?: boolean }
export const CITY_NPCS: CityNpc[] = [
 { id: "campanha", name: "Capitão da Campanha", func: "Instância", home: { x: 560, y: 430 } },
 { id: "coliseu", name: "Mestre do Coliseu", func: "Coliseu", home: { x: 1130, y: 420 } },
 { id: "sylph", name: "Sacerdotisa Sylph", func: "Sylph", home: { x: 470, y: 620 } },
 { id: "pet", name: "Guardião Ancestral", func: "Pet", home: { x: 500, y: 760 } },
 { id: "montaria", name: "Domador de Dragões", func: "Montaria", home: { x: 1180, y: 740 } },
 { id: "ferreiro", name: "Ferreiro Real", func: "Ferreiro", home: { x: 980, y: 770 } },
 { id: "cidadao1", name: "Sentinela", func: "Guarda da Capital", home: { x: 840, y: 380 }, ambient: true },
 { id: "cidadao3", name: "Valquíria", func: "Guardiã", home: { x: 1020, y: 610 }, ambient: true },
 { id: "cidadao5", name: "Mercadora", func: "Feira da Capital", home: { x: 1080, y: 800 }, ambient: true },
 { id: "cidadao8", name: "Caçadora", func: "Guilda", home: { x: 1240, y: 640 }, ambient: true },
];

export function cityZoom(viewW: number): number { return viewW < 480 ? 0.72 : viewW < 760 ? 0.86 : 0.98; }

/* Rota simples em grade (BFS): o herói contorna fonte, pódios e prédios
   em vez de travar andando contra o obstáculo. Roda só no toque. */
function findPath(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
 const CELL = 42, COLS = Math.ceil(CITY_W / CELL), ROWS = Math.ceil(CITY_H / CELL);
 const cx = (i: number) => i * CELL + CELL / 2, cy = (j: number) => j * CELL + CELL / 2;
 const free = (i: number, j: number) => i >= 0 && j >= 0 && i < COLS && j < ROWS && !collides(cx(i), cy(j), 24);
 const nearestFree = (x: number, y: number) => {
  const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
  for (let r = 0; r < 8; r++)
   for (let j = cj - r; j <= cj + r; j++)
    for (let i = ci - r; i <= ci + r; i++)
     if (free(i, j)) return { i, j };
  return { i: ci, j: cj };
 };
 const start = nearestFree(sx, sy), goal = nearestFree(tx, ty);
 const key = (i: number, j: number) => j * COLS + i;
 const prev = new Map<number, number>();
 const seen = new Set<number>([key(start.i, start.j)]);
 const queue = [start];
 while (queue.length) {
  const cur = queue.shift()!;
  if (cur.i === goal.i && cur.j === goal.j) break;
  for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const) {
   const ni = cur.i + di, nj = cur.j + dj;
   if (!free(ni, nj) || seen.has(key(ni, nj))) continue;
   if (di !== 0 && dj !== 0 && (!free(cur.i + di, cur.j) || !free(cur.i, cur.j + dj))) continue;
   seen.add(key(ni, nj)); prev.set(key(ni, nj), key(cur.i, cur.j)); queue.push({ i: ni, j: nj });
  }
 }
 if (!seen.has(key(goal.i, goal.j))) return [{ x: tx, y: ty }];
 const cells: { x: number; y: number }[] = [];
 let k = key(goal.i, goal.j);
 while (k !== key(start.i, start.j)) { cells.push({ x: cx(k % COLS), y: cy(Math.floor(k / COLS)) }); k = prev.get(k)!; }
 cells.reverse();
 if (!collides(tx, ty, 24)) cells.push({ x: tx, y: ty });
 // suaviza: pula pontos com linha de visada livre
 const clear = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const d = Math.hypot(b.x - a.x, b.y - a.y), steps = Math.max(1, Math.ceil(d / 22));
  for (let t = 1; t < steps; t++) if (collides(a.x + (b.x - a.x) * t / steps, a.y + (b.y - a.y) * t / steps, 24)) return false;
  return true;
 };
 const out: { x: number; y: number }[] = [];
 let from = { x: sx, y: sy };
 for (let i = 0; i < cells.length; i++) {
  if (i === cells.length - 1 || !clear(from, cells[i + 1]!)) { out.push(cells[i]!); from = cells[i]!; }
 }
 return out.length ? out : [{ x: tx, y: ty }];
}

function collides(x: number, y: number, r: number): boolean {
 if (x < 50 + r || x > CITY_W - 50 - r || y < 300 || y > CITY_H - 36) return true;
 const dx = x - FOUNTAIN.x, dy = (y - FOUNTAIN.y) * 1.5;
 if (dx * dx + dy * dy < (FOUNTAIN.r + r) * (FOUNTAIN.r + r)) return true;
 if (y > 730 && y < 778 && x > 592 && x < 1088) return true; // bases dos pódios dos deuses
 for (const b of BUILDINGS) {
  const baseY = b.y + b.h;
  if (x > b.x + 14 - r && x < b.x + b.w - 14 + r && y > baseY - 46 - r && y < baseY + 10) return true;
 }
 return false;
}

/* ---------------- Prédios com identidade própria ---------------- */

function ArchedWindow({ x, y, lit, accent }: { x: number; y: number; lit: boolean; accent: string }) {
 return (
  <g>
   {lit && <ellipse cx={x + 13} cy={y + 20} rx="30" ry="34" fill="#ffc93c" opacity="0.16" />}
   <path d={`M${x} ${y + 40} L${x} ${y + 14} Q${x + 13} ${y - 4} ${x + 26} ${y + 14} L${x + 26} ${y + 40} Z`}
    fill={lit ? "#ffd76a" : "#101a2e"} stroke="#0a0618" strokeWidth="2.4" />
   <path d={`M${x + 13} ${y + 2} L${x + 13} ${y + 40} M${x + 1} ${y + 24} L${x + 25} ${y + 24}`} stroke="#5c4306" strokeWidth="2" opacity={lit ? 0.85 : 0.4} />
   <path d={`M${x - 3} ${y + 42} L${x + 29} ${y + 42}`} stroke={accent} strokeWidth="3" opacity="0.8" />
  </g>
 );
}

function Banner({ x, y, color, emblem }: { x: number; y: number; color: string; emblem: string }) {
 return (
  <g className="banner-sway">
   <path d={`M${x} ${y} L${x + 30} ${y} L${x + 30} ${y + 74} L${x + 15} ${y + 58} L${x} ${y + 74} Z`} fill={color} stroke="#c9a227" strokeWidth="2.2" />
   <path d={`M${x + 4} ${y + 4} L${x + 26} ${y + 4} L${x + 26} ${y + 64} L${x + 15} ${y + 51} L${x + 4} ${y + 64} Z`} fill="none" stroke="#ffe9a8" strokeWidth="1.4" opacity="0.75" />
   <text x={x + 15} y={y + 38} textAnchor="middle" fontSize="21" fontWeight="900" fill="#ffe9a8">{emblem}</text>
  </g>
 );
}

const BuildingSvg = memo(function BuildingSvg({ b }: { b: Building }) {
 const windows: ReactNode[] = [];
 const cols = b.kind === "coliseum" ? 0 : 5;
 for (let row = 0; row < 2; row++) {
  for (let col = 0; col < cols; col++) {
   if (row === 1 && col === 2) continue; // porta no centro
   const lit = (row * 5 + col * 2 + b.name.length) % 3 !== 0;
   windows.push(<ArchedWindow key={`${row}-${col}`} x={44 + col * 62} y={118 + row * 62} lit={lit} accent={b.accent} />);
  }
 }
 return (
  <svg viewBox="0 0 380 270" className="h-full w-full" aria-hidden="true" preserveAspectRatio="none">
   <defs>
    <linearGradient id={`wall-${b.id}`} x1="0" y1="0" x2="0.35" y2="1">
     <stop offset="0" stopColor={b.wall} />
     <stop offset="0.55" stopColor={b.wallDark} />
     <stop offset="1" stopColor="#0a0618" />
    </linearGradient>
    <linearGradient id={`roof-${b.id}`} x1="0" y1="0" x2="0" y2="1">
     <stop offset="0" stopColor={b.roof} />
     <stop offset="1" stopColor={b.roofDark} />
    </linearGradient>
    <radialGradient id={`door-${b.id}`} cx="0.5" cy="0.75" r="0.75">
     <stop offset="0" stopColor="#ffe9a8" />
     <stop offset="0.45" stopColor="#b87a1a" />
     <stop offset="1" stopColor="#241203" />
    </radialGradient>
   </defs>

   {/* sombra e degraus */}
   <ellipse cx="196" cy="264" rx="204" ry="17" fill="#000" opacity="0.55" />
   <path d="M96 270 L284 270 L268 254 L112 254 Z" fill="#2c2444" stroke="#0a0618" strokeWidth="2" />
   <path d="M116 256 L264 256 L252 244 L128 244 Z" fill="#3a3058" stroke="#0a0618" strokeWidth="2" />

   {/* parede lateral (profundidade) */}
   <path d="M348 104 L378 82 L378 246 L348 262 Z" fill={b.wallDark} stroke="#0a0618" strokeWidth="3" />
   <path d="M356 140 L370 132 L370 168 L356 174 Z M356 196 L370 190 L370 224 L356 228 Z" fill="#ffd76a" opacity="0.75" />

   {/* corpo principal com pedra */}
   <rect x="22" y="96" width="326" height="166" fill={`url(#wall-${b.id})`} stroke="#0a0618" strokeWidth="3" />
   {Array.from({ length: 6 }, (_, i) => (
    <path key={`stone-${i}`} d={`M22 ${122 + i * 26} L348 ${122 + i * 26}`} stroke="#0a0618" strokeWidth="1.8" opacity="0.4" />
   ))}
   {Array.from({ length: 12 }, (_, i) => (
    <path key={`joint-${i}`} d={`M${48 + i * 26} ${110 + (i % 3) * 26} L${48 + i * 26} ${134 + (i % 3) * 26}`} stroke="#0a0618" strokeWidth="1.6" opacity="0.35" />
   ))}
   {/* colunas e cornija */}
   {[30, 96, 262, 330].map((x) => (
    <g key={x}>
     <rect x={x} y="104" width="13" height="158" fill={b.wallDark} stroke="#0a0618" strokeWidth="2" />
     <rect x={x - 2} y="100" width="17" height="10" fill={b.accent} opacity="0.85" />
     <rect x={x - 2} y="248" width="17" height="12" fill={b.accent} opacity="0.7" />
    </g>
   ))}
   <rect x="16" y="90" width="338" height="13" fill={b.wallDark} stroke="#c9a227" strokeWidth="2" />

   {/* telhado com telhas */}
   <path d="M2 96 L190 26 L378 96 L350 110 L190 50 L30 110 Z" fill={`url(#roof-${b.id})`} stroke="#c9a227" strokeWidth="2.4" />
   {Array.from({ length: 7 }, (_, i) => (
    <path key={`tile-${i}`} d={`M${52 + i * 46} ${88 - Math.abs(i - 3) * -2} L190 ${40 + Math.abs(i - 3) * 4}`} stroke="#0a0618" strokeWidth="2" opacity="0.4" />
   ))}
   <path d="M168 34 L190 14 L212 34 L204 42 L190 30 L176 42 Z" fill={b.accent} stroke="#7a5200" strokeWidth="1.8" />
   <circle cx="190" cy="16" r="6" fill="#ffe9a8" stroke="#c9a227" strokeWidth="2" />

   {/* identidade de cada prédio */}
   {b.kind === "castle" && (
    <g>
     {[52, 296].map((x) => (
      <g key={x}>
       <rect x={x} y="34" width="34" height="76" fill={`url(#wall-${b.id})`} stroke="#0a0618" strokeWidth="2.6" />
       <path d={`M${x - 6} 40 L${x + 17} -4 L${x + 40} 40 Z`} fill={`url(#roof-${b.id})`} stroke="#c9a227" strokeWidth="2" />
       <ArchedWindow x={x + 4} y={52} lit accent={b.accent} />
      </g>
     ))}
     <rect x="156" y="-6" width="68" height="104" fill={`url(#wall-${b.id})`} stroke="#0a0618" strokeWidth="3" />
     <path d="M146 2 L190 -52 L234 2 Z" fill={`url(#roof-${b.id})`} stroke="#c9a227" strokeWidth="2.4" />
     <path d="M190 -52 L190 -78 L218 -70 L190 -60" fill="#7c3aed" stroke="#c9a227" strokeWidth="1.8" />
     <circle cx="190" cy="34" r="21" fill="#0a0618" stroke="#c9a227" strokeWidth="3.4" />
     <circle cx="190" cy="34" r="16" fill="#ffe9a8" />
     <path d="M190 22 L190 34 L200 39" stroke="#3a2700" strokeWidth="3.4" fill="none" strokeLinecap="round" />
     {[0, 90, 180, 270].map((a) => (
      <circle key={a} cx={190 + 13 * Math.sin((a * Math.PI) / 180)} cy={34 - 13 * Math.cos((a * Math.PI) / 180)} r="2" fill="#7a5200" />
     ))}
    </g>
   )}
   {b.kind === "coliseum" && (
    <g>
     {[0, 1].map((row) =>
      Array.from({ length: 6 }, (_, i) => (
       <g key={`${row}-${i}`}>
        <path d={`M${40 + i * 52} ${176 + row * 52} L${40 + i * 52} ${140 + row * 52} Q${58 + i * 52} ${120 + row * 52} ${76 + i * 52} ${140 + row * 52} L${76 + i * 52} ${176 + row * 52} Z`}
         fill={(i + row) % 2 ? "#1c0f16" : "#ffd76a"} opacity={(i + row) % 2 ? 1 : 0.8} stroke="#0a0618" strokeWidth="2.6" />
        <path d={`M${36 + i * 52} ${178 + row * 52} L${80 + i * 52} ${178 + row * 52}`} stroke={b.accent} strokeWidth="3" opacity="0.8" />
       </g>
      )),
     )}
     <path d="M60 78 Q190 30 320 78" stroke="#c9a227" strokeWidth="5" fill="none" opacity="0.85" />
     {[86, 190, 294].map((x) => (
      <g key={x}>
       <path d={`M${x - 7} 86 L${x + 7} 86 L${x + 3} 64 L${x - 3} 64 Z`} fill="#2a1656" stroke="#c9a227" strokeWidth="1.8" />
       <ellipse className="torch-flame" cx={x} cy="54" rx="8" ry="14" fill="#ff8a1a" opacity="0.95" />
       <ellipse cx={x} cy="58" rx="4" ry="8" fill="#ffe9a8" />
      </g>
     ))}
    </g>
   )}
   {b.kind === "temple" && (
    <g>
     <ellipse cx="190" cy="30" rx="66" ry="15" fill="none" stroke={b.accent} strokeWidth="2.6" strokeDasharray="9 7" opacity="0.9" />
     <path d="M190 -58 L214 6 L190 30 L166 6 Z" fill="#38e1ff" stroke="#e0fbff" strokeWidth="2.6" opacity="0.95" />
     <path d="M190 -58 L190 30 M166 6 L214 6" stroke="#e0fbff" strokeWidth="1.8" opacity="0.8" />
     <circle cx="190" cy="-4" r="34" fill="#38e1ff" opacity="0.2" />
     {[110, 262].map((x) => (
      <path key={x} d={`M${x} 78 L${x + 13} 34 L${x + 26} 78 Z`} fill="#7dd3fc" stroke="#e0fbff" strokeWidth="2" opacity="0.9" />
     ))}
    </g>
   )}
   {b.kind === "barracks" && (
    <g>
     {Array.from({ length: 9 }, (_, i) => (
      <rect key={i} x={30 + i * 37} y="72" width="20" height="22" fill={b.wallDark} stroke="#0a0618" strokeWidth="2" />
     ))}
     {[118, 238].map((x) => (
      <g key={x}>
       <path d={`M${x} 128 L${x + 34} 118 L${x + 34} 156 Q${x + 17} 176 ${x} 156 Z`} fill="#22330f" stroke="#c9a227" strokeWidth="2.6" />
       <path d={`M${x + 17} 124 L${x + 17} 164 M${x + 5} 140 L${x + 29} 140`} stroke={b.accent} strokeWidth="3" />
       <circle cx={x + 17} cy="140" r="6" fill="#c9a227" />
      </g>
     ))}
     {[70, 300].map((x) => (
      <g key={x}>
       <path d={`M${x} 240 L${x + 12} 150`} stroke="#8a6a3a" strokeWidth="4.4" strokeLinecap="round" />
       <path d={`M${x + 12} 150 L${x + 20} 122 L${x + 24} 152 Z`} fill="#cfd8f2" stroke="#5a6a8a" strokeWidth="1.6" />
      </g>
     ))}
    </g>
   )}
   {b.kind === "stable" && (
    <g>
     <path d="M120 262 L120 176 L260 176 L260 262" fill="#1c1006" stroke="#c9a227" strokeWidth="3" />
     <path d="M120 176 L260 262 M260 176 L120 262" stroke="#5e4630" strokeWidth="7" opacity="0.9" />
     {[52, 300].map((x) => (
      <g key={x}>
       <ellipse cx={x + 16} cy="248" rx="30" ry="17" fill="#c9a227" stroke="#7a5200" strokeWidth="2.4" />
       <path d={`M${x - 8} 244 Q${x + 16} 232 ${x + 40} 244 M${x - 4} 254 Q${x + 16} 244 ${x + 36} 254`} stroke="#8a6a10" strokeWidth="2.6" fill="none" />
      </g>
     ))}
     <path d="M176 128 Q190 108 204 128 Q204 148 190 150 Q176 148 176 128" fill="none" stroke="#cfd8f2" strokeWidth="6" />
     {[150, 190, 230].map((x) => <circle key={x} cx={x} cy={x === 190 ? 112 : 122} r="3.4" fill="#cfd8f2" />)}
    </g>
   )}
   {b.kind === "forge" && (
    <g>
     <rect x="288" y="6" width="38" height="86" fill="#3a2428" stroke="#0a0618" strokeWidth="3" />
     <rect x="282" y="-2" width="50" height="14" fill="#241014" stroke="#c9a227" strokeWidth="2" />
     {[0, 1, 2].map((i) => (
      <circle key={i} className="smoke-puff" cx={307 + i * 9} cy={-16 - i * 4} r={13 + i * 5} fill="#b9aede" opacity="0.4" style={{ animationDelay: `${i * 1.15}s` }} />
     ))}
     <ellipse cx="307" cy="4" rx="20" ry="7" fill="#ff7a1a" opacity="0.85" />
     <path d="M66 238 L104 238 L112 222 L96 214 L104 202 L70 202 L78 214 L58 222 Z" fill="#2c3448" stroke="#8a9ab8" strokeWidth="2.4" />
     <path d="M252 246 Q268 214 284 246 Q268 232 252 246" fill="#ff7a1a" opacity="0.9" />
     <path d="M260 246 Q268 226 276 246 Q268 236 260 246" fill="#ffe9a8" />
     {[96, 150, 228, 282].map((x, i) => (
      <path key={x} d={`M${x} 262 L${x + 12} ${236 - i * 4} L${x + 22} 262`} stroke="#ff5a00" strokeWidth="3" fill="none" opacity="0.85" />
     ))}
    </g>
   )}

   {windows}
   <Banner x={52} y={104} color={b.roof} emblem={b.emblem} />
   <Banner x={298} y={104} color={b.roof} emblem={b.emblem} />

   {/* porta com luz saindo + lampiões */}
   {b.kind !== "stable" && (
    <g>
     <ellipse cx="190" cy="262" rx="72" ry="13" fill="#ffc93c" opacity="0.22" />
     <path d="M154 262 L154 198 Q190 166 226 198 L226 262 Z" fill={`url(#door-${b.id})`} stroke="#c9a227" strokeWidth="3.4" />
     <path d="M190 178 L190 262" stroke="#3a2700" strokeWidth="3" />
     <path d="M162 216 L218 216 M162 240 L218 240" stroke="#3a2700" strokeWidth="2.4" opacity="0.7" />
     <circle cx="178" cy="230" r="4.6" fill="#ffe9a8" />
     <circle cx="202" cy="230" r="4.6" fill="#ffe9a8" />
     <path d="M140 196 L240 196 L254 178 L126 178 Z" fill={b.roof} stroke="#c9a227" strokeWidth="2.4" />
    </g>
   )}
   {[128, 244].map((x) => (
    <g key={x}>
     <circle cx={x} cy="206" r="21" fill="#ffc93c" opacity="0.2" />
     <rect x={x - 7} y="194" width="14" height="20" rx="3" fill="#ffe9a8" stroke="#7a5200" strokeWidth="2.2" />
     <path d={`M${x - 10} 196 L${x} 184 L${x + 10} 196 Z`} fill={b.roofDark} stroke="#c9a227" strokeWidth="1.8" />
    </g>
   ))}

   {/* placa do nome */}
   <rect x="92" y="126" width="196" height="34" rx="5" fill="#0a0618" stroke="#c9a227" strokeWidth="2.4" opacity="0.94" />
   <rect x="97" y="131" width="186" height="24" rx="3" fill="none" stroke={b.accent} strokeWidth="1.2" opacity="0.7" />
   <text x="190" y="150" textAnchor="middle" fontSize="19" fontWeight="900" fill="#ffe9a8" fontFamily="Georgia, serif" letterSpacing="2.5">{b.name.toUpperCase()}</text>
  </svg>
 );
});

/* ---------------- Chão, praça, céu e props ---------------- */

function Tree({ x, y, hue, blossom }: { x: number; y: number; hue: string; blossom: string }) {
 return (
  <g>
   <ellipse cx={x} cy={y + 12} rx="66" ry="16" fill="#000" opacity="0.5" />
   <path d={`M${x - 10} ${y + 10} Q${x - 5} ${y - 58} ${x - 34} ${y - 104} M${x + 10} ${y + 10} Q${x + 7} ${y - 68} ${x + 38} ${y - 114} M${x} ${y - 38} Q${x + 2} ${y - 92} ${x - 6} ${y - 132}`}
    stroke="#1c1030" strokeWidth="14" fill="none" strokeLinecap="round" />
   <circle cx={x - 42} cy={y - 118} r="44" fill={hue} opacity="0.95" />
   <circle cx={x + 44} cy={y - 126} r="48" fill={hue} opacity="0.95" />
   <circle cx={x} cy={y - 158} r="54" fill={hue} />
   <circle cx={x - 20} cy={y - 176} r="30" fill={blossom} opacity="0.55" />
   <circle cx={x + 30} cy={y - 148} r="24" fill={blossom} opacity="0.45" />
   {Array.from({ length: 9 }, (_, j) => (
    <circle key={j} cx={x - 56 + j * 14} cy={y - 132 + (j % 3) * 26} r="4.2" fill={blossom} opacity="0.95" />
   ))}
   {[x - 30, x + 26].map((lx) => (
    <g key={lx}>
     <path d={`M${lx} ${y - 96} L${lx} ${y - 76}`} stroke="#c9a227" strokeWidth="2" />
     <circle cx={lx} cy={y - 66} r="16" fill="#ffc93c" opacity="0.22" />
     <rect x={lx - 6} y={y - 76} width="12" height="17" rx="3" fill="#ffe9a8" stroke="#7a5200" strokeWidth="1.8" />
    </g>
   ))}
  </g>
 );
}

function Stall({ x, y, c1, c2 }: { x: number; y: number; c1: string; c2: string }) {
 return (
  <g>
   <ellipse cx={x} cy={y + 40} rx="94" ry="16" fill="#000" opacity="0.5" />
   <rect x={x - 72} y={y - 6} width="144" height="46" fill="#2c1c40" stroke="#0a0618" strokeWidth="3" />
   <path d={`M${x - 72} ${y + 12} L${x + 72} ${y + 12}`} stroke="#c9a227" strokeWidth="2.4" opacity="0.7" />
   {Array.from({ length: 6 }, (_, j) => (
    <path key={j} d={`M${x - 88 + j * 30} ${y - 12} L${x - 58 + j * 30} ${y - 12} L${x - 30 + j * 16} ${y - 66} L${x - 46 + j * 16} ${y - 66} Z`}
     fill={j % 2 ? c1 : c2} stroke="#0a0618" strokeWidth="1.6" opacity="0.97" />
   ))}
   <path d={`M${x - 92} ${y - 12} L${x + 92} ${y - 12} L${x + 78} ${y + 2} L${x - 78} ${y + 2} Z`} fill={c1} stroke="#c9a227" strokeWidth="2.2" />
   {Array.from({ length: 6 }, (_, j) => (
    <circle key={`g-${j}`} cx={x - 52 + j * 21} cy={y + 22} r="8.6" fill={["#ffc93c", "#ff5d8f", "#38e1ff", "#a3e635", "#c084fc", "#ff8a5c"][j]} opacity="0.95" />
   ))}
   <rect x={x - 78} y={y - 40} width="9" height="80" fill="#1c1030" />
   <rect x={x + 69} y={y - 40} width="9" height="80" fill="#1c1030" />
   <circle cx={x} cy={y - 74} r="7" fill="#ffe9a8" stroke="#c9a227" strokeWidth="2" />
   <rect x={x - 96} y={y + 16} width="26" height="24" fill="#4a3520" stroke="#0a0618" strokeWidth="2.4" />
   <ellipse cx={x + 88} cy={y + 30} rx="14" ry="17" fill="#5e4630" stroke="#0a0618" strokeWidth="2.4" />
   <path d={`M${x + 75} ${y + 22} L${x + 101} ${y + 22} M${x + 75} ${y + 36} L${x + 101} ${y + 36}`} stroke="#c9a227" strokeWidth="2.2" />
  </g>
 );
}

function Statue({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
 return (
  <g transform={flip ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
   <ellipse cx={x} cy={y + 8} rx="52" ry="13" fill="#000" opacity="0.55" />
   <path d={`M${x - 34} ${y + 6} L${x + 34} ${y + 6} L${x + 26} ${y - 26} L${x - 26} ${y - 26} Z`} fill="#332a52" stroke="#0a0618" strokeWidth="2.6" />
   <rect x={x - 30} y={y - 36} width="60" height="12" fill="#463a6e" stroke="#c9a227" strokeWidth="2" />
   <path d={`M${x - 6} ${y - 36} L${x - 16} ${y - 96} Q${x - 2} ${y - 112} ${x + 16} ${y - 100} L${x + 12} ${y - 36} Z`} fill="#5a4d8a" stroke="#171033" strokeWidth="2.4" />
   <circle cx={x + 2} cy={y - 122} r="15" fill="#6a5ca0" stroke="#171033" strokeWidth="2.4" />
   <path d={`M${x - 13} ${y - 130} Q${x + 2} ${y - 150} ${x + 18} ${y - 128} L${x + 10} ${y - 120} L${x - 6} ${y - 122} Z`} fill="#463a6e" />
   <path d={`M${x + 14} ${y - 98} L${x + 40} ${y - 66}`} stroke="#5a4d8a" strokeWidth="11" strokeLinecap="round" />
   <path d={`M${x + 40} ${y - 66} L${x + 52} ${y - 128}`} stroke="#cfd8f2" strokeWidth="5" strokeLinecap="round" />
   <path d={`M${x + 52} ${y - 128} L${x + 60} ${y - 146} L${x + 56} ${y - 122} Z`} fill="#e8ecf7" />
   <path d={`M${x - 16} ${y - 94} Q${x - 44} ${y - 70} ${x - 34} ${y - 38} L${x - 14} ${y - 40} Z`} fill="#332a52" stroke="#7c3aed" strokeWidth="2" opacity="0.95" />
   <circle cx={x + 2} cy={y - 88} r="6" fill="#c084fc" opacity="0.9" />
  </g>
 );
}

const GroundSvg = memo(function GroundSvg() {
 const lamps = [300, 1380].flatMap((x) => [360, 720].map((y) => ({ x, y })));
 const crystals = [
  { x: 210, y: 430, c: "#a855f7" }, { x: 1470, y: 440, c: "#38e1ff" }, { x: 330, y: 880, c: "#ff5d8f" },
  { x: 1350, y: 890, c: "#a855f7" }, { x: 520, y: 330, c: "#38e1ff" }, { x: 1160, y: 330, c: "#ffc93c" },
  { x: 840, y: 940, c: "#c084fc" },
 ];
 return (
  <svg viewBox={`0 0 ${CITY_W} ${CITY_H}`} className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
   <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
     <stop offset="0" stopColor="#050214" />
     <stop offset="0.55" stopColor="#170b38" />
     <stop offset="1" stopColor="#3d216e" />
    </linearGradient>
    <pattern id="cobble" width="64" height="42" patternUnits="userSpaceOnUse">
     <rect width="64" height="42" fill="#1e1742" />
     <rect x="2" y="2" width="28" height="17" rx="5" fill="#2c2160" stroke="#12082a" strokeWidth="2" />
     <rect x="34" y="2" width="28" height="17" rx="5" fill="#261b52" stroke="#12082a" strokeWidth="2" />
     <rect x="-14" y="23" width="28" height="17" rx="5" fill="#261b52" stroke="#12082a" strokeWidth="2" />
     <rect x="18" y="23" width="28" height="17" rx="5" fill="#2e2266" stroke="#12082a" strokeWidth="2" />
     <rect x="50" y="23" width="28" height="17" rx="5" fill="#241a4d" stroke="#12082a" strokeWidth="2" />
     <circle cx="16" cy="10" r="1.8" fill="#8b5cf6" opacity="0.5" />
     <circle cx="46" cy="31" r="1.8" fill="#c9a227" opacity="0.4" />
    </pattern>
    <pattern id="road-stone" width="72" height="46" patternUnits="userSpaceOnUse">
     <rect width="72" height="46" fill="#33255e" />
     <rect x="3" y="3" width="66" height="40" rx="7" fill="#3d2c6e" stroke="#1c123f" strokeWidth="2.6" />
     <circle cx="36" cy="23" r="3" fill="#5b3a9e" />
    </pattern>
    <radialGradient id="plaza-glow" cx="0.5" cy="0.52" r="0.55">
     <stop offset="0" stopColor="#7c3aed" stopOpacity="0.5" />
     <stop offset="0.6" stopColor="#2a1a63" stopOpacity="0.35" />
     <stop offset="1" stopColor="#12082a" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="moon-glow" cx="0.5" cy="0.5" r="0.5">
     <stop offset="0" stopColor="#f5efff" stopOpacity="0.85" />
     <stop offset="0.4" stopColor="#c4b5fd" stopOpacity="0.35" />
     <stop offset="1" stopColor="#c4b5fd" stopOpacity="0" />
    </radialGradient>
   </defs>

   {/* céu: aurora, lua, nuvens, ilhas flutuantes */}
   <rect width={CITY_W} height="290" fill="url(#sky)" />
   <path d="M-40 120 Q420 30 840 96 Q1260 160 1720 60 L1720 0 L-40 0 Z" fill="#2dd4bf" opacity="0.13" />
   <path d="M-40 160 Q500 70 900 130 Q1300 190 1720 104 L1720 40 Q1200 130 760 76 Q360 30 -40 90 Z" fill="#a855f7" opacity="0.16" />
   {Array.from({ length: 26 }, (_, i) => (
    <circle key={`star-${i}`} cx={(i * 173 + 40) % CITY_W} cy={(i * 61) % 230 + 10} r={i % 5 === 0 ? 2.8 : 1.6} fill={i % 4 === 0 ? "#ffe9a8" : "#e9d5ff"} opacity="0.9" />
   ))}
   <circle cx="1470" cy="84" r="118" fill="#ff2a4a" opacity="0.22" />
   <circle cx="1470" cy="84" r="104" fill="url(#moon-glow)" />
   <circle cx="1470" cy="84" r="46" fill="#e8455e" />
   <circle cx="1452" cy="70" r="9" fill="#c22a44" />
   <circle cx="1486" cy="98" r="6.4" fill="#c22a44" />
   <circle cx="1452" cy="70" r="9" fill="#d8cff2" />
   <circle cx="1486" cy="98" r="6.4" fill="#d8cff2" />
   <circle cx="1462" cy="102" r="4.6" fill="#d8cff2" />
   {[{ x: 300, y: 66, s: 1 }, { x: 760, y: 44, s: 0.75 }, { x: 1120, y: 88, s: 0.9 }].map((c, i) => (
    <g key={i} opacity="0.5">
     <ellipse cx={c.x} cy={c.y} rx={92 * c.s} ry={19 * c.s} fill="#4a3a8f" />
     <ellipse cx={c.x + 44 * c.s} cy={c.y - 13 * c.s} rx={54 * c.s} ry={16 * c.s} fill="#5b3a9e" />
    </g>
   ))}
   {[{ x: 210, y: 128 }, { x: 1240, y: 150 }].map((isl, i) => (
    <g key={i}>
     <path d={`M${isl.x - 74} ${isl.y} L${isl.x + 74} ${isl.y} L${isl.x + 26} ${isl.y + 52} L${isl.x - 18} ${isl.y + 62} Z`} fill="#241a4d" stroke="#4a3a8f" strokeWidth="2.4" />
     <ellipse cx={isl.x} cy={isl.y} rx="76" ry="14" fill="#1e3a2f" />
     <path d={`M${isl.x - 12} ${isl.y} L${isl.x - 4} ${isl.y - 44} L${isl.x + 8} ${isl.y} Z`} fill="#2e2160" stroke="#8b5cf6" strokeWidth="2" />
     <circle cx={isl.x - 2} cy={isl.y - 30} r="4.4" fill="#ffc93c" />
     <path d={`M${isl.x + 34} ${isl.y + 6} Q${isl.x + 40} ${isl.y + 54} ${isl.x + 34} ${isl.y + 92}`} stroke="#38e1ff" strokeWidth="5" fill="none" opacity="0.55" strokeLinecap="round" />
    </g>
   ))}

   {/* torii sombrio e torres góticas ao fundo (prévia premium aprovada) */}
   <g opacity="0.9">
    <path d="M1180 150 Q1260 132 1340 150 L1332 166 Q1260 152 1188 166 Z" fill="#12082a" />
    <rect x="1206" y="158" width="13" height="118" fill="#12082a" />
    <rect x="1302" y="158" width="13" height="118" fill="#12082a" />
    <rect x="1196" y="196" width="128" height="10" fill="#12082a" />
    {[300, 520, 1080, 1420].map((x, i) => (
     <g key={x}>
      <path d={`M${x - 34} 282 L${x - 20} ${150 - i * 14} L${x} ${66 - i * 10} L${x + 20} ${150 - i * 14} L${x + 34} 282 Z`} fill="#0d0620" />
      <rect x={x - 4} y={120 - i * 10} width="8" height="15" rx="4" fill="#ffb020" opacity="0.9" />
      <rect x={x - 4} y={176 - i * 8} width="8" height="13" rx="4" fill="#c084fc" opacity="0.85" />
     </g>
    ))}
   </g>

   {/* muralha e castelo distantes */}
   <path d="M0 290 L0 218 L120 218 L120 196 L170 196 L170 218 L430 218 L430 188 L500 188 L500 218 L1180 218 L1180 188 L1250 188 L1250 218 L1510 218 L1510 196 L1560 196 L1560 218 L1680 218 L1680 290 Z" fill="#12082a" />
   {Array.from({ length: 26 }, (_, i) => (
    <rect key={i} x={34 + i * 64} y={228 + (i % 2) * 16} width="9" height="13" rx="4" fill="#ffc93c" opacity={i % 3 === 0 ? 0.35 : 0.9} />
   ))}
   <g opacity="0.92">
    <rect x="790" y="96" width="100" height="128" fill="#1c123f" />
    <path d="M780 104 L840 34 L900 104 Z" fill="#2a1656" />
    <rect x="738" y="140" width="46" height="84" fill="#170e33" />
    <path d="M730 146 L761 96 L792 146 Z" fill="#241145" />
    <rect x="896" y="140" width="46" height="84" fill="#170e33" />
    <path d="M888 146 L919 96 L950 146 Z" fill="#241145" />
    <circle cx="840" cy="140" r="13" fill="#ffe9a8" opacity="0.9" />
    {[812, 840, 868].map((x) => <rect key={x} x={x - 5} y="176" width="10" height="17" rx="5" fill="#ffc93c" opacity="0.9" />)}
   </g>
   <path d="M0 290 Q420 262 840 282 Q1260 302 1680 276 L1680 320 L0 320 Z" fill="#170e33" />

   {/* chão de pedra */}
   <rect y="282" width={CITY_W} height={CITY_H - 282} fill="url(#cobble)" />
   <rect width={CITY_W} height={CITY_H} fill="url(#plaza-glow)" />

   {/* jardins laterais */}
   {[{ x: 60, y: 356, w: 330, h: 150 }, { x: 1290, y: 356, w: 330, h: 150 }, { x: 60, y: 830, w: 330, h: 160 }, { x: 1290, y: 830, w: 330, h: 160 }].map((g, i) => (
    <g key={i}>
     <rect x={g.x} y={g.y} width={g.w} height={g.h} rx="26" fill="#12291e" stroke="#2e5e3a" strokeWidth="4" opacity="0.96" />
     <rect x={g.x + 14} y={g.y + 14} width={g.w - 28} height={g.h - 28} rx="18" fill="#173626" opacity="0.9" />
     {Array.from({ length: 6 }, (_, j) => (
      <circle key={j} cx={g.x + 34 + ((j * 71) % (g.w - 68))} cy={g.y + 30 + ((j * 43) % (g.h - 60))} r="4.6"
       fill={["#ff5d8f", "#c084fc", "#ffc93c", "#38e1ff"][j % 4]} opacity="0.95" />
     ))}
     {Array.from({ length: 8 }, (_, j) => (
      <circle key={`h-${j}`} cx={g.x + 18 + j * ((g.w - 36) / 7)} cy={g.y + 6} r="15" fill="#1e4a2e" stroke="#2e7a44" strokeWidth="2.4" />
     ))}
    </g>
   ))}

   {/* ruas em cruz com meio-fio */}
   <rect x="728" y="282" width="224" height={CITY_H - 282} fill="url(#road-stone)" />
   <rect y="462" width={CITY_W} height="166" fill="url(#road-stone)" />
   <path d="M728 282 L728 1050 M952 282 L952 1050 M0 462 L1680 462 M0 628 L1680 628" stroke="#c9a227" strokeWidth="5" opacity="0.65" />
   <path d="M840 282 L840 1050 M0 545 L1680 545" stroke="#ffe9a8" strokeWidth="4" strokeDasharray="30 26" opacity="0.4" />
   {[360, 720].map((y) => (
    <g key={y}>
     <circle cx="840" cy={y} r="34" fill="#2e2160" stroke="#c9a227" strokeWidth="3.4" />
     <path d={`M840 ${y - 24} L848 ${y - 6} L866 ${y} L848 ${y + 6} L840 ${y + 24} L832 ${y + 6} L814 ${y} L832 ${y - 6} Z`} fill="#ffc93c" opacity="0.9" />
    </g>
   ))}

   {/* praça central de mosaico */}
   <ellipse cx={FOUNTAIN.x} cy={FOUNTAIN.y} rx="348" ry="216" fill="#2a1c56" stroke="#8b5cf6" strokeWidth="6" />
   <ellipse cx={FOUNTAIN.x} cy={FOUNTAIN.y} rx="318" ry="194" fill="none" stroke="#c9a227" strokeWidth="3" opacity="0.85" />
   <ellipse cx={FOUNTAIN.x} cy={FOUNTAIN.y} rx="272" ry="164" fill="#241a4d" stroke="#5b3a9e" strokeWidth="4" />
   <ellipse cx={FOUNTAIN.x} cy={FOUNTAIN.y} rx="214" ry="128" fill="none" stroke="#c9a227" strokeWidth="3" strokeDasharray="16 12" opacity="0.85" />
   <ellipse cx={FOUNTAIN.x} cy={FOUNTAIN.y} rx="168" ry="100" fill="#1c123f" stroke="#4a3a8f" strokeWidth="4" />
   {Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const x1 = FOUNTAIN.x + Math.cos(a) * 238, y1 = FOUNTAIN.y + Math.sin(a) * 145;
    const x2 = FOUNTAIN.x + Math.cos(a) * 292, y2 = FOUNTAIN.y + Math.sin(a) * 178;
    return <path key={i} d={`M${x1} ${y1} L${x2} ${y2}`} stroke={i % 2 ? "#7c3aed" : "#c9a227"} strokeWidth="3.4" opacity="0.75" />;
   })}
   {Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <circle key={`rune-${i}`} cx={FOUNTAIN.x + Math.cos(a) * 190} cy={FOUNTAIN.y + Math.sin(a) * 114} r="5.4" fill="#38e1ff" opacity="0.85" />;
   })}

   <Statue x={486} y={486} />
   <Statue x={1194} y={486} flip />
   {lamps.map((l, i) => (
    <g key={i}>
     <ellipse cx={l.x} cy={l.y + 10} rx="72" ry="19" fill="#ffc93c" opacity="0.13" />
     <rect x={l.x - 3.6} y={l.y - 82} width="7.2" height="90" fill="#14101e" />
     <circle cx={l.x} cy={l.y - 92} r="26" fill="#ffc93c" opacity="0.2" />
     <rect x={l.x - 9} y={l.y - 104} width="18" height="24" rx="4" fill="#ffe9a8" stroke="#7a5200" strokeWidth="2.4" />
    </g>
   ))}
   <Tree x={470} y={452} hue="#2a1656" blossom="#c084fc" />
   <Tree x={1210} y={452} hue="#123a3a" blossom="#38e1ff" />
   <Tree x={470} y={880} hue="#33165e" blossom="#ff5d8f" />
   <Tree x={1210} y={880} hue="#1e3a2f" blossom="#a3e635" />
   <Stall x={560} y={700} c1="#7a2a4a" c2="#ffe9a8" />
   <Stall x={1040} y={700} c1="#2a4a7a" c2="#bfefff" />
   {crystals.slice(0, 4).map((c, i) => (
    <g key={i}>
     <ellipse cx={c.x} cy={c.y + 10} rx="54" ry="15" fill={c.c} opacity="0.16" />
     <path d={`M${c.x - 26} ${c.y + 10} L${c.x - 10} ${c.y - 66} L${c.x + 6} ${c.y + 10} Z`} fill={c.c} stroke="#ffffff" strokeWidth="2" opacity="0.92" />
     <path d={`M${c.x} ${c.y + 10} L${c.x + 18} ${c.y - 48} L${c.x + 32} ${c.y + 10} Z`} fill={c.c} stroke="#ffffff" strokeWidth="2" opacity="0.75" />
    </g>
   ))}
  </svg>
 );
});

const Fountain = memo(function Fountain() {
 return (
  <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
   <ellipse cx="160" cy="196" rx="154" ry="40" fill="#000" opacity="0.5" />
   <ellipse cx="160" cy="182" rx="150" ry="44" fill="#241a4d" stroke="#8b5cf6" strokeWidth="6" />
   <ellipse cx="160" cy="172" rx="136" ry="38" fill="#33255e" stroke="#c9a227" strokeWidth="3" />
   <ellipse cx="160" cy="164" rx="112" ry="29" fill="#1d6ea8" />
   <ellipse cx="160" cy="160" rx="92" ry="23" fill="#2a9ad8" opacity="0.85" />
   {[0, 1].map((i) => (
    <ellipse key={i} className="fountain-ripple" cx="160" cy="164" rx={52 + i * 30} ry={14 + i * 8} fill="none" stroke="#bfefff" strokeWidth="2.6" opacity="0.65" style={{ animationDelay: `${i * 1.3}s` }} />
   ))}
   {Array.from({ length: 6 }, (_, i) => (
    <path key={i} className="water-arc" d={`M160 52 Q${104 + i * 22} ${88 + (i % 3) * 10} ${64 + i * 38} 162`}
     stroke="#7dd3fc" strokeWidth="4.2" fill="none" opacity="0.85" strokeLinecap="round" style={{ animationDelay: `${i * 0.16}s` }} />
   ))}
   <path d="M138 172 L146 96 L174 96 L182 172 Z" fill="#33255e" stroke="#0a0618" strokeWidth="3" />
   <ellipse cx="160" cy="98" rx="58" ry="16" fill="#241a4d" stroke="#c9a227" strokeWidth="3.6" />
   <ellipse cx="160" cy="94" rx="46" ry="12" fill="#1d6ea8" />
   <circle cx="160" cy="44" r="40" fill="#a855f7" opacity="0.25" />
   <path d="M160 14 L180 58 L160 76 L140 58 Z" fill="#c084fc" stroke="#f5efff" strokeWidth="2.8" />
   <path d="M160 14 L160 76 M140 58 L180 58" stroke="#f5efff" strokeWidth="1.8" opacity="0.85" />
  </svg>
 );
});

/* ---------------- Pódios dos Deuses (Top 1/2/3 da Capital) ---------------- */

export interface PodiumEntry { name: string; title: string; fame: number; you?: boolean; img?: string; imgPos?: string }
const PODIUM_GODS: { name: string; title: string; fame: number; kind: "celestial" | "atirador" | "reis"; img: string; imgPos: string }[] = [
 { name: "Dante, o Caído", title: "Rei Celestial", fame: 3400, kind: "celestial", img: reiDemonio, imgPos: "50% 16%" },
 { name: "Yuna Celestial", title: "Atirador Lendário", fame: 2750, kind: "atirador", img: sylphPrateada, imgPos: "50% 10%" },
 { name: "Ragnar Negro", title: "Rei dos Reis", fame: 2200, kind: "reis", img: ragnarNegro, imgPos: "50% 8%" },
];

const Podiums = memo(function Podiums({ heroFame, heroFc, heroImg }: { heroFame: number; heroFc: number; heroImg?: string }) {
 const ranking: (PodiumEntry & { kind: "celestial" | "atirador" | "reis" })[] = [
  ...PODIUM_GODS.map((g) => ({ ...g })),
  { name: "Nayton (você)", title: "", fame: heroFame, you: true, kind: "celestial" as const, img: heroImg, imgPos: "58% 18%" },
 ].sort((a, b) => b.fame - a.fame);
 const top3 = ranking.slice(0, 3);
 const yourRank = ranking.findIndex((r) => r.you) + 1;
 const slots = [
  { entry: top3[1]!, top: 2, x: 592, statueH: 178, baseH: 42 },
  { entry: top3[0]!, top: 1, x: 762, statueH: 218, baseH: 64 },
  { entry: top3[2]!, top: 3, x: 932, statueH: 162, baseH: 34 },
 ];
 const titles = ["Rei Celestial", "Atirador Lendário", "Rei dos Reis"];
 return (
  <>
   {slots.map(({ entry, top, x, statueH, baseH }) => {
    const glow = top === 1 ? "#ffc93c" : top === 2 ? "#38e1ff" : "#c084fc";
    return (
     <div key={top} className="absolute" style={{ left: x + 8, top: 758 - statueH - baseH, width: 140, zIndex: 806 }}
      role="img" aria-label={`Pódio Top ${top}: ${entry.name}, título ${titles[top - 1]}, fama ${entry.fame.toLocaleString("pt-BR")}${entry.you ? ". É você no pódio!" : ""}`}>
      {/* Imagem do personagem do Top, em moldura de estátua sombria */}
      <div className={`relative overflow-hidden ${entry.you ? "fame-glow" : ""}`}
       style={{ height: statueH, border: `3px solid ${glow}`, borderRadius: "999px 999px 10px 10px",
        boxShadow: `0 0 26px ${glow}66, inset 0 0 0 2px rgba(0,0,0,.8), 0 14px 26px rgba(0,0,0,.7)`, background: "#0a0618" }}>
       {entry.img ? (
        <img src={entry.img} alt={`Imagem de ${entry.name}, Top ${top} da Capital`} draggable={false}
         className="h-full w-full object-cover" style={{ objectPosition: entry.imgPos ?? "50% 15%" }} />
       ) : null}
       <div className="pointer-events-none absolute inset-0" aria-hidden="true"
        style={{ background: "linear-gradient(180deg, transparent 55%, rgba(5,2,16,.88) 100%)" }} />
       {top === 1 && <span className="absolute left-1/2 top-1.5 -translate-x-1/2 text-[22px]" aria-hidden="true" style={{ filter: "drop-shadow(0 2px 6px #000)" }}>♛</span>}
      </div>
      <div className="relative mx-auto -mt-3 w-[134px] border-2 text-center"
       style={{ height: baseH + 34, borderColor: glow, background: "linear-gradient(180deg,#2e2160,#0a0618 70%)", boxShadow: `0 0 18px ${glow}44` }}>
       <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-px text-[12px] font-black uppercase tracking-wider"
        style={{ color: "#0a0618", background: glow, borderColor: "#ffe9a8" }}>Top {top}</span>
       <p className="truncate px-1 pt-3.5 text-[14px] font-black leading-tight" style={{ color: entry.you ? "#a7f3c4" : "#ffffff", textShadow: "0 2px 4px #000" }}>
        {entry.name}
       </p>
       <p className="px-0.5 text-[9.5px] font-black uppercase leading-tight tracking-tight" style={{ color: glow, textShadow: "0 2px 4px #000" }}>
        {titles[top - 1]}
       </p>
       <p className="text-[10px] font-bold text-[#c4b5fd]">Fama {entry.fame.toLocaleString("pt-BR")}</p>
      </div>
     </div>
    );
   })}
   <span className="sr-only" role="status">Seu lugar no ranking da Capital: posição {yourRank}, fama {heroFame.toLocaleString("pt-BR")}, FC {heroFc.toLocaleString("pt-BR")}</span>
  </>
 );
});

interface NpcState { x: number; y: number; tx: number; ty: number; wait: number; facing: 1 | -1; moving: boolean }

export interface HeroTitle { text: string; color: string }

export function CityMap({ renderHero, renderSylph, renderNpc, onTalk, dialogOpen, heroName, heroTitle, heroLevel, heroFame, heroFc, heroImg }: {
 renderHero: (pose: Pose, facing: 1 | -1) => ReactNode;
 renderSylph: (pose: Pose, facing: 1 | -1) => ReactNode;
 renderNpc: (id: string, pose: Pose, facing: 1 | -1) => ReactNode;
 onTalk: (id: string) => void;
 dialogOpen: boolean;
 heroName?: string;
 heroTitle?: HeroTitle | null;
 heroLevel?: number;
 heroFame?: number;
 heroFc?: number;
 heroImg?: string;
}) {
 const viewRef = useRef<HTMLDivElement | null>(null);
 const worldRef = useRef<HTMLDivElement | null>(null);
 const heroRef = useRef<HTMLDivElement | null>(null);
 const sylphRef = useRef<HTMLDivElement | null>(null);
 const markerRef = useRef<HTMLDivElement | null>(null);
 const miniDotRef = useRef<HTMLSpanElement | null>(null);
 const npcEls = useRef(new Map<string, HTMLDivElement>());
 const pos = useRef({ x: 540, y: 902 });
 const cam = useRef({ x: 0, y: 0, init: false });
 const target = useRef<{ x: number; y: number } | null>(null);
 const path = useRef<{ x: number; y: number }[]>([]);
 const viewSize = useRef({ w: 0, h: 0 });
 const stuck = useRef({ x: 0, y: 0, t: 0 });
 const pendingNpc = useRef<string | null>(null);
 const keys = useRef(new Set<string>());
 const sylphPos = useRef({ x: 400, y: 838 });
 const npcState = useRef(new Map<string, NpcState>(
  CITY_NPCS.map((n) => [n.id, { x: n.home.x, y: n.home.y, tx: n.home.x, ty: n.home.y, wait: Math.random() * 2.4, facing: 1 as const, moving: false }]),
 ));
 const [heroPose, setHeroPose] = useState<{ moving: boolean; facing: 1 | -1 }>({ moving: false, facing: 1 });
 const [npcPoses, setNpcPoses] = useState<Record<string, { moving: boolean; facing: 1 | -1 }>>({});
 const [nearNpc, setNearNpc] = useState<CityNpc | null>(null);
 const stateRef = useRef({ moving: false, facing: 1 as 1 | -1, poseFacing: 1 as 1 | -1, near: "" });
 const dialogRef = useRef(dialogOpen);
 dialogRef.current = dialogOpen;
 const onTalkRef = useRef(onTalk);
 onTalkRef.current = onTalk;

 useEffect(() => {
  let raf = 0;
  let last = performance.now();
  const ro = viewRef.current ? new ResizeObserver(() => {
   if (viewRef.current) viewSize.current = { w: viewRef.current.clientWidth, h: viewRef.current.clientHeight };
  }) : null;
  if (viewRef.current && ro) ro.observe(viewRef.current);
  const loop = (now: number) => {
   raf = requestAnimationFrame(loop);
   const dt = Math.min(0.05, (now - last) / 1000);
   last = now;
   const view = viewRef.current;
   if (!view) return;
   if (!viewSize.current.w) viewSize.current = { w: view.clientWidth, h: view.clientHeight };
   const vw = viewSize.current.w, vh = viewSize.current.h;

   /* --- movimento do herói --- */
   let vx = 0, vy = 0;
   const k = keys.current;
   if (k.has("arrowleft") || k.has("a")) vx -= 1;
   if (k.has("arrowright") || k.has("d")) vx += 1;
   if (k.has("arrowup") || k.has("w")) vy -= 1;
   if (k.has("arrowdown") || k.has("s")) vy += 1;
   if (vx !== 0 || vy !== 0) { target.current = null; path.current = []; pendingNpc.current = null; }
   else if (path.current.length) {
    const wp = path.current[0]!;
    const dx = wp.x - pos.current.x;
    const dy = wp.y - pos.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) {
     path.current.shift();
     if (!path.current.length) {
      target.current = null;
      if (pendingNpc.current) {
       const id = pendingNpc.current;
       pendingNpc.current = null;
       onTalkRef.current(id);
      }
     }
    } else { vx = dx / dist; vy = dy / dist; }
   }
   const speed = 385;
   const moving = (vx !== 0 || vy !== 0) && !dialogRef.current;
   if (moving) {
    const len = Math.hypot(vx, vy) || 1;
    const nx = pos.current.x + (vx / len) * speed * dt;
    const ny = pos.current.y + (vy / len) * speed * dt * 0.82;
    if (!collides(nx, pos.current.y, 30)) pos.current.x = nx;
    if (!collides(pos.current.x, ny, 30)) pos.current.y = ny;
    if (vx !== 0) stateRef.current.facing = vx > 0 ? 1 : -1;
   }
   if (moving && path.current.length) {
    stuck.current.t += dt;
    if (stuck.current.t > 0.7) {
     if (Math.hypot(pos.current.x - stuck.current.x, pos.current.y - stuck.current.y) < 8) path.current.shift();
     stuck.current = { x: pos.current.x, y: pos.current.y, t: 0 };
    }
   } else stuck.current = { x: pos.current.x, y: pos.current.y, t: 0 };
   // setState só quando muda de verdade (antes: re-render da cidade a 60fps)
   if (stateRef.current.moving !== moving || stateRef.current.poseFacing !== stateRef.current.facing) {
    stateRef.current.moving = moving;
    stateRef.current.poseFacing = stateRef.current.facing;
    setHeroPose({ moving, facing: stateRef.current.facing });
   }

   /* --- NPCs andando pela cidade --- */
   let posesChanged = false;
   const nextPoses: Record<string, { moving: boolean; facing: 1 | -1 }> = {};
   for (const npc of CITY_NPCS) {
    const st = npcState.current.get(npc.id)!;
    const dx = st.tx - st.x, dy = st.ty - st.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) {
     st.moving = false;
     st.wait -= dt;
     if (st.wait <= 0) {
      st.wait = 1.6 + Math.random() * 3.4;
      for (let tries = 0; tries < 8; tries++) {
       const tx = npc.home.x + (Math.random() - 0.5) * 460;
       const ty = npc.home.y + (Math.random() - 0.5) * 280;
       if (!collides(tx, ty, 24)) { st.tx = tx; st.ty = ty; break; }
      }
     }
    } else {
     st.moving = true;
     const sp = npc.ambient ? 74 : 58;
     const nx = st.x + (dx / dist) * sp * dt;
     const ny = st.y + (dy / dist) * sp * dt * 0.82;
     if (!collides(nx, st.y, 24)) st.x = nx;
     if (!collides(st.x, ny, 24)) st.y = ny;
     if (Math.abs(dx) > 6) st.facing = dx > 0 ? 1 : -1;
    }
    const el = npcEls.current.get(npc.id);
    if (el) {
     const scale = 0.66 + (st.y / CITY_H) * 0.44;
     el.style.transform = `translate(${st.x - 52}px, ${st.y - 126 * scale}px) scale(${scale})`;
     el.style.zIndex = String(Math.round(st.y));
    }
    nextPoses[npc.id] = { moving: st.moving, facing: st.facing };
    const prev = npcPoses[npc.id];
    if (!prev || prev.moving !== st.moving || prev.facing !== st.facing) posesChanged = true;
   }
   if (posesChanged) setNpcPoses(nextPoses);

   /* --- proximidade de NPC --- */
   let nearest: CityNpc | null = null;
   let nearestDist = 175;
   for (const npc of CITY_NPCS) {
    if (npc.ambient) continue;
    const st = npcState.current.get(npc.id)!;
    const d = Math.hypot(st.x - pos.current.x, (st.y - pos.current.y) * 1.3);
    if (d < nearestDist) { nearestDist = d; nearest = npc; }
   }
   const nearId = nearest?.id ?? "";
   if (stateRef.current.near !== nearId) {
    stateRef.current.near = nearId;
    setNearNpc(nearest);
   }

   /* --- câmera + transformações: zoom responsivo e perseguição suave --- */
   const zoom = cityZoom(vw);
   const viewW = vw / zoom, viewH = vh / zoom;
   const targetCamX = Math.max(0, Math.min(CITY_W - viewW, pos.current.x - viewW / 2));
   const targetCamY = Math.max(0, Math.min(CITY_H - viewH, pos.current.y - viewH * 0.62));
   if (!cam.current.init) { cam.current = { x: targetCamX, y: targetCamY, init: true }; }
   const ease = Math.min(1, dt * 4.6);
   cam.current.x += (targetCamX - cam.current.x) * ease;
   cam.current.y += (targetCamY - cam.current.y) * ease;
   const camX = cam.current.x, camY = cam.current.y;
   if (worldRef.current) worldRef.current.style.transform = `scale(${zoom}) translate(${-camX}px, ${-camY}px)`;
   const heroScale = 0.6 + (pos.current.y / CITY_H) * 0.34;
   if (heroRef.current) {
    heroRef.current.style.transform = `translate(${pos.current.x - 105}px, ${pos.current.y - 160 * heroScale}px) scale(${heroScale})`;
    heroRef.current.style.zIndex = String(Math.round(pos.current.y) + 2);
   }
   const sylphTarget = { x: pos.current.x - 150 * stateRef.current.facing, y: pos.current.y - 66 };
   sylphPos.current.x += (sylphTarget.x - sylphPos.current.x) * Math.min(1, dt * 3.2);
   sylphPos.current.y += (sylphTarget.y - sylphPos.current.y) * Math.min(1, dt * 3.2);
   if (sylphRef.current) {
    const ss = 0.7 + (sylphPos.current.y / CITY_H) * 0.4;
    sylphRef.current.style.transform = `translate(${sylphPos.current.x - 52}px, ${sylphPos.current.y - 126 * ss}px) scale(${ss})`;
    sylphRef.current.style.zIndex = String(Math.round(sylphPos.current.y) + 3);
   }
   if (markerRef.current) {
    if (target.current) {
     markerRef.current.style.opacity = "1";
     markerRef.current.style.transform = `translate(${target.current.x - 26}px, ${target.current.y - 14}px)`;
    } else markerRef.current.style.opacity = "0";
   }
   if (miniDotRef.current) {
    miniDotRef.current.style.left = `${(pos.current.x / CITY_W) * 100}%`;
    miniDotRef.current.style.top = `${(pos.current.y / CITY_H) * 100}%`;
   }
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 const walkTo = (wx: number, wy: number, npcId?: string) => {
  const clampedY = Math.max(315, Math.min(CITY_H - 40, wy));
  const clampedX = Math.max(70, Math.min(CITY_W - 70, wx));
  target.current = { x: clampedX, y: clampedY };
  path.current = findPath(pos.current.x, pos.current.y, clampedX, clampedY);
  stuck.current = { x: pos.current.x, y: pos.current.y, t: 0 };
  pendingNpc.current = npcId ?? null;
 };

 const onGroundPointer = (e: React.PointerEvent<HTMLDivElement>) => {
  const view = viewRef.current;
  if (!view) return;
  const rect = view.getBoundingClientRect();
  const vw = view.clientWidth, vh = view.clientHeight;
  const zoom = cityZoom(vw);
  const camX = cam.current.x, camY = cam.current.y;
  const wx = (e.clientX - rect.left) / zoom + camX;
  const wy = (e.clientY - rect.top) / zoom + camY;
  let tapped: CityNpc | null = null;
  let tappedDist = 130;
  for (const npc of CITY_NPCS) {
   const st = npcState.current.get(npc.id)!;
   const d = Math.hypot(st.x - wx, (st.y - 60 - wy) * 1.2);
   if (d < tappedDist) { tappedDist = d; tapped = npc; }
  }
  if (tapped) {
   const st = npcState.current.get(tapped.id)!;
   if (tapped.ambient) walkTo(st.x + (pos.current.x < st.x ? -90 : 90), st.y + 26);
   else walkTo(st.x + (pos.current.x < st.x ? -105 : 105), st.y + 30, tapped.id);
  } else walkTo(wx, wy);
 };

 return (
  <div
   ref={viewRef}
   className="relative h-full w-full touch-none select-none overflow-hidden outline-none"
   role="application"
   aria-label="Capital Sombria explorável: toque no chão para andar, aproxime-se dos NPCs para conversar"
   tabIndex={0}
   onPointerDown={onGroundPointer}
   onKeyDown={(e) => { keys.current.add(e.key.toLowerCase()); if (e.key.startsWith("Arrow")) e.preventDefault(); }}
   onKeyUp={(e) => keys.current.delete(e.key.toLowerCase())}
   onBlur={() => keys.current.clear()}
  >
   <div ref={worldRef} className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ width: CITY_W, height: CITY_H }}>
    <GroundSvg />
    {BUILDINGS.map((b) => (
     <div key={b.id} className="absolute" style={{ left: b.x, top: b.y, width: b.w, height: b.h, zIndex: Math.round(b.y + b.h) }} aria-hidden="true">
      <BuildingSvg b={b} />
     </div>
    ))}
    <div className="absolute" style={{ left: FOUNTAIN.x - 160, top: FOUNTAIN.y - 168, width: 320, height: 240, zIndex: Math.round(FOUNTAIN.y) + 40 }} aria-hidden="true">
     <Fountain />
    </div>
    {/* pódios dos deuses Top 1/2/3 no centro da cidade */}
    <Podiums heroFame={heroFame ?? 0} heroFc={heroFc ?? 0} heroImg={heroImg} />
    {/* sylph acompanhando */}
    <div ref={sylphRef} className="pointer-events-none absolute left-0 top-0 h-[126px] w-[104px] origin-bottom" aria-hidden="true">
     {renderSylph(heroPose.moving ? "walk" : "idle", heroPose.facing)}
    </div>
    {/* Nero montado, com título e nome acima da cabeça */}
    <div ref={heroRef} className="pointer-events-none absolute left-0 top-0 h-[160px] w-[210px] origin-bottom">
     <span className="pointer-events-none absolute -top-12 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-center">
      {heroTitle && (
       <span className="title-plate mb-0.5 block rounded-full border px-2 py-px text-[11px] font-black uppercase tracking-wide"
        style={{ color: heroTitle.color, borderColor: heroTitle.color, background: "rgba(5,2,16,0.78)", textShadow: `0 0 10px ${heroTitle.color}, 0 2px 4px #000`, boxShadow: `0 0 14px ${heroTitle.color}66, inset 0 0 10px ${heroTitle.color}33` }}>
        ✦ {heroTitle.text} ✦
       </span>
      )}
      <span className="block text-[15px] font-black leading-tight text-[#ffe9a8]" style={{ textShadow: "0 2px 6px #000, 0 0 14px rgba(255,201,60,0.8)" }}>
       {heroName ?? "Nero · Nayton"}{heroLevel ? <span className="text-[11px] text-white"> · Nv {heroLevel}</span> : null}
      </span>
     </span>
     {renderHero(heroPose.moving ? "walk" : "idle", heroPose.facing)}
    </div>
   </div>

   {/* vinheta cinematográfica */}
   <div className="pointer-events-none absolute inset-0 z-[15]" aria-hidden="true"
    style={{ background: "radial-gradient(ellipse 92% 88% at 50% 46%, transparent 72%, rgba(3,0,12,0.4) 100%)" }} />

   {/* minimapa */}
   <div className="pointer-events-none absolute right-2 top-2 z-20 h-[58px] w-[90px] sm:h-[68px] sm:w-[108px] overflow-hidden rounded-lg border-2 border-[#c9a227] bg-[#0a0618]/88 shadow-[0_0_16px_rgba(124,58,237,0.55)]" aria-hidden="true">
    <div className="absolute left-1/2 top-[52%] h-5 w-9 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-[#8b5cf6] bg-[#241a4d]" />
    <div className="absolute left-1/2 top-0 h-full w-2.5 -translate-x-1/2 bg-[#3d2c6e]/80" />
    <div className="absolute left-0 top-1/2 h-2 -translate-y-1/2 w-full bg-[#3d2c6e]/80" />
    {CITY_NPCS.filter((n) => !n.ambient).map((n) => (
     <span key={n.id} className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffc93c]" style={{ left: `${(n.home.x / CITY_W) * 100}%`, top: `${(n.home.y / CITY_H) * 100}%` }} />
    ))}
    <span ref={miniDotRef} className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#38e1ff] shadow-[0_0_8px_#38e1ff]" />
   </div>


   {nearNpc && !dialogOpen && (
    <button
     type="button"
     onClick={() => onTalk(nearNpc.id)}
     aria-label={`Falar com ${nearNpc.name}, função ${nearNpc.func}`}
     className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#ffc93c] bg-gradient-to-b from-[#5c4306] to-[#241a00] px-5 py-2.5 text-sm font-black text-[#ffe9a8] shadow-[0_0_22px_rgba(255,201,60,0.65)] transition active:scale-95"
    >
     💬 Falar com {nearNpc.name} · {nearNpc.func}
    </button>
   )}
  </div>
 );
}
