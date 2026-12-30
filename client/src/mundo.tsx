import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import type { Pose } from "./anim";

/* ============================================================
   Mundo expandido do Nero Online (estilo Dungeon Hunter):
   8 regiões exploráveis ligadas por portais. Andar tocando no
   chão, câmera seguindo, mobs vagando por região (toque para
   lutar), NPC guardião de cada mapa e desbloqueio por nível.
   Caça dinâmica estilo Dungeon Hunter: encostou num mob, lutou
   (sem menu de dungeon); chefão do mapa guarda o fim da região.
   A Capital continua sendo a cidade completa (city.tsx).
   ============================================================ */

export interface Region {
 id: string;
 name: string;
 icon: string;
 unlockLevel: number;
 mobId: string;
 mobName: string;
 bossName: string;
 desc: string;
 npc: { name: string; func: string; text: string };
 sky: [string, string, string];
 ground: string;
 groundDark: string;
 accent: string;
 decor: "floresta" | "deserto" | "gelo" | "vulcao" | "ceu" | "inferno" | "abismo";
}

export const REGIONS: Region[] = [
 {
  id: "capital", name: "Capital Sombria", icon: "♜", unlockLevel: 1,
  mobId: "slime", mobName: "Slime Sombrio", bossName: "—",
  desc: "A cidade dos heróis: prédios, NPCs, pódios e a fonte de cristal.",
  npc: { name: "Sentinela", func: "Guarda da Capital", text: "Bem-vindo à Capital, Nero." },
  sky: ["#07031a", "#33165e", "#4c256e"], ground: "#2c1e55", groundDark: "#12082a", accent: "#ffc93c", decor: "floresta",
 },
 {
  id: "floresta", name: "Floresta Sombria", icon: "♣", unlockLevel: 2,
  mobId: "lobo", mobName: "Lobo das Sombras", bossName: "Goblin Rei",
  desc: "Árvores negras e olhos vermelhos na névoa. O primeiro mapa selvagem.",
  npc: { name: "Caçadora Élfa", func: "Guia da Floresta", text: "Os lobos caçam em matilha, Nero. Não ande sozinho na névoa… quer dizer, você é o Nero. Pode andar." },
  sky: ["#04140c", "#0d2e1c", "#1c4a2e"], ground: "#14301e", groundDark: "#071a0e", accent: "#4ade80", decor: "floresta",
 },
 {
  id: "deserto", name: "Deserto de Cinzas", icon: "☀", unlockLevel: 4,
  mobId: "orc", mobName: "Orc do Deserto", bossName: "Esfinge Caída",
  desc: "Dunas de cinza, ruínas enterradas e orcs saqueadores sob o sol roxo.",
  npc: { name: "Mercador Nômade", func: "Caravana", text: "Água vale ouro aqui, herói. Mas pra você, a bênção da caravana é grátis." },
  sky: ["#1a0e2e", "#5e2a4a", "#a85a2a"], ground: "#6e4a26", groundDark: "#38240f", accent: "#ffb020", decor: "deserto",
 },
 {
  id: "gelo", name: "Reino de Gelo Eterno", icon: "❄", unlockLevel: 6,
  mobId: "esqueleto", mobName: "Esqueleto Glacial", bossName: "Rainha do Inverno",
  desc: "Cristais de gelo do tamanho de torres e mortos que nunca dormem.",
  npc: { name: "Oráculo do Gelo", func: "Vidente", text: "Vi seu futuro nas geleiras, Nero: vitória… e um casaco bem quente." },
  sky: ["#04101e", "#123a5e", "#2a6a9e"], ground: "#9ec9e8", groundDark: "#4a7aa8", accent: "#38e1ff", decor: "gelo",
 },
 {
  id: "vulcao", name: "Vulcão do Dragão", icon: "♨", unlockLevel: 8,
  mobId: "dragao", mobName: "Dragão Negro", bossName: "Dragão Ancião",
  desc: "Rios de lava, cinza caindo do céu e o covil do Dragão Negro.",
  npc: { name: "Ferreiro do Vulcão", func: "Forja de Lava", text: "Forjo lâminas no coração do vulcão. Sua presença honra a montanha, Nero." },
  sky: ["#140408", "#3d0f14", "#7a2410"], ground: "#38201c", groundDark: "#180c0a", accent: "#ff7a1a", decor: "vulcao",
 },
 {
  id: "ceu", name: "Reino do Céu", icon: "☁", unlockLevel: 10,
  mobId: "esqueleto", mobName: "Guardião Celestial", bossName: "Arcanjo Caído",
  desc: "Ilhas flutuantes sobre as nuvens, templos dourados e guardiões de luz.",
  npc: { name: "Sacerdotisa Celestial", func: "Templo do Céu", text: "Poucos mortais pisam aqui, Nero. Os céus reconhecem um deus quando veem um." },
  sky: ["#0a1a3d", "#2a4a8f", "#7ab8e8"], ground: "#c9d8f2", groundDark: "#7a94c2", accent: "#ffe9a8", decor: "ceu",
 },
 {
  id: "inferno", name: "Inferno Carmesim", icon: "♆", unlockLevel: 12,
  mobId: "rei-demonio", mobName: "Rei Demônio", bossName: "Senhor do Inferno",
  desc: "O reino do Rei Demônio: lava, correntes e tronos de osso.",
  npc: { name: "Alma Arrependida", func: "Guia do Inferno", text: "Eu já fui herói um dia… Não cometa meus erros, Nero. E aceite esta bênção." },
  sky: ["#0d0205", "#33060f", "#6e0f1e"], ground: "#2e0d12", groundDark: "#14040a", accent: "#ff4757", decor: "inferno",
 },
 {
  id: "abismo", name: "Abismo Final", icon: "◉", unlockLevel: 14,
  mobId: "deus-caido", mobName: "Deus Caído", bossName: "Deus Caído",
  desc: "O fim do mundo: vazio, cristais negros e o Deus Caído esperando por você.",
  npc: { name: "Eco do Criador", func: "Voz do Vazio", text: "Você chegou onde nem os deuses ousam, Nero. O Abismo inteiro prende a respiração." },
  sky: ["#020108", "#0d0620", "#241145"], ground: "#150d2b", groundDark: "#050310", accent: "#c084fc", decor: "abismo",
 },
];

