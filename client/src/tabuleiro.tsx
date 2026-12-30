import { useEffect, useRef, useState } from "react";

/* ============================================================
   Tabuleiro do Nero — Ludo insano anime dark.
   Você + Ragnar, Yuna e Dante (controlados pelo jogo).
   2 peões por jogador, dado, captura, casas especiais e
   cartas de efeito. Vencer paga NP + XP no progresso.
   ============================================================ */

const LOOP = 44; // casas do circuito (perímetro 12x12)
const FINISH = 48; // 44..47 reta final, 48 centro
const STARTS = [0, 11, 22, 33];
const SAFE = new Set([0, 5, 11, 16, 22, 27, 33, 38]);

interface PlayerDef { name: string; color: string; dark: string; letter: string }
const RIVALS: PlayerDef[] = [
 { name: "Ragnar Negro", color: "#ff4757", dark: "#5e1220", letter: "R" },
 { name: "Yuna Celestial", color: "#38e1ff", dark: "#0e3a4a", letter: "Y" },
 { name: "Dante, o Caído", color: "#c084fc", dark: "#33165e", letter: "D" },
];

type CardId = "avanco" | "empurrao" | "escudo" | "roubo" | "extra" | "teleporte" | "duelo" | "troca";
const CARDS: Record<CardId, { name: string; icon: string; desc: string }> = {
 avanco: { name: "Avanço Relâmpago", icon: "⚡", desc: "Seu peão mais avançado anda +3 casas." },
 empurrao: { name: "Empurrão Sombrio", icon: "🌑", desc: "O rival mais avançado volta 4 casas." },
 escudo: { name: "Escudo Divino", icon: "🛡", desc: "Protege da próxima captura." },
 roubo: { name: "Roubo do Eclipse", icon: "🌒", desc: "Rouba 50 NP do líder da partida." },
 extra: { name: "Dado do Destino", icon: "🎲", desc: "Jogue o dado de novo!" },
 teleporte: { name: "Portal Arcano", icon: "🌀", desc: "Seu peão mais atrasado teleporta para a próxima casa segura." },
 duelo: { name: "Duelo de Dados", icon: "⚔", desc: "Duelo contra o líder: vencer avança +4, perder volta 3." },
 troca: { name: "Troca de Almas", icon: "🔮", desc: "Troca de lugar com o peão rival mais avançado!" },
};
const CARD_IDS = Object.keys(CARDS) as CardId[];

/* Coordenadas do perímetro 12x12, começando no canto inferior esquerdo */
const PERIMETER: { x: number; y: number }[] = (() => {
 const pts: { x: number; y: number }[] = [];
 for (let x = 0; x < 12; x++) pts.push({ x, y: 11 });
 for (let y = 10; y >= 0; y--) pts.push({ x: 11, y });
 for (let x = 10; x >= 0; x--) pts.push({ x, y: 0 });
 for (let y = 1; y < 11; y++) pts.push({ x: 0, y });
 return pts;
})();

function cellKind(global: number): "safe" | "carta" | "batalha" | "moedas" | "armadilha" | "normal" {
 if (SAFE.has(global)) return "safe";
 const r = global % 11;
 if (r === 3) return "carta";
 if (r === 6) return "batalha";
 if (r === 8) return "moedas";
 if (r === 10) return "armadilha";
 return "normal";
}
const CELL_ICON: Record<string, string> = { safe: "✦", carta: "?", batalha: "⚔", NP: "●", armadilha: "☠", normal: "" };

interface Game {
 pawns: number[][]; // [jogador][peão] progresso: -1 base, 0..43 circuito, 44..47 reta, 48 fim
 shields: boolean[];
 turn: number;
 dice: number;
 phase: "roll" | "move" | "anim" | "card" | "over";
 card: CardId | null;
 cardPlayer: number;
 winner: number | null;
 matchCoins: number;
 log: string[];
 lastRollSix: boolean;
}

function freshGame(): Game {
 return {
  pawns: [[-1, -1], [-1, -1], [-1, -1], [-1, -1]],
  shields: [false, false, false, false],
  turn: 0, dice: 6, phase: "roll", card: null, cardPlayer: 0,
  winner: null, matchCoins: 0, lastRollSix: false,
  log: ["A partida começou! Tire 6 para sair da base. Capture rivais, pegue cartas e leve os 2 peões ao centro!"],
 };
}

const rollDie = () => 1 + Math.floor(Math.random() * 6);
const globalOf = (player: number, progress: number) => (STARTS[player]! + progress) % LOOP;

function movablePawns(g: Game, player: number, dice: number): number[] {
 const out: number[] = [];
 g.pawns[player]!.forEach((p, i) => {
  if (p === FINISH) return;
  if (p === -1) { if (dice === 6) out.push(i); return; }
  if (p + dice <= FINISH) out.push(i);
 });
 return out;
}

export function Tabuleiro({ heroName, heroImg, wins, losses, onReward, onExit }: {
 heroName: string;
 heroImg?: string;
 wins: number;
 losses: number;
 onReward: (win: boolean, coins: number, xp: number) => void;
 onExit: () => void;
}) {
 const players: PlayerDef[] = [
  { name: heroName, color: "#ffc93c", dark: "#5c4306", letter: "N" },
  ...RIVALS,
 ];
 const [game, setGame] = useState<Game>(freshGame);
 const ref = useRef(game);
 const [rolling, setRolling] = useState(false);
 const [displayDice, setDisplayDice] = useState(6);
 const rewarded = useRef(false);
 const timers = useRef<number[]>([]);

 const later = (fn: () => void, ms: number) => {
  const t = window.setTimeout(fn, ms);
  timers.current.push(t);
 };
 useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); }, []);

 function update(fn: (g: Game) => Game) {
  const next = fn(ref.current);
  ref.current = next;
  setGame(next);
 }
 function say(g: Game, msg: string): Game {
  return { ...g, log: [msg, ...g.log].slice(0, 5) };
 }

 /* ---------- fim de turno / vitória ---------- */
 function endTurn(g: Game, extra: boolean): Game {
  if (g.pawns[g.turn]!.every((p) => p === FINISH)) {
   const win = g.turn === 0;
   if (!rewarded.current) {
    rewarded.current = true;
    const coins = (win ? 300 : 50) + g.matchCoins;
    const xp = win ? 150 : 40;
    later(() => onReward(win, coins, xp), 600);
   }
   return say({ ...g, phase: "over", winner: g.turn },
    win ? `🏆 ${players[0]!.name} venceu o Tabuleiro! Recompensa: ${300 + g.matchCoins} NP e 150 XP!`
        : `${players[g.turn]!.name} venceu a partida. Consolo: ${50 + g.matchCoins} NP e 40 XP. Revanche?`);
  }
  const next = extra ? g.turn : (g.turn + 1) % 4;
  return { ...g, turn: next, phase: "roll", card: null };
 }

 /* ---------- resolução ao pousar numa casa ---------- */
 function resolveLanding(gIn: Game, player: number, pawnIdx: number, dice: number): Game {
  let g = gIn;
  const progress = g.pawns[player]![pawnIdx]!;
  let extra = dice === 6;
  if (progress >= 0 && progress < LOOP) {
   const global = globalOf(player, progress);
   // captura
   if (!SAFE.has(global)) {
    for (let op = 0; op < 4; op++) {
     if (op === player) continue;
     g.pawns[op]!.forEach((opProgress, oi) => {
      if (opProgress >= 0 && opProgress < LOOP && globalOf(op, opProgress) === global) {
       if (g.shields[op]) {
        const shields = [...g.shields]; shields[op] = false;
        g = say({ ...g, shields }, `🛡 O Escudo Divino de ${players[op]!.name} bloqueou a captura!`);
       } else {
        const pawns = g.pawns.map((row) => [...row]);
        pawns[op]![oi] = -1;
        g = say({ ...g, pawns }, `💥 ${players[player]!.name} capturou um peão de ${players[op]!.name}! Volta pra base!`);
        extra = true;
       }
      }
     });
    }
   }
   const kind = cellKind(global);
   if (kind === "moedas") {
    if (player === 0) g = say({ ...g, matchCoins: g.matchCoins + 40 }, "● Casa de Neropod! +40 NP na sacola da partida.");
    else g = say(g, `● ${players[player]!.name} pegou NP no caminho.`);
   } else if (kind === "armadilha") {
    const pawns = g.pawns.map((row) => [...row]);
    pawns[player]![pawnIdx] = Math.max(0, progress - 3);
    g = say({ ...g, pawns }, `☠ Armadilha! ${players[player]!.name} volta 3 casas.`);
   } else if (kind === "batalha") {
    const mine = rollDie(), theirs = rollDie();
    const pawns = g.pawns.map((row) => [...row]);
    if (mine >= theirs) {
     pawns[player]![pawnIdx] = Math.min(FINISH, progress + 4);
     g = say({ ...g, pawns }, `⚔ Batalha! ${players[player]!.name} rolou ${mine} contra ${theirs} e avança +4!`);
    } else {
     pawns[player]![pawnIdx] = Math.max(0, progress - 3);
     g = say({ ...g, pawns }, `⚔ Batalha! ${players[player]!.name} rolou ${mine} contra ${theirs} e volta 3.`);
    }
   } else if (kind === "carta") {
    const card = CARD_IDS[Math.floor(Math.random() * CARD_IDS.length)]!;
    g = say({ ...g, phase: "card", card, cardPlayer: player, lastRollSix: extra },
     `? ${players[player]!.name} pegou uma carta: ${CARDS[card].name}!`);
    if (player !== 0) later(() => applyCard(), 1100);
    return g;
   }
  }
  if (progress === FINISH) {
   g = say(g, `✦ Um peão de ${players[player]!.name} chegou ao centro!`);
   extra = true;
  }
  return endTurn(g, extra);
 }

 /* ---------- cartas ---------- */
 function applyCard() {
  const g0 = ref.current;
  if (g0.phase !== "card" || !g0.card) return;
  const player = g0.cardPlayer;
  const card = g0.card;
  let g: Game = { ...g0, card: null };
  const pawns = g.pawns.map((row) => [...row]);
  const myField = pawns[player]!.map((p, i) => ({ p, i })).filter((x) => x.p >= 0 && x.p < FINISH);
  const leader = [0, 1, 2, 3].filter((p) => p !== player)
   .sort((a, b) => Math.max(...pawns[b]!) - Math.max(...pawns[a]!))[0]!;
  let extra = g.lastRollSix;
  switch (card) {
   case "avanco": {
    const target = myField.sort((a, b) => b.p - a.p)[0];
    if (target) pawns[player]![target.i] = Math.min(FINISH, target.p + 3);
    else if (pawns[player]!.includes(-1)) pawns[player]![pawns[player]!.indexOf(-1)] = 0;
    g = say({ ...g, pawns }, `⚡ ${players[player]!.name} disparou +3 casas!`);
    break;
   }
   case "empurrao": {
    const idx = pawns[leader]!.indexOf(Math.max(...pawns[leader]!));
    if (pawns[leader]![idx]! > 0) pawns[leader]![idx] = Math.max(0, pawns[leader]![idx]! - 4);
    g = say({ ...g, pawns }, `🌑 ${players[leader]!.name} foi empurrado 4 casas pra trás!`);
    break;
   }
   case "escudo": {
    const shields = [...g.shields]; shields[player] = true;
    g = say({ ...g, shields }, `🛡 ${players[player]!.name} levantou o Escudo Divino!`);
    break;
   }
   case "roubo": {
    if (player === 0) g = say({ ...g, matchCoins: g.matchCoins + 50 }, `🌒 Você roubou 50 NP de ${players[leader]!.name}!`);
    else g = say(g, `🌒 ${players[player]!.name} roubou NP do líder!`);
    break;
   }
   case "extra":
    extra = true;
    g = say(g, `🎲 ${players[player]!.name} joga de novo!`);
    break;
   case "teleporte": {
    const target = myField.sort((a, b) => a.p - b.p)[0];
    if (target && target.p < LOOP) {
     let dest = target.p + 1;
     while (dest < LOOP && !SAFE.has(globalOf(player, dest))) dest++;
     pawns[player]![target.i] = Math.min(dest, LOOP - 1);
    }
    g = say({ ...g, pawns }, `🌀 ${players[player]!.name} teleportou para uma casa segura!`);
    break;
   }
   case "duelo": {
    const mine = rollDie(), theirs = rollDie();
    const target = myField.sort((a, b) => b.p - a.p)[0];
    if (target) {
     pawns[player]![target.i] = mine >= theirs ? Math.min(FINISH, target.p + 4) : Math.max(0, target.p - 3);
    }
    g = say({ ...g, pawns }, `⚔ Duelo de dados: ${players[player]!.name} ${mine} × ${theirs} ${players[leader]!.name}. ${mine >= theirs ? "Avança +4!" : "Volta 3."}`);
    break;
   }
   case "troca": {
    const mine = myField.sort((a, b) => a.p - b.p)[0];
    const theirIdx = pawns[leader]!.indexOf(Math.max(...pawns[leader]!));
    const theirProgress = pawns[leader]![theirIdx]!;
    if (mine && theirProgress >= 0 && theirProgress < LOOP && mine.p < LOOP) {
     // converte a casa global do rival para o progresso do jogador e vice-versa
     const theirGlobal = globalOf(leader, theirProgress);
     const myGlobal = globalOf(player, mine.p);
     pawns[player]![mine.i] = (theirGlobal - STARTS[player]! + LOOP) % LOOP;
     pawns[leader]![theirIdx] = (myGlobal - STARTS[leader]! + LOOP) % LOOP;
     g = say({ ...g, pawns }, `🔮 Troca de Almas! ${players[player]!.name} trocou de lugar com ${players[leader]!.name}!`);
    } else {
     g = say(g, `🔮 A Troca de Almas falhou — ninguém em posição.`);
    }
    break;
   }
  }
  update(() => endTurn(g, extra));
 }

 /* ---------- movimento passo a passo ---------- */
 function movePawn(player: number, pawnIdx: number, dice: number) {
  const g = ref.current;
  const start = g.pawns[player]![pawnIdx]!;
  if (start === -1) {
   const pawns = g.pawns.map((row) => [...row]);
   pawns[player]![pawnIdx] = 0;
   update(() => resolveLanding(say({ ...ref.current, pawns, phase: "anim" },
    `${players[player]!.name} saiu da base!`), player, pawnIdx, dice));
   return;
  }
  update((cur) => ({ ...cur, phase: "anim" }));
  let steps = dice;
  const step = () => {
   const cur = ref.current;
   const pawns = cur.pawns.map((row) => [...row]);
   pawns[player]![pawnIdx] = Math.min(FINISH, pawns[player]![pawnIdx]! + 1);
   steps--;
   if (steps > 0) {
    update(() => ({ ...cur, pawns }));
    later(step, 170);
   } else {
    update(() => resolveLanding({ ...cur, pawns }, player, pawnIdx, dice));
   }
  };
  later(step, 170);
 }

 /* ---------- dado ---------- */
 function doRoll() {
  const g = ref.current;
  if (g.phase !== "roll" || rolling) return;
  const player = g.turn;
  setRolling(true);
  let ticks = 0;
  const shuffle = window.setInterval(() => {
   setDisplayDice(rollDie());
   if (++ticks >= 7) {
    window.clearInterval(shuffle);
    const dice = rollDie();
    setDisplayDice(dice);
    setRolling(false);
    const cur = ref.current;
    const options = movablePawns(cur, player, dice);
    if (options.length === 0) {
     update(() => say({ ...cur, dice }, `🎲 ${players[player]!.name} tirou ${dice} — nenhum peão pode andar. Passa a vez.`));
     later(() => update((c) => endTurn(c, false)), 900);
     return;
    }
    update(() => say({ ...cur, dice, phase: "move" },
     `🎲 ${players[player]!.name} tirou ${dice}!${dice === 6 ? " Joga de novo depois!" : ""}`));
    if (player !== 0) {
     later(() => {
      const c = ref.current;
      if (c.phase !== "move" || c.turn !== player) return;
      // IA: captura > sair da base > terminar > mais avançado
      const opts = movablePawns(c, player, dice);
      const score = (i: number) => {
       const p = c.pawns[player]![i]!;
       if (p === -1) return 50;
       const dest = p + dice;
       if (dest === FINISH) return 80;
       if (dest < LOOP && !SAFE.has(globalOf(player, dest))) {
        const global = globalOf(player, dest);
        for (let op = 0; op < 4; op++) {
         if (op === player) continue;
         if (c.pawns[op]!.some((x) => x >= 0 && x < LOOP && globalOf(op, x) === global)) return 90;
        }
       }
       return dest;
      };
      const best = opts.sort((a, b) => score(b) - score(a))[0]!;
      movePawn(player, best, dice);
     }, 750);
    }
   }
  }, 65);
  timers.current.push(shuffle);
 }

 /* IA rola sozinha */
 useEffect(() => {
  if (game.phase === "roll" && game.turn !== 0 && game.winner === null) {
   const t = window.setTimeout(() => doRoll(), 800);
   return () => window.clearTimeout(t);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [game.phase, game.turn, game.winner]);

 function restart() {
  timers.current.forEach((t) => window.clearTimeout(t));
  timers.current = [];
  rewarded.current = false;
  setRolling(false);
  setDisplayDice(6);
  const g = freshGame();
  ref.current = g;
  setGame(g);
 }

 /* ---------- posições no tabuleiro ---------- */
 function pawnPos(player: number, pawnIdx: number): { left: string; top: string } {
  const p = game.pawns[player]![pawnIdx]!;
  const cell = 100 / 12;
  if (p === -1) {
   // base nos cantos internos
   const corners = [{ x: 1.6, y: 9.4 }, { x: 9.4, y: 9.4 }, { x: 9.4, y: 1.6 }, { x: 1.6, y: 1.6 }];
   const c = corners[player]!;
   return { left: `${(c.x + (pawnIdx === 0 ? -0.55 : 0.55)) * cell}%`, top: `${c.y * cell}%` };
  }
  if (p >= LOOP) {
   // reta final: do canto inicial rumo ao centro
   const corners = [{ x: 0.5, y: 11.5 }, { x: 11.5, y: 11.5 }, { x: 11.5, y: 0.5 }, { x: 0.5, y: 0.5 }];
   const c = corners[player]!;
   const t = p === FINISH ? 1 : (p - LOOP + 1) / 5.6;
   const x = c.x + (6 - c.x) * t + (pawnIdx === 0 ? -0.32 : 0.32);
   const y = c.y + (6 - c.y) * t;
   return { left: `${x * cell}%`, top: `${y * cell}%` };
  }
  const global = globalOf(player, p);
  const pt = PERIMETER[global]!;
  // desloca peões que dividem a casa
  const sharing: string[] = [];
  game.pawns.forEach((row, pl) => row.forEach((pp, pi) => {
   if (pp >= 0 && pp < LOOP && globalOf(pl, pp) === global) sharing.push(`${pl}-${pi}`);
  }));
  const idx = sharing.indexOf(`${player}-${pawnIdx}`);
  const off = sharing.length > 1 ? (idx - (sharing.length - 1) / 2) * 0.34 : 0;
  return { left: `${(pt.x + 0.5 + off) * cell}%`, top: `${(pt.y + 0.5 + (sharing.length > 2 ? off * 0.6 : 0)) * cell}%` };
 }

 const humanOptions = game.phase === "move" && game.turn === 0 ? movablePawns(game, 0, game.dice) : [];
 const progressPct = (player: number) =>
  Math.round((game.pawns[player]!.reduce((a, p) => a + Math.max(0, p), 0) / (FINISH * 2)) * 100);

 return (
  <section aria-label="Tabuleiro do Nero: jogo de tabuleiro estilo Ludo" className="screen-in pb-4">
   <h1 className="premium-title pt-2 text-center text-[26px] font-black uppercase leading-tight">Tabuleiro do Nero</h1>
   <p className="pb-2 text-center text-xs font-bold text-[var(--dim)]">
    Ludo insano contra Ragnar, Yuna e Dante · {wins}V/{losses}D · sacola da partida: {game.matchCoins} NP
   </p>

   {/* Placar dos jogadores */}
   <div className="mb-2 grid grid-cols-4 gap-1.5" aria-label="Jogadores da partida">
    {players.map((pl, i) => (
     <div key={pl.name} className={`border px-1.5 py-1.5 text-center ${game.turn === i && game.winner === null ? "border-[#ffc93c] bg-[#3a2700] shadow-[0_0_14px_rgba(255,201,60,0.5)]" : "border-[#4a3a8f] bg-black/55"}`}>
      <p className="truncate text-[11px] font-black" style={{ color: pl.color }}>
       {i === 0 ? "Você" : pl.name.split(" ")[0]}{game.shields[i] ? " 🛡" : ""}
      </p>
      <div className="mx-auto mt-1 h-1.5 w-full overflow-hidden bg-black/80" role="progressbar"
       aria-valuenow={progressPct(i)} aria-valuemin={0} aria-valuemax={100}
       aria-label={`Progresso de ${pl.name}: ${progressPct(i)}%`}>
       <div className="h-full transition-all duration-500" style={{ width: `${progressPct(i)}%`, background: pl.color }} />
      </div>
      <p className="pt-0.5 text-[10px] font-bold text-[var(--dim)]">
       {game.pawns[i]!.filter((p) => p === FINISH).length}/2 no centro
      </p>
     </div>
    ))}
   </div>

   {/* Tabuleiro */}
   <div className="premium-panel relative mx-auto aspect-square w-full max-w-[560px] overflow-hidden p-0"
    role="img" aria-label="Tabuleiro com circuito de 44 casas, bases nos cantos e centro dourado">
    <div className="absolute inset-0" style={{ background: "radial-gradient(70% 70% at 50% 50%, #2e2160 0%, #150d2b 62%, #07040f 100%)" }} />
    {/* casas do circuito */}
    {PERIMETER.map((pt, global) => {
     const kind = cellKind(global);
     const startOwner = STARTS.indexOf(global);
     const bg = startOwner >= 0 ? players[startOwner]!.dark
      : kind === "safe" ? "#2a1a05"
      : kind === "carta" ? "#33165e"
      : kind === "batalha" ? "#3d0f1c"
      : kind === "moedas" ? "#2e2a08"
      : kind === "armadilha" ? "#1c0a20"
      : (pt.x + pt.y) % 2 ? "#1f1440" : "#241a4d";
     const border = startOwner >= 0 ? players[startOwner]!.color : "rgba(138,106,16,0.55)";
     return (
      <div key={global} aria-hidden="true" className="absolute flex items-center justify-center border text-[11px] font-black sm:text-sm"
       style={{
        left: `${(pt.x * 100) / 12}%`, top: `${(pt.y * 100) / 12}%`,
        width: `${100 / 12}%`, height: `${100 / 12}%`,
        background: bg, borderColor: border,
        color: kind === "carta" ? "#c084fc" : kind === "batalha" ? "#ff8a9a" : kind === "moedas" ? "#ffc93c" : kind === "armadilha" ? "#ff5d7a" : "#ffe9a8",
       }}>
       {CELL_ICON[kind]}
      </div>
     );
    })}
    {/* bases */}
    {players.map((pl, i) => {
     const corners = [{ x: 1.6, y: 9.4 }, { x: 9.4, y: 9.4 }, { x: 9.4, y: 1.6 }, { x: 1.6, y: 1.6 }];
     const c = corners[i]!;
     return (
      <div key={pl.name} aria-hidden="true" className="absolute flex items-center justify-center rounded-full border-2 text-[10px] font-black uppercase"
       style={{
        left: `${((c.x - 1.05) * 100) / 12}%`, top: `${((c.y - 1.05) * 100) / 12}%`,
        width: `${(2.1 * 100) / 12}%`, height: `${(2.1 * 100) / 12}%`,
        borderColor: pl.color, background: `${pl.dark}cc`, color: pl.color,
       }}>
       <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px]">{i === 0 ? "Sua base" : pl.name.split(" ")[0]}</span>
      </div>
     );
    })}
    {/* centro */}
    <div aria-hidden="true" className="absolute flex items-center justify-center rounded-full border-2 border-[#ffc93c] text-lg"
     style={{
      left: `${(4.9 * 100) / 12}%`, top: `${(4.9 * 100) / 12}%`,
      width: `${(2.2 * 100) / 12}%`, height: `${(2.2 * 100) / 12}%`,
      background: "radial-gradient(circle, #5c4306 0%, #1a1005 78%)",
      boxShadow: "0 0 26px rgba(255,201,60,0.55), inset 0 0 18px rgba(0,0,0,0.8)",
     }}>♛</div>
    {/* peões */}
    {players.map((pl, player) => [0, 1].map((pawnIdx) => {
     const pos = pawnPos(player, pawnIdx);
     const selectable = player === 0 && humanOptions.includes(pawnIdx);
     const finished = game.pawns[player]![pawnIdx] === FINISH;
     return (
      <button key={`${player}-${pawnIdx}`} type="button" disabled={!selectable}
       onClick={() => selectable && movePawn(0, pawnIdx, game.dice)}
       aria-label={player === 0
        ? `Seu peão ${pawnIdx + 1}${finished ? ", no centro" : game.pawns[0]![pawnIdx] === -1 ? ", na base" : `, casa ${game.pawns[0]![pawnIdx]}`}${selectable ? ". Toque para mover" : ""}`
        : `Peão ${pawnIdx + 1} de ${pl.name}`}
       className={`absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border-2 font-black ${selectable ? "board-pawn-ready cursor-pointer" : "pointer-events-none"}`}
       style={{
        left: pos.left, top: pos.top, width: "7.2%", height: "7.2%",
        minWidth: 26, minHeight: 26,
        borderColor: selectable ? "#ffffff" : pl.color,
        background: `radial-gradient(circle at 35% 30%, ${pl.color}, ${pl.dark} 78%)`,
        color: "#0a0618", fontSize: 13,
        boxShadow: selectable ? "0 0 18px rgba(255,255,255,0.9)" : `0 3px 8px rgba(0,0,0,0.75), 0 0 10px ${pl.color}66`,
        transition: "left 0.32s ease, top 0.32s ease",
       }}>
       {player === 0 && heroImg
        ? <img src={heroImg} alt="" className="h-full w-full object-cover" style={{ objectPosition: "58% 14%" }} />
        : <span aria-hidden="true">{pl.letter}{pawnIdx + 1}</span>}
      </button>
     );
    }))}
   </div>

   {/* Carta revelada */}
   {game.phase === "card" && game.card && (
    <div className="menu-in mx-auto mt-3 w-full max-w-sm border-2 border-[#c084fc] bg-gradient-to-b from-[#33165e] to-[#0a0618] p-3 text-center shadow-[0_0_24px_rgba(168,85,247,0.55)]"
     role="dialog" aria-label={`Carta de ${players[game.cardPlayer]!.name}: ${CARDS[game.card].name}`}>
     <p className="text-3xl" aria-hidden="true">{CARDS[game.card].icon}</p>
     <p className="text-base font-black text-[#e9d5ff]">{CARDS[game.card].name}</p>
     <p className="pb-2 text-sm font-bold text-[var(--dim)]">
      {game.cardPlayer === 0 ? CARDS[game.card].desc : `${players[game.cardPlayer]!.name} está usando esta carta…`}
     </p>
     {game.cardPlayer === 0 && (
      <button type="button" onClick={applyCard} className="premium-btn w-full py-3 text-base font-black uppercase tracking-wide">
       Usar carta
      </button>
     )}
    </div>
   )}

   {/* Controles */}
   {game.winner === null ? (
    <div className="mx-auto mt-3 flex w-full max-w-sm items-stretch gap-2">
     <div className={`flex w-[72px] shrink-0 items-center justify-center border-2 border-[#c9a227] bg-black/70 ${rolling ? "dice-rolling" : ""}`}
      role="img" aria-label={`Dado: ${displayDice}`}>
      <DiceFace value={displayDice} />
     </div>
     <button type="button" disabled={game.turn !== 0 || game.phase !== "roll" || rolling}
      onClick={doRoll}
      className="premium-btn flex-1 py-3 text-lg font-black uppercase tracking-wide disabled:opacity-50">
      {game.turn !== 0 ? `Vez de ${players[game.turn]!.name.split(" ")[0]}…`
       : game.phase === "move" ? "Toque num peão brilhando!"
       : game.phase === "card" ? "Use sua carta!"
       : rolling ? "Rolando…" : "🎲 Rolar o dado"}
     </button>
    </div>
   ) : (
    <div className="mx-auto mt-3 grid w-full max-w-sm grid-cols-2 gap-2">
     <button type="button" onClick={restart} className="premium-btn py-3 text-base font-black uppercase tracking-wide">Revanche</button>
     <button type="button" onClick={onExit} className="ornate-btn py-3 text-base font-black uppercase tracking-wide">Voltar à Capital</button>
    </div>
   )}

   <div className="mx-auto mt-3 w-full max-w-sm" aria-live="polite" aria-label="Registro da partida">
    {game.log.map((line, i) => (
     <p key={`${i}-${line}`} className={`py-0.5 text-center text-[13px] font-bold ${i === 0 ? "text-[#ffe9a8]" : "text-[var(--dim)]"}`}>{line}</p>
    ))}
   </div>

   <p className="mx-auto w-full max-w-sm pt-2 text-center text-[11px] font-bold leading-relaxed text-[var(--dim)]">
    ✦ casa segura · ? carta · ⚔ batalha de dados · ● +40 NP · ☠ armadilha volta 3.
    Tire 6 para sair da base e jogar de novo. Capturar também dá turno extra.
    Vitória: 300 NP + 150 XP. Derrota: 50 NP + 40 XP (mais a sacola).
   </p>
   {game.winner === null && (
    <button type="button" onClick={onExit} className="mx-auto mt-2 block border border-[#4a3a8f] bg-black/60 px-4 py-2 text-[11px] font-black uppercase tracking-wide text-[var(--dim)]">
     Sair da partida
    </button>
   )}
  </section>
 );
}

function DiceFace({ value }: { value: number }) {
 const pips: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
 };
 return (
  <svg viewBox="0 0 60 60" className="h-14 w-14" aria-hidden="true">
   <rect x="3" y="3" width="54" height="54" rx="10" fill="#f5ead2" stroke="#8a6a10" strokeWidth="3" />
   {(pips[value] ?? []).map(([x, y], i) => (
    <circle key={i} cx={15 + x * 15} cy={15 + y * 15} r="6" fill={value === 1 ? "#c81e3a" : "#1c1238"} />
   ))}
  </svg>
 );
}