export const regionOf = (id: string): Region => REGIONS.find((r) => r.id === id) ?? REGIONS[0]!;

const WORLD_W = 2400;
const WORLD_H = 1500;
const MOB_HOMES = [
 { x: 520, y: 620 }, { x: 1050, y: 480 }, { x: 1500, y: 780 }, { x: 1900, y: 540 }, { x: 820, y: 1080 },
];
const NPC_HOME = { x: 1200, y: 920 };
const BOSS_HOME = { x: 2050, y: 900 };

/* pseudo-aleatório determinístico para o cenário não mudar a cada render */
function seeded(seed: number) {
 let s = seed;
 return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const RegionScenery = memo(function RegionScenery({ region }: { region: Region }) {
 const rnd = seeded(region.id.length * 977 + region.unlockLevel * 131);
 const items: ReactNode[] = [];
 const dark = region.groundDark;
 for (let i = 0; i < 46; i++) {
  const x = 60 + rnd() * (WORLD_W - 120);
  const y = 330 + rnd() * (WORLD_H - 430);
  const s = 0.7 + rnd() * 0.9;
  const key = `d${i}`;
  if (region.decor === "floresta") {
   items.push(
    <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
     <rect x="-7" y="-46" width="14" height="52" fill="#1c1208" />
     <path d="M0 -190 L52 -70 L26 -70 L62 6 L-62 6 L-26 -70 L-52 -70 Z" fill={dark} stroke={region.accent} strokeOpacity="0.35" strokeWidth="2" />
     <circle cx="-16" cy="-96" r="4" fill="#ff4757" /><circle cx="14" cy="-96" r="4" fill="#ff4757" />
    </g>);
  } else if (region.decor === "deserto") {
   items.push(i % 3 === 0
    ? <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
       <path d="M-10 0 L-10 -96 Q-10 -112 0 -112 Q10 -112 10 -96 L10 0 Z" fill="#1e4a2a" stroke={region.accent} strokeOpacity="0.4" strokeWidth="2" />
       <path d="M-10 -64 L-38 -64 L-38 -92 M10 -78 L38 -78 L38 -108" fill="none" stroke="#1e4a2a" strokeWidth="13" strokeLinecap="round" />
      </g>
    : <path key={key} d={`M${x - 190 * s} ${y} Q${x} ${y - 92 * s} ${x + 210 * s} ${y} Z`} fill={dark} opacity="0.55" />);
  } else if (region.decor === "gelo" || region.decor === "abismo") {
   items.push(
    <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
     <path d="M0 -168 L30 0 L-30 0 Z" fill={region.decor === "gelo" ? "#bfe6ff" : "#241145"} stroke={region.accent} strokeWidth="2.4" opacity="0.92" />
     <path d="M34 -104 L54 0 L14 0 Z" fill={region.decor === "gelo" ? "#7ab8e8" : "#150d2b"} stroke={region.accent} strokeWidth="2" opacity="0.9" />
     <path d="M0 -168 L0 0" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="2" />
    </g>);
  } else if (region.decor === "vulcao" || region.decor === "inferno") {
   items.push(i % 4 === 0
    ? <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
       <path d="M-120 0 L-34 -150 L34 -150 L120 0 Z" fill={dark} stroke={region.accent} strokeOpacity="0.5" strokeWidth="2" />
       <ellipse cx="0" cy="-150" rx="36" ry="10" fill="#ff5a00" />
       <path d="M0 -146 Q14 -80 -6 -30 Q-16 6 4 0" fill="none" stroke="#ff7a1a" strokeWidth="9" strokeLinecap="round" opacity="0.9" />
      </g>
    : <path key={key} d={`M${x - 150 * s} ${y} Q${x - 40 * s} ${y - 26 * s} ${x + 60 * s} ${y - 8 * s} Q${x + 130 * s} ${y + 4 * s} ${x + 190 * s} ${y - 14 * s}`}
       fill="none" stroke="#ff5a00" strokeWidth={7 * s} strokeLinecap="round" opacity="0.75" />);
  } else {
   // céu: ilhas flutuantes
   items.push(
    <g key={key} transform={`translate(${x} ${y - 160}) scale(${s})`}>
     <ellipse cx="0" cy="0" rx="120" ry="30" fill="#e8f0ff" opacity="0.95" />
     <path d="M-96 8 L0 104 L96 8 Q0 40 -96 8 Z" fill={dark} stroke={region.accent} strokeWidth="2" />
     <path d="M-14 -16 L0 -86 L14 -16 Z" fill="#f5ead2" stroke="#c9a227" strokeWidth="2" />
     <circle cx="0" cy="-94" r="9" fill="#ffc93c" />
    </g>);
  }
 }
 return (
  <svg className="absolute inset-0" width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} aria-hidden="true">
   <defs>
    <linearGradient id={`sky-${region.id}`} x1="0" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor={region.sky[0]} />
     <stop offset="46%" stopColor={region.sky[1]} />
     <stop offset="100%" stopColor={region.sky[2]} />
    </linearGradient>
    <linearGradient id={`gnd-${region.id}`} x1="0" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor={region.ground} />
     <stop offset="100%" stopColor={region.groundDark} />
    </linearGradient>
   </defs>
   <rect width={WORLD_W} height={430} fill={`url(#sky-${region.id})`} />
   {Array.from({ length: 60 }, (_, i) => {
    const r = seeded(i * 31 + region.unlockLevel * 7);
    return <circle key={`st${i}`} cx={r() * WORLD_W} cy={r() * 330} r={1.4 + r() * 1.8} fill="#ffffff" opacity={0.35 + r() * 0.6} />;
   })}
   <circle cx={WORLD_W - 330} cy="130" r="58" fill={region.accent} opacity="0.9" />
   <circle cx={WORLD_W - 330} cy="130" r="92" fill={region.accent} opacity="0.22" />
   <path d={`M0 430 L240 300 L520 410 L820 280 L1150 420 L1480 300 L1820 415 L2120 295 L${WORLD_W} 400 L${WORLD_W} 470 L0 470 Z`}
    fill={region.groundDark} opacity="0.85" />
   <rect y="430" width={WORLD_W} height={WORLD_H - 430} fill={`url(#gnd-${region.id})`} />
   <path d={`M-40 980 Q600 860 1200 950 Q1800 1040 ${WORLD_W + 40} 920 L${WORLD_W + 40} 1080 Q1800 1180 1200 1090 Q600 1000 -40 1120 Z`}
    fill="#000000" opacity="0.28" />
   <path d={`M-40 980 Q600 860 1200 950 Q1800 1040 ${WORLD_W + 40} 920`} fill="none" stroke={region.accent} strokeWidth="4" opacity="0.55" />
   {items}
  </svg>
 );
});

export function RegionMap({ region, prevName, nextName, heroName, dialogOpen, renderHero, renderSylph, renderMob, renderNpc, onBattle, onBless, onPortal }: {
 region: Region;
 prevName: string | null;
 nextName: string | null;
 heroName: string;
 dialogOpen: boolean;
 renderHero: (pose: Pose, facing: 1 | -1) => ReactNode;
 renderSylph: (pose: Pose, facing: 1 | -1) => ReactNode;
 renderMob: (mobId: string, pose: Pose, facing: 1 | -1) => ReactNode;
 renderNpc: (pose: Pose, facing: 1 | -1) => ReactNode;
 onBattle: (mobId: string, isBoss: boolean, bossName: string) => void;
 onBless: () => void;
 onPortal: (dir: "prev" | "next") => void;
}) {
 const viewRef = useRef<HTMLDivElement | null>(null);
 const worldRef = useRef<HTMLDivElement | null>(null);
 const heroRef = useRef<HTMLDivElement | null>(null);
 const sylphRef = useRef<HTMLDivElement | null>(null);
 const miniDotRef = useRef<HTMLSpanElement | null>(null);
 const mobEls = useRef(new Map<number, HTMLDivElement>());
 const pos = useRef({ x: 300, y: 980 });
 const sylphPos = useRef({ x: 210, y: 920 });
 const target = useRef<{ x: number; y: number } | null>(null);
 const viewSize = useRef({ w: 0, h: 0 });
 const [heroPose, setHeroPose] = useState<{ moving: boolean; facing: 1 | -1 }>({ moving: false, facing: 1 });
 const [card, setCard] = useState<{ kind: "mob"; idx: number } | { kind: "npc" } | null>(null);
 const poseRef = useRef({ moving: false, facing: 1 as 1 | -1 });
 const aggroRef = useRef(false);
 const onBattleRef = useRef(onBattle);
 onBattleRef.current = onBattle;
 const dialogRef = useRef(dialogOpen || !!card);
 dialogRef.current = dialogOpen || !!card;
 const mobs = useRef(MOB_HOMES.map((h) => ({ x: h.x, y: h.y, tx: h.x, ty: h.y, wait: Math.random() * 2, facing: 1 as 1 | -1 })));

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
   const zoom = vw < 480 ? 0.62 : vw < 760 ? 0.78 : 0.92;

   let moving = false;
   if (target.current && !dialogRef.current) {
    const dx = target.current.x - pos.current.x;
    const dy = target.current.y - pos.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) target.current = null;
    else {
     moving = true;
     const speed = 420;
     pos.current.x += (dx / dist) * speed * dt;
     pos.current.y += (dy / dist) * speed * dt * 0.84;
     if (Math.abs(dx) > 8) poseRef.current.facing = dx > 0 ? 1 : -1;
    }
   }
   pos.current.x = Math.max(90, Math.min(WORLD_W - 90, pos.current.x));
   pos.current.y = Math.max(500, Math.min(WORLD_H - 60, pos.current.y));
   if (poseRef.current.moving !== moving) {
    poseRef.current.moving = moving;
    setHeroPose({ moving, facing: poseRef.current.facing });
   }
   // sylph segue o herói
   const sx = pos.current.x - 120 * poseRef.current.facing;
   const sy = pos.current.y - 90;
   sylphPos.current.x += (sx - sylphPos.current.x) * Math.min(1, dt * 2.4);
   sylphPos.current.y += (sy - sylphPos.current.y) * Math.min(1, dt * 2.4);

   // caça dinâmica: encostou no mob andando pelo mapa, a luta começa (sem clicar em menu)
   if (!dialogRef.current && !aggroRef.current) {
    const nearIdx = mobs.current.findIndex((m) => Math.hypot(m.x - pos.current.x, m.y - pos.current.y) < 128);
    const nearBoss = region.bossName !== "—" && Math.hypot(BOSS_HOME.x - pos.current.x, BOSS_HOME.y - pos.current.y) < 170;
    if (nearBoss || nearIdx >= 0) {
     aggroRef.current = true;
     target.current = null;
     onBattleRef.current(region.mobId, nearBoss, region.bossName);
     return;
    }
   }

   // mobs vagando perto de casa
   mobs.current.forEach((m, i) => {
    const dx = m.tx - m.x, dy = m.ty - m.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) {
     m.wait -= dt;
     if (m.wait <= 0) {
      m.wait = 1.4 + Math.random() * 3;
      m.tx = MOB_HOMES[i]!.x + (Math.random() - 0.5) * 380;
      m.ty = Math.max(540, Math.min(WORLD_H - 120, MOB_HOMES[i]!.y + (Math.random() - 0.5) * 260));
     }
    } else {
     m.x += (dx / dist) * 66 * dt;
     m.y += (dy / dist) * 66 * dt * 0.84;
     if (Math.abs(dx) > 6) m.facing = dx > 0 ? 1 : -1;
    }
    const el = mobEls.current.get(i);
    if (el) {
     const scale = 0.62 + (m.y / WORLD_H) * 0.5;
     el.style.transform = `translate(${m.x - 62}px, ${m.y - 132 * scale}px) scale(${scale})`;
     el.style.zIndex = String(Math.round(m.y));
    }
   });

   // câmera seguindo o herói
   const camX = Math.max(0, Math.min(WORLD_W * zoom - vw, pos.current.x * zoom - vw / 2));
   const camY = Math.max(0, Math.min(WORLD_H * zoom - vh, pos.current.y * zoom - vh * 0.62));
   if (worldRef.current) {
    worldRef.current.style.transform = `translate(${-camX}px, ${-camY}px) scale(${zoom})`;
   }
   if (heroRef.current) {
    const scale = 0.7 + (pos.current.y / WORLD_H) * 0.45;
    heroRef.current.style.transform = `translate(${pos.current.x - 78}px, ${pos.current.y - 178 * scale}px) scale(${scale})`;
    heroRef.current.style.zIndex = String(Math.round(pos.current.y) + 5);
   }
   if (sylphRef.current) {
    sylphRef.current.style.transform = `translate(${sylphPos.current.x - 44}px, ${sylphPos.current.y - 96}px)`;
    sylphRef.current.style.zIndex = String(Math.round(sylphPos.current.y) + 4);
   }
   if (miniDotRef.current) {
    miniDotRef.current.style.left = `${(pos.current.x / WORLD_W) * 100}%`;
    miniDotRef.current.style.top = `${(pos.current.y / WORLD_H) * 100}%`;
   }
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
 }, []);

 function onGroundTap(e: React.PointerEvent<HTMLDivElement>) {
  if (dialogRef.current) return;
  const view = viewRef.current;
  if (!view) return;
  const rect = view.getBoundingClientRect();
  const zoom = rect.width < 480 ? 0.62 : rect.width < 760 ? 0.78 : 0.92;
  const camX = Math.max(0, Math.min(WORLD_W * zoom - rect.width, pos.current.x * zoom - rect.width / 2));
  const camY = Math.max(0, Math.min(WORLD_H * zoom - rect.height, pos.current.y * zoom - rect.height * 0.62));
  target.current = {
   x: (e.clientX - rect.left + camX) / zoom,
   y: Math.max(500, (e.clientY - rect.top + camY) / zoom),
  };
 }

 return (
  <div ref={viewRef} className="relative h-full w-full touch-manipulation overflow-hidden"
   onPointerDown={onGroundTap}
   role="application"
   aria-label={`${region.name}: mapa explorável. Toque no chão para andar, toque num mob para lutar, use os portais nas bordas para viajar.`}>
   <div ref={worldRef} className="absolute left-0 top-0 origin-top-left will-change-transform"
    style={{ width: WORLD_W, height: WORLD_H }}>
    <RegionScenery region={region} />

    {/* portais nas bordas */}
    {prevName && (
     <button type="button" onClick={(e) => { e.stopPropagation(); onPortal("prev"); }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`Portal para ${prevName}`}
      className="absolute flex flex-col items-center justify-center border-2 text-center"
      style={{
       left: 26, top: 760, width: 150, height: 270, zIndex: 900,
       borderColor: region.accent, borderRadius: "999px 999px 14px 14px",
       background: `radial-gradient(ellipse at 50% 42%, ${region.accent}55, rgba(5,2,16,0.92) 78%)`,
       boxShadow: `0 0 34px ${region.accent}88, inset 0 0 30px ${region.accent}55`,
      }}>
      <span className="text-4xl" aria-hidden="true">◉</span>
      <span className="px-1 text-[15px] font-black uppercase leading-tight text-white" style={{ textShadow: "0 2px 6px #000" }}>Portal</span>
      <span className="px-1 text-[13px] font-black leading-tight" style={{ color: region.accent }}>{prevName}</span>
     </button>
    )}
    {nextName && (
     <button type="button" onClick={(e) => { e.stopPropagation(); onPortal("next"); }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`Portal para ${nextName}`}
      className="absolute flex flex-col items-center justify-center border-2 text-center"
      style={{
       right: 26, top: 760, width: 150, height: 270, zIndex: 900,
       borderColor: region.accent, borderRadius: "999px 999px 14px 14px",
       background: `radial-gradient(ellipse at 50% 42%, ${region.accent}55, rgba(5,2,16,0.92) 78%)`,
       boxShadow: `0 0 34px ${region.accent}88, inset 0 0 30px ${region.accent}55`,
      }}>
      <span className="text-4xl" aria-hidden="true">◉</span>
      <span className="px-1 text-[15px] font-black uppercase leading-tight text-white" style={{ textShadow: "0 2px 6px #000" }}>Portal</span>
      <span className="px-1 text-[13px] font-black leading-tight" style={{ color: region.accent }}>{nextName}</span>
     </button>
    )}

    {/* NPC guardião da região */}
    <div className="absolute" style={{ left: NPC_HOME.x - 52, top: NPC_HOME.y - 150, width: 104, zIndex: Math.round(NPC_HOME.y) }}>
     <button type="button" onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); setCard({ kind: "npc" }); }}
      aria-label={`Conversar com ${region.npc.name}, ${region.npc.func}`}
      className="relative block w-full">
      <span className="absolute -top-9 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap border border-[#c9a227] bg-black/85 px-2 py-0.5 text-center">
       <span className="block text-[14px] font-black leading-tight text-[#ffe9a8]">{region.npc.name}</span>
       <span className="block text-[11px] font-black uppercase leading-tight" style={{ color: region.accent }}>{region.npc.func}</span>
      </span>
      <span className="block h-[150px]">{renderNpc("idle", 1)}</span>
     </button>
    </div>

    {/* mobs da região */}
    {MOB_HOMES.map((_, i) => (
     <div key={i} ref={(el) => { if (el) mobEls.current.set(i, el); else mobEls.current.delete(i); }}
      className="absolute left-0 top-0 will-change-transform" style={{ width: 124 }}>
      <button type="button" onPointerDown={(e) => e.stopPropagation()}
       onClick={(e) => { e.stopPropagation(); setCard({ kind: "mob", idx: i }); }}
       aria-label={`${region.mobName} da região ${region.name}. Toque para lutar`}
       className="relative block w-full">
       <span className="absolute -top-8 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap border border-[#7a2a3a] bg-black/85 px-2 py-0.5 text-[13px] font-black text-[#ffb3c2]">
        {region.mobName}
       </span>
       <span className="block h-[132px]">{renderMob(region.mobId, "idle", 1)}</span>
      </button>
     </div>
    ))}

    {/* chefão do mapa: guarda o fim da região, drop lendário/SSSS garantido */}
    {region.bossName !== "—" && (
     <div className="absolute" style={{ left: BOSS_HOME.x - 95, top: BOSS_HOME.y - 215, width: 190, zIndex: Math.round(BOSS_HOME.y) }}>
      <button type="button" onPointerDown={(e) => e.stopPropagation()}
       onClick={(e) => { e.stopPropagation(); onBattle(region.mobId, true, region.bossName); }}
       aria-label={`Chefão do mapa: ${region.bossName}. Toque para lutar, drop lendário ou SSSS garantido`}
       className="relative block w-full">
       <span className="absolute -top-10 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap border-2 border-[#ff2ea6] bg-black/88 px-2 py-0.5 text-center shadow-[0_0_18px_rgba(255,46,166,0.65)]">
        <span className="block text-[15px] font-black leading-tight text-[#ffb3e2]">⚠ {region.bossName}</span>
        <span className="block text-[11px] font-black uppercase leading-tight text-[#ffc93c]">Chefão · drop lendário/SSSS 100%</span>
       </span>
       <span className="block h-[215px]" style={{ filter: "drop-shadow(0 0 18px rgba(255,46,166,0.75))" }}>{renderMob(region.mobId, "idle", -1)}</span>
      </button>
     </div>
    )}

    {/* sylph + herói */}
    <div ref={sylphRef} className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: 88, height: 96 }}>
     {renderSylph(heroPose.moving ? "walk" : "idle", heroPose.facing)}
    </div>
    <div ref={heroRef} className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: 156 }}>
     <span className="absolute -top-8 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap border border-[#c9a227] bg-black/85 px-2 py-0.5 text-[14px] font-black text-[#ffe9a8]">
      {heroName}
     </span>
     <div className="h-[178px]">{renderHero(heroPose.moving ? "walk" : "idle", heroPose.facing)}</div>
    </div>
   </div>

   {/* banner da região + minimapa */}
   <div className="pointer-events-none absolute left-2 top-2 z-[950] border border-[#c9a227] bg-black/82 px-2.5 py-1.5">
    <p className="text-sm font-black uppercase leading-tight" style={{ color: region.accent }}>
     {region.icon} {region.name}
    </p>
    <p className="text-[10px] font-bold leading-tight text-[var(--dim)]">Ande pelo mapa: encostou no mob, lutou · drop 100%{region.bossName !== "—" ? ` · ⚠ chefão: ${region.bossName}` : ""}</p>
   </div>
   <div className="pointer-events-none absolute right-2 top-2 z-[950] h-[52px] w-[84px] border border-[#4a3a8f] bg-black/78"
    role="img" aria-label={`Minimapa de ${region.name}`}>
    <span className="absolute inset-x-0 top-[30%] border-t border-white/25" aria-hidden="true" />
    {MOB_HOMES.map((h, i) => (
     <span key={i} className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff4757]"
      style={{ left: `${(h.x / WORLD_W) * 100}%`, top: `${(h.y / WORLD_H) * 100}%` }} aria-hidden="true" />
    ))}
    {region.bossName !== "—" && (
     <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#ff2ea6] bg-[#7a0a4a]"
      style={{ left: `${(BOSS_HOME.x / WORLD_W) * 100}%`, top: `${(BOSS_HOME.y / WORLD_H) * 100}%` }} aria-hidden="true" />
    )}
    <span ref={miniDotRef} className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black bg-[#ffc93c]"
     style={{ left: "12%", top: "65%" }} aria-hidden="true" />
   </div>

   {/* cartão de mob / NPC */}
   {card && (
    <div className="absolute bottom-12 left-2 right-2 z-[960] border-2 border-[#c9a227] bg-black/90 p-3 shadow-[0_0_24px_rgba(0,0,0,0.85)]"
     role="dialog" aria-label={card.kind === "mob" ? `Encontro: ${region.mobName}` : `Diálogo com ${region.npc.name}`}
     onPointerDown={(e) => e.stopPropagation()}>
     {card.kind === "mob" ? (
      <>
       <p className="text-sm font-black text-[#ffb3c2]">{region.mobName} · {region.name}</p>
       <p className="py-1 text-sm text-[#e9d5ff]">{region.desc} Vença e o drop de item é <b>100% garantido</b> — ou só ande até encostar nele que a luta começa sozinha.</p>
       <div className="flex flex-wrap gap-1.5 pt-1">
        <button type="button" onClick={() => { setCard(null); onBattle(region.mobId, false, region.bossName); }}
         className="premium-btn px-4 py-2.5 text-sm font-black uppercase tracking-wide">⚔ Lutar agora · drop 100%</button>
        <button type="button" onClick={() => setCard(null)}
         className="border border-[#4a3a8f] bg-black/60 px-3 py-2.5 text-xs font-black uppercase text-[var(--dim)]">Continuar andando</button>
       </div>
      </>
     ) : (
      <>
       <p className="text-sm font-black text-[#ffe9a8]">{region.npc.name} · {region.npc.func}</p>
       <p className="py-1 text-sm text-[#e9d5ff]">{region.npc.text}</p>
       <div className="flex flex-wrap gap-1.5 pt-1">
        <button type="button" onClick={() => { setCard(null); onBless(); }}
         className="premium-btn px-4 py-2.5 text-sm font-black uppercase tracking-wide">Receber bênção (+vida e mana)</button>
        <button type="button" onClick={() => { setCard(null); onBattle(region.mobId, false, region.bossName); }}
         className="ornate-btn px-3 py-2.5 text-xs font-black uppercase tracking-wide">Caçar {region.mobName}</button>
        <button type="button" onClick={() => setCard(null)}
         className="border border-[#4a3a8f] bg-black/60 px-3 py-2.5 text-xs font-black uppercase text-[var(--dim)]">Agora não</button>
       </div>
      </>
     )}
    </div>
   )}
  </div>
 );
}
