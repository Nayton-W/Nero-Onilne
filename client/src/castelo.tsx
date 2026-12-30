import { useEffect, useRef, useState } from "react";
import casteloImg from "./assets/castelo-magia.webp";
import salaoImg from "./assets/salao-principal.webp";

/* ============================================================
   Expansão: Castelo de Magia — homenagem ao universo de
   Harry Potter dentro do Nero Online. Arte própria do jogo.
   Entrar no castelo, Salão Principal com bandeironas e mural
   das casas, Chapéu Seletor, 4 casas com bônus, sala comunal,
   aulas de feitiços com gestos, quadribol jogável e a Copa
   das Casas. Pontos/recompensas entram no progresso principal.
   ============================================================ */

export interface HouseBonus { damage: number; hp: number; defense: number; crit: number; speed: number; dodge: number; mana: number }
export interface HouseDef {
 id: string; name: string; animal: string; animalName: string; trait: string; desc: string;
 color: string; dark: string; accent: string; bonusText: string; bonus: HouseBonus; basePoints: number;
 roomName: string; roomDesc: string;
}
const NO_BONUS: HouseBonus = { damage: 0, hp: 0, defense: 0, crit: 0, speed: 0, dodge: 0, mana: 0 };

export const HOUSES: HouseDef[] = [
 {
  id: "grifinoria", name: "Grifinória", animal: "🦁", animalName: "Leão", trait: "Coragem e ousadia",
  desc: "Para quem encara o perigo de frente. A casa dos bravos de coração.",
  color: "#c81e2b", dark: "#4a0a10", accent: "#f4c542",
  bonusText: "+10 de dano e +4 de velocidade", bonus: { ...NO_BONUS, damage: 10, speed: 4 }, basePoints: 128,
  roomName: "Torre da Grifinória", roomDesc: "Poltronas vermelhas diante da lareira, tapeçarias de leões e a vista mais alta do castelo.",
 },
 {
  id: "sonserina", name: "Sonserina", animal: "🐍", animalName: "Serpente", trait: "Astúcia e ambição",
  desc: "Para quem joga para vencer. Estratégia, poder e sangue-frio.",
  color: "#1a7a4a", dark: "#06281a", accent: "#c0c8d4",
  bonusText: "+6% de crítico e +6 de dano", bonus: { ...NO_BONUS, crit: 0.06, damage: 6 }, basePoints: 142,
  roomName: "Masmorras da Sonserina", roomDesc: "Luz verde sob o lago, couro escuro e silêncio de quem está sempre tramando o próximo passo.",
 },
 {
  id: "corvinal", name: "Corvinal", animal: "🦅", animalName: "Águia", trait: "Sabedoria e criatividade",
  desc: "Para mentes afiadas. Quem pensa antes de lançar o feitiço.",
  color: "#1d4e9e", dark: "#0a1e42", accent: "#cd7f32",
  bonusText: "+60 de mana e +5 de dano", bonus: { ...NO_BONUS, mana: 60, damage: 5 }, basePoints: 117,
  roomName: "Torre da Corvinal", roomDesc: "Estrelas pintadas no teto, livros por todo lado e janelas para o céu inteiro.",
 },
 {
  id: "lufa-lufa", name: "Lufa-Lufa", animal: "🦡", animalName: "Texugo", trait: "Lealdade e paciência",
  desc: "Para quem nunca abandona os amigos. Trabalho duro e coração gigante.",
  color: "#e8a812", dark: "#3a2a04", accent: "#1c1c22",
  bonusText: "+120 de vida e +6 de defesa", bonus: { ...NO_BONUS, hp: 120, defense: 6 }, basePoints: 104,
  roomName: "Toca da Lufa-Lufa", roomDesc: "Perto das cozinhas, cheiro de bolo, plantas nas janelas e o sofá mais confortável do castelo.",
 },
];
export const houseOf = (id: string | null | undefined): HouseDef | null =>
 HOUSES.find((h) => h.id === id) ?? null;

type Dir = "up" | "down" | "left" | "right";
const DIR_ARROW: Record<Dir, string> = { up: "↑", down: "↓", left: "←", right: "→" };
const DIR_NAME: Record<Dir, string> = { up: "para cima", down: "para baixo", left: "para a esquerda", right: "para a direita" };

export interface SpellDef {
 id: string; name: string; effect: string; desc: string; color: string; seq: Dir[];
 points: number; coins: number; xp: number;
}
export const SPELLS: SpellDef[] = [
 { id: "lumos", name: "Lumos", effect: "Luz na ponta da varinha", desc: "O primeiro feitiço de todo bruxo: acende uma luz mágica.", color: "#ffe9a8", seq: ["up", "right", "up"], points: 8, coins: 40, xp: 30 },
 { id: "alohomora", name: "Alohomora", effect: "Abre fechaduras", desc: "Destranca portas e cadeados sem fazer barulho.", color: "#7dd3fc", seq: ["right", "down", "left", "up"], points: 10, coins: 55, xp: 40 },
 { id: "wingardium", name: "Wingardium Leviosa", effect: "Levita objetos", desc: "É Levi-Ô-sa, não LeviosÁ! Faz as coisas flutuarem.", color: "#c084fc", seq: ["up", "left", "up", "right", "up"], points: 14, coins: 80, xp: 60 },
 { id: "accio", name: "Accio", effect: "Atrai objetos", desc: "Chama qualquer objeto direto para a sua mão.", color: "#4ade80", seq: ["left", "left", "right", "down", "right"], points: 14, coins: 80, xp: 60 },
 { id: "expelliarmus", name: "Expelliarmus", effect: "Desarma o oponente", desc: "O feitiço de duelo clássico: arranca a varinha do rival.", color: "#ff5d7a", seq: ["right", "up", "right", "down", "left", "right"], points: 18, coins: 110, xp: 85 },
 { id: "expecto", name: "Expecto Patronum", effect: "Invoca um guardião de luz", desc: "O feitiço mais difícil: um animal de luz prateada que te protege.", color: "#e0f2fe", seq: ["up", "right", "down", "right", "up", "left", "up"], points: 26, coins: 170, xp: 130 },
];

const HAT_QUESTIONS: { q: string; options: { text: string; house: string }[] }[] = [
 {
  q: "Um dragão bloqueia a ponte do castelo. Você…",
  options: [
   { text: "Avanço de varinha em punho, sem medo!", house: "grifinoria" },
   { text: "Procuro o ponto fraco dele e negocio vantagem.", house: "sonserina" },
   { text: "Lembro do livro sobre dragões e uso a fraqueza certa.", house: "corvinal" },
   { text: "Protejo meus amigos e a gente passa junto.", house: "lufa-lufa" },
  ],
 },
 {
  q: "Na aula de poções, o que mais importa para você?",
  options: [
   { text: "Testar logo e ver a explosão (controlada).", house: "grifinoria" },
   { text: "Ser o melhor da turma e impressionar o professor.", house: "sonserina" },
   { text: "Entender cada ingrediente e inventar uma receita nova.", house: "corvinal" },
   { text: "Ajudar meu colega que está perdido na receita.", house: "lufa-lufa" },
  ],
 },
 {
  q: "Escolha um tesouro escondido no castelo:",
  options: [
   { text: "Uma espada lendária cravada na pedra.", house: "grifinoria" },
   { text: "Um medalhão que dá poder a quem o usa.", house: "sonserina" },
   { text: "Um livro que responde qualquer pergunta.", house: "corvinal" },
   { text: "Uma sala cheia de comida e amigos esperando.", house: "lufa-lufa" },
  ],
 },
];

const QUIZ: { q: string; options: string[]; answer: number }[] = [
 { q: "Qual feitiço acende a ponta da varinha?", options: ["Lumos", "Accio", "Alohomora"], answer: 0 },
 { q: "No quadribol, quantos pontos vale pegar o pomo de ouro?", options: ["10 pontos", "50 pontos", "150 pontos"], answer: 2 },
 { q: "Qual animal representa a Sonserina?", options: ["Leão", "Serpente", "Águia"], answer: 1 },
 { q: "Wingardium Leviosa faz o quê?", options: ["Abre portas", "Levita objetos", "Apaga a luz"], answer: 1 },
 { q: "Quais são as cores da Corvinal?", options: ["Vermelho e ouro", "Verde e prata", "Azul e bronze"], answer: 2 },
 { q: "Expecto Patronum invoca…", options: ["Um guardião de luz", "Uma vassoura", "Um dragão"], answer: 0 },
];

const ROOM_TALKS = [
 "Ouviu? O pomo de ouro foi visto voando perto das torres hoje cedo!",
 "A Sonserina está na frente da Copa… a gente precisa reagir nas aulas!",
 "Treinei Wingardium Leviosa a tarde toda. Minha pena voou até o teto!",
 "O Chapéu Seletor quase me mandou para outra casa. Ainda bem que ele ouviu meu coração.",
 "Amanhã tem treino de quadribol. Traz sua vassoura mais rápida!",
];

export interface CastleAward {
 points: number; coins: number; xp: number; label: string;
 spellId?: string; quidditch?: "win" | "loss"; milestoneId?: string;
}

interface CasteloProps {
 heroName: string;
 heroImg: string;
 houseId: string | null;
 housePoints: Record<string, number>;
 learnedSpells: string[];
 spellCasts: number;
 quidditchWins: number;
 quidditchLosses: number;
 houseMilestones: string[];
 onChooseHouse: (houseId: string) => void;
 onAward: (award: CastleAward) => void;
 onRest: () => void;
 onExit: () => void;
}

type CastleView = "portao" | "salao" | "casas" | "sala" | "aulas" | "quadribol" | "copa";

function Crest({ house, size = 54 }: { house: HouseDef; size?: number }) {
 return (
  <span
   aria-hidden="true"
   className="relative inline-flex shrink-0 items-center justify-center"
   style={{
    width: size, height: size * 1.18,
    background: `linear-gradient(180deg, ${house.color}, ${house.dark})`,
    border: `2px solid ${house.accent}`,
    clipPath: "polygon(50% 0, 100% 12%, 100% 62%, 50% 100%, 0 62%, 0 12%)",
    boxShadow: `0 0 16px ${house.color}88`,
    fontSize: size * 0.52,
   }}
  >
   <span style={{ transform: "translateY(-8%)" }}>{house.animal}</span>
  </span>
 );
}

function Hourglass({ house, points, max }: { house: HouseDef; points: number; max: number }) {
 const pct = max > 0 ? Math.max(6, Math.round((points / max) * 100)) : 6;
 return (
  <div className="flex flex-col items-center gap-0.5" aria-hidden="true">
   <div className="relative h-20 w-9 overflow-hidden border-2 border-[#c9a227] bg-black/70"
    style={{ clipPath: "polygon(8% 0, 92% 0, 62% 46%, 92% 100%, 8% 100%, 38% 54%)" }}>
    <div className="absolute bottom-0 left-0 right-0 transition-all duration-700"
     style={{ height: `${pct}%`, background: `linear-gradient(180deg, ${house.accent}, ${house.color})` }} />
   </div>
   <span className="text-base leading-none">{house.animal}</span>
  </div>
 );
}

export function Castelo(props: CasteloProps) {
 const { heroName, heroImg, houseId, housePoints, learnedSpells, onChooseHouse, onAward, onRest, onExit } = props;
 const [view, setView] = useState<CastleView>("portao");
 const myHouse = houseOf(houseId);
 const pointsOf = (h: HouseDef) => h.basePoints + (housePoints[h.id] ?? 0);
 const ranking = [...HOUSES].sort((a, b) => pointsOf(b) - pointsOf(a));
 const maxPoints = Math.max(...HOUSES.map(pointsOf), 1);
 const leader = ranking[0] ?? HOUSES[0]!;

 /* Chapéu Seletor */
 const [hatStep, setHatStep] = useState(-1); // -1 intro, 0..2 perguntas, 3 pensando, 4 resultado
 const [hatVotes, setHatVotes] = useState<Record<string, number>>({});
 const [hatResult, setHatResult] = useState<HouseDef | null>(null);
 function answerHat(house: string) {
  const votes = { ...hatVotes, [house]: (hatVotes[house] ?? 0) + 1 };
  setHatVotes(votes);
  if (hatStep < HAT_QUESTIONS.length - 1) { setHatStep(hatStep + 1); return; }
  setHatStep(3);
  const winner = [...HOUSES].sort((a, b) => (votes[b.id] ?? 0) - (votes[a.id] ?? 0))[0] ?? HOUSES[0]!;
  setTimeout(() => { setHatResult(winner); setHatStep(4); }, 1800);
 }
 function startCeremony() { setHatVotes({}); setHatResult(null); setHatStep(0); }

 /* Sala comunal */
 const [talkIdx, setTalkIdx] = useState(0);
 const [quizIdx, setQuizIdx] = useState(0);
 const [quizMsg, setQuizMsg] = useState("");
 const [quizDone, setQuizDone] = useState<number[]>([]);
 function answerQuiz(opt: number) {
  const q = QUIZ[quizIdx];
  if (!q || quizDone.includes(quizIdx)) return;
  if (opt === q.answer) {
   setQuizDone([...quizDone, quizIdx]);
   setQuizMsg("Resposta certa! O professor premiou sua casa.");
   onAward({ points: 5, coins: 25, xp: 20, label: `📚 Quiz da sala comunal: resposta certa! +5 pontos para ${myHouse?.name ?? "sua casa"}, +25 NP e +20 XP.` });
  } else {
   setQuizMsg("Não foi dessa vez… tenta outra resposta!");
  }
 }

 const navBtn = (target: CastleView, icon: string, label: string, sub: string) => (
  <button key={target} type="button" onClick={() => setView(target)}
   aria-current={view === target ? "page" : undefined}
   className={`premium-chip flex min-h-[76px] flex-col items-center justify-center gap-0.5 px-2 py-2 text-center ${view === target ? "border-[#ffc93c] text-[#ffe9a8]" : "text-[#e9d5ff]"}`}>
   <span className="text-2xl leading-none" aria-hidden="true">{icon}</span>
   <span className="text-[11px] font-black uppercase leading-tight tracking-wide">{label}</span>
   <span className="text-[10px] font-bold leading-tight text-[var(--dim)]">{sub}</span>
  </button>
 );

 const mural = (
  <div className="premium-panel p-3">
   <h2 className="premium-title text-center text-lg font-black uppercase">🏆 Mural das Casas</h2>
   <p className="pb-2 text-center text-[11px] font-bold text-[var(--dim)]">
    Copa das Casas · líder: <b style={{ color: leader.accent }}>{leader.animal} {leader.name}</b> com {pointsOf(leader)} pontos
   </p>
   <div className="flex items-end justify-around pb-1" aria-hidden="true">
    {HOUSES.map((h) => <Hourglass key={h.id} house={h} points={pointsOf(h)} max={maxPoints} />)}
   </div>
   <ol className="space-y-1.5">
    {ranking.map((h, i) => (
     <li key={h.id}
      className={`flex items-center gap-2 border px-2 py-1.5 ${myHouse?.id === h.id ? "bg-black/70" : "border-[#33265e] bg-black/45"}`}
      style={myHouse?.id === h.id ? { borderColor: h.accent, boxShadow: `0 0 14px ${h.color}66` } : undefined}>
      <span className="w-6 text-center text-sm font-black text-[#ffe9a8]">{i + 1}º</span>
      <Crest house={h} size={30} />
      <span className="min-w-0 flex-1">
       <span className="block truncate text-sm font-black" style={{ color: h.accent }}>
        {h.name}{myHouse?.id === h.id ? " · sua casa" : ""}{i === 0 ? " 👑" : ""}
       </span>
       <span className="mt-0.5 block h-2 overflow-hidden rounded bg-black/80">
        <span className="block h-full transition-all duration-700" style={{ width: `${Math.round((pointsOf(h) / maxPoints) * 100)}%`, background: `linear-gradient(90deg, ${h.dark}, ${h.color}, ${h.accent})` }} />
       </span>
      </span>
      <span className="text-base font-black text-white">{pointsOf(h)}<span className="text-[10px] text-[var(--dim)]"> pts</span></span>
     </li>
    ))}
   </ol>
  </div>
 );

 return (
  <section aria-label="Castelo de Magia: expansão das casas, feitiços e quadribol" className="screen-in pb-4">
   <div className="flex items-center gap-2 pt-1">
    <button type="button" onClick={view === "portao" ? onExit : () => setView("salao")}
     className="ornate-btn shrink-0 px-3 py-2 text-xs font-black uppercase tracking-wide"
     aria-label={view === "portao" ? "Voltar ao Mundo do Nero" : "Voltar ao Salão Principal"}>
     ← {view === "portao" ? "Mundo" : "Salão"}
    </button>
    <h1 className="premium-title min-w-0 flex-1 text-center text-[21px] font-black uppercase leading-tight">
     🏰 Castelo de Magia
    </h1>
    {myHouse ? (
     <span className="flex shrink-0 items-center gap-1 border px-1.5 py-1" style={{ borderColor: myHouse.accent, background: myHouse.dark }}
      aria-label={`Sua casa: ${myHouse.name}, ${pointsOf(myHouse)} pontos`}>
      <span aria-hidden="true">{myHouse.animal}</span>
      <span className="text-[11px] font-black" style={{ color: myHouse.accent }}>{pointsOf(myHouse)} pts</span>
     </span>
    ) : (
     <span className="shrink-0 border border-[#4a3a8f] bg-black/60 px-2 py-1 text-[11px] font-black text-[var(--dim)]">sem casa</span>
    )}
   </div>
   <p className="pb-2 text-center text-[11px] font-bold text-[var(--dim)]">
    Expansão em homenagem ao universo de Harry Potter · arte própria do Nero Online
   </p>

   {view !== "portao" && (
    <nav className="grid grid-cols-3 gap-1.5 pb-2 sm:grid-cols-6" aria-label="Lugares do castelo">
     {navBtn("salao", "🕯️", "Salão", "mural das casas")}
     {navBtn("casas", "🎩", "Casas", myHouse ? myHouse.name : "Chapéu Seletor")}
     {navBtn("sala", "🛋️", "Minha Sala", myHouse ? "sala comunal" : "escolha a casa")}
     {navBtn("aulas", "🪄", "Feitiços", `${learnedSpells.length}/${SPELLS.length} aprendidos`)}
     {navBtn("quadribol", "🧹", "Quadribol", `${props.quidditchWins}V · ${props.quidditchLosses}D`)}
     {navBtn("copa", "🏆", "Copa", `${leader.name} lidera`)}
    </nav>
   )}

   {view === "portao" && (
    <div>
     <div className="ornate-frame relative overflow-hidden">
      <img src={casteloImg} alt="Castelo de magia sobre a colina ao entardecer, com os estandartes vermelho, verde, azul e amarelo das quatro casas e o lago refletindo as luzes"
       className="h-[52dvh] min-h-[340px] w-full object-cover object-[62%_38%]" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/55 to-transparent p-3 pt-14">
       <p className="text-center text-sm font-bold text-[#e9d5ff]">
        {myHouse
         ? <>Bem-vindo de volta, {heroName}! A <b style={{ color: myHouse.accent }}>{myHouse.animal} {myHouse.name}</b> espera por você lá dentro.</>
         : <>Uma carta chegou para você, {heroName}: <b className="text-[#ffe9a8]">você foi aceito na escola de magia!</b> Entre e descubra sua casa.</>}
       </p>
       <button type="button" onClick={() => setView(myHouse ? "salao" : "casas")}
        className="premium-btn mt-2 w-full py-3.5 text-base font-black uppercase tracking-widest">
        ✨ Entrar no castelo
       </button>
      </div>
     </div>
     <div className="grid grid-cols-4 gap-1.5 pt-2" aria-label="As quatro casas">
      {HOUSES.map((h) => (
       <button key={h.id} type="button" onClick={() => setView("casas")}
        aria-label={`Casa ${h.name}, ${h.trait}, ${pointsOf(h)} pontos. Toque para conhecer as casas`}
        className="flex flex-col items-center gap-1 border px-1 py-2 transition active:scale-95"
        style={{ borderColor: h.accent, background: `linear-gradient(180deg, ${h.dark}, #07040f)` }}>
        <Crest house={h} size={40} />
        <span className="text-[10.5px] font-black uppercase leading-tight" style={{ color: h.accent }}>{h.name}</span>
        <span className="text-[10px] font-bold text-[var(--dim)]">{pointsOf(h)} pts</span>
       </button>
      ))}
     </div>
     <div className="grid grid-cols-3 gap-1.5 pt-2">
      {navBtn("aulas", "🪄", "Feitiços", "aulas e gestos")}
      {navBtn("quadribol", "🧹", "Quadribol", "pegue o pomo!")}
      {navBtn("copa", "🏆", "Copa das Casas", "mural e prêmios")}
     </div>
    </div>
   )}

   {view === "salao" && (
    <div className="space-y-2">
     <div className="ornate-frame relative overflow-hidden">
      <img src={salaoImg} alt="Salão Principal do castelo: mesas compridas, velas flutuando sob o teto estrelado e as bandeironas das quatro casas — leão vermelho, serpente verde, texugo amarelo e águia azul"
       className="h-[42dvh] min-h-[270px] w-full object-cover object-[50%_42%]" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/50 to-transparent p-3 pt-12">
       <h2 className="premium-title text-center text-xl font-black uppercase">Salão Principal</h2>
       <p className="text-center text-xs font-bold text-[#e9d5ff]">
        Velas flutuantes, teto de estrelas e as bandeironas das quatro casas.
        {myHouse ? <> Sua mesa é a da <b style={{ color: myHouse.accent }}>{myHouse.name}</b>.</> : " Escolha sua casa para sentar à mesa!"}
       </p>
      </div>
     </div>
     {mural}
     <div className="grid grid-cols-2 gap-1.5">
      <button type="button" onClick={() => setView(myHouse ? "sala" : "casas")} className="premium-btn py-3 text-sm font-black uppercase tracking-wide">
       {myHouse ? `🛋️ ${myHouse.roomName}` : "🎩 Cerimônia do Chapéu Seletor"}
      </button>
      <button type="button" onClick={() => setView("aulas")} className="ornate-btn py-3 text-sm font-black uppercase tracking-wide">🪄 Aula de feitiços</button>
      <button type="button" onClick={() => setView("quadribol")} className="ornate-btn py-3 text-sm font-black uppercase tracking-wide">🧹 Jogar quadribol</button>
      <button type="button" onClick={() => setView("portao")} className="ornate-btn py-3 text-sm font-black uppercase tracking-wide">🌙 Sair para o lago</button>
     </div>
    </div>
   )}

   {view === "casas" && (
    <div className="space-y-2">
     <div className="premium-panel p-3 text-center">
      <div className={`mx-auto w-fit ${hatStep === 3 ? "dice-rolling" : "anim-idle"}`} aria-hidden="true">
       <svg width="110" height="118" viewBox="0 0 110 118" role="img" aria-label="Chapéu Seletor">
        <path d="M55 4 C62 26 74 40 82 62 L88 92 L22 92 L28 60 C34 38 46 24 55 4 Z" fill="#5a4632" stroke="#2e2114" strokeWidth="3" />
        <path d="M30 66 Q55 78 80 66 L84 92 L26 92 Z" fill="#4a3826" />
        <ellipse cx="55" cy="98" rx="52" ry="13" fill="#3a2a1a" stroke="#241708" strokeWidth="3" />
        <path d="M38 52 q6 -6 12 0 M60 52 q6 -6 12 0" stroke="#1c1206" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M40 74 Q55 84 70 74" stroke="#1c1206" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M28 88 Q55 98 82 88" stroke="#8a6a10" strokeWidth="5" fill="none" />
       </svg>
      </div>
      <h2 className="premium-title text-xl font-black uppercase">Chapéu Seletor</h2>
      {hatStep === -1 && (
       <>
        <p className="py-1 text-sm font-bold text-[#e9d5ff]">
         {myHouse
          ? <>Você já é da <b style={{ color: myHouse.accent }}>{myHouse.animal} {myHouse.name}</b>. Quer refazer a cerimônia ou trocar de casa?</>
          : "Sente-se no banquinho, Nayton. Vou olhar dentro da sua cabeça e dizer a sua casa!"}
        </p>
        <button type="button" onClick={startCeremony} className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
         🎩 Começar a cerimônia de seleção
        </button>
       </>
      )}
      {hatStep >= 0 && hatStep < HAT_QUESTIONS.length && (
       <div className="text-left">
        <p className="pb-1 text-center text-[11px] font-black uppercase tracking-widest text-[var(--dim)]">
         Pergunta {hatStep + 1} de {HAT_QUESTIONS.length}
        </p>
        <p className="pb-2 text-center text-base font-black text-[#ffe9a8]">“{HAT_QUESTIONS[hatStep]!.q}”</p>
        <div className="space-y-1.5">
         {HAT_QUESTIONS[hatStep]!.options.map((opt) => (
          <button key={opt.text} type="button" onClick={() => answerHat(opt.house)}
           className="premium-chip w-full px-3 py-2.5 text-left text-sm font-bold text-[#e9d5ff]">
           {opt.text}
          </button>
         ))}
        </div>
       </div>
      )}
      {hatStep === 3 && (
       <p className="py-3 text-base font-black text-[#ffe9a8]" role="status">
        “Hmm… difícil, muito difícil… coragem, ambição, mente afiada… onde te coloco?”
       </p>
      )}
      {hatStep === 4 && hatResult && (
       <div role="status">
        <p className="text-sm font-bold text-[#e9d5ff]">O Chapéu Seletor gritou para o salão inteiro:</p>
        <div className="flex items-center justify-center gap-3 py-2">
         <Crest house={hatResult} size={64} />
         <span className="text-3xl font-black uppercase" style={{ color: hatResult.accent, textShadow: `0 0 22px ${hatResult.color}` }}>
          {hatResult.name}!
         </span>
        </div>
        <p className="pb-2 text-sm font-bold text-[var(--dim)]">{hatResult.trait} · bônus: {hatResult.bonusText}</p>
        <button type="button"
         onClick={() => { onChooseHouse(hatResult.id); setHatStep(-1); setView("sala"); }}
         className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
         {hatResult.animal} Entrar para a {hatResult.name}
        </button>
        <button type="button" onClick={() => setHatStep(-1)}
         className="mt-1.5 w-full border border-[#4a3a8f] bg-black/60 py-2 text-xs font-black uppercase text-[var(--dim)]">
         Prefiro escolher outra casa abaixo
        </button>
       </div>
      )}
     </div>

     <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Escolher casa diretamente">
      {HOUSES.map((h) => {
       const mine = myHouse?.id === h.id;
       return (
        <article key={h.id} className="border-2 p-3"
         style={{ borderColor: h.accent, background: `linear-gradient(165deg, ${h.dark}, #07040f 78%)`, boxShadow: mine ? `0 0 22px ${h.color}88` : undefined }}>
         <div className="flex items-center gap-3">
          <Crest house={h} size={56} />
          <div className="min-w-0 flex-1">
           <h3 className="text-lg font-black uppercase leading-tight" style={{ color: h.accent }}>{h.name}</h3>
           <p className="text-[11px] font-black uppercase tracking-wide text-[#e9d5ff]">{h.animalName} · {h.trait}</p>
           <p className="text-[11px] font-bold text-[var(--dim)]">{pointsOf(h)} pontos na Copa{ranking[0]?.id === h.id ? " · 👑 líder" : ""}</p>
          </div>
         </div>
         <p className="py-1.5 text-[13px] font-bold leading-snug text-[#e9d5ff]">{h.desc}</p>
         <p className="pb-2 text-xs font-black" style={{ color: h.accent }}>✦ Bônus da casa: {h.bonusText} (vale no jogo inteiro)</p>
         <button type="button" disabled={mine}
          onClick={() => { onChooseHouse(h.id); setView("sala"); }}
          aria-label={mine ? `Você já é da casa ${h.name}` : `Escolher a casa ${h.name}`}
          className={mine ? "w-full border border-[#4ade80] bg-[#12291a] py-2.5 text-sm font-black uppercase text-[#a7f3c4]" : "premium-btn w-full py-2.5 text-sm font-black uppercase tracking-wide"}>
          {mine ? "✓ Sua casa" : `Entrar para a ${h.name}`}
         </button>
        </article>
       );
      })}
     </div>
     {mural}
    </div>
   )}

   {view === "sala" && (
    myHouse ? (
     <div className="space-y-2">
      <div className="ornate-frame relative overflow-hidden p-3"
       style={{ background: `linear-gradient(170deg, ${myHouse.dark}, #0a0618 72%)` }}>
       <div className="flex items-center gap-3">
        <img src={heroImg} alt={`${heroName} na sala comunal da ${myHouse.name}`}
         className="h-20 w-16 shrink-0 border-2 object-cover object-top" style={{ borderColor: myHouse.accent }} />
        <div className="min-w-0 flex-1">
         <h2 className="text-xl font-black uppercase leading-tight" style={{ color: myHouse.accent }}>
          {myHouse.animal} {myHouse.roomName}
         </h2>
         <p className="text-[13px] font-bold leading-snug text-[#e9d5ff]">{myHouse.roomDesc}</p>
         <p className="pt-0.5 text-xs font-black" style={{ color: myHouse.accent }}>
          {myHouse.name} · {pointsOf(myHouse)} pontos · bônus ativo: {myHouse.bonusText}
         </p>
        </div>
        <Crest house={myHouse} size={52} />
       </div>
       <div className="flex items-end justify-center gap-6 pt-3" aria-hidden="true">
        <svg width="120" height="86" viewBox="0 0 120 86">
         <rect x="14" y="10" width="92" height="66" fill="#241640" stroke="#8a6a10" strokeWidth="3" />
         <rect x="30" y="26" width="60" height="50" fill="#0a0618" />
         <path className="torch-flame" d="M60 34 C70 48 74 56 68 68 C64 76 56 76 52 68 C46 56 50 48 60 34Z" fill="#ff8a00" />
         <path className="torch-flame" d="M60 48 C65 56 66 62 62 68 C59 72 55 70 54 64 C53 58 56 53 60 48Z" fill="#ffd76a" />
         <rect x="34" y="72" width="52" height="6" fill="#5a3a1a" />
        </svg>
        <div className="pb-1 text-center">
         <span className="block text-4xl" aria-hidden="true">🛋️</span>
         <span className="text-[10px] font-black uppercase text-[var(--dim)]">sua poltrona</span>
        </div>
       </div>
       <div className="grid grid-cols-2 gap-1.5 pt-2">
        <button type="button" onClick={onRest} className="premium-btn py-2.5 text-sm font-black uppercase tracking-wide">
         🔥 Descansar na lareira
        </button>
        <button type="button" onClick={() => setTalkIdx((talkIdx + 1) % ROOM_TALKS.length)}
         className="ornate-btn py-2.5 text-sm font-black uppercase tracking-wide">
         💬 Conversar com colegas
        </button>
       </div>
       <p className="pt-2 text-center text-[13px] font-bold italic text-[#e9d5ff]" role="status">
        “{ROOM_TALKS[talkIdx]}”
       </p>
      </div>

      <div className="premium-panel p-3">
       <h3 className="premium-title text-center text-base font-black uppercase">📚 Quiz da sala comunal</h3>
       <p className="pb-2 text-center text-[11px] font-bold text-[var(--dim)]">
        Acerte e ganhe +5 pontos para a {myHouse.name} · {quizDone.length}/{QUIZ.length} respondidas
       </p>
       <p className="pb-2 text-center text-sm font-black text-[#ffe9a8]">{QUIZ[quizIdx]!.q}</p>
       <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {QUIZ[quizIdx]!.options.map((opt, i) => (
         <button key={opt} type="button" onClick={() => answerQuiz(i)}
          disabled={quizDone.includes(quizIdx)}
          className="premium-chip px-2 py-2.5 text-sm font-black text-[#e9d5ff] disabled:opacity-50">
          {opt}
         </button>
        ))}
       </div>
       {quizMsg && <p className="pt-2 text-center text-[13px] font-black text-[#7be2a8]" role="status">{quizMsg}</p>}
       <button type="button"
        onClick={() => { setQuizIdx((quizIdx + 1) % QUIZ.length); setQuizMsg(""); }}
        className="ornate-btn mt-2 w-full py-2 text-xs font-black uppercase tracking-wide">
        Próxima pergunta →
       </button>
      </div>
      {mural}
     </div>
    ) : (
     <div className="premium-panel p-4 text-center">
      <p className="text-5xl" aria-hidden="true">🎩</p>
      <h2 className="premium-title pt-1 text-xl font-black uppercase">Você ainda não tem casa!</h2>
      <p className="py-2 text-sm font-bold text-[#e9d5ff]">
       Passe pela cerimônia do Chapéu Seletor para ganhar sua sala comunal, o bônus da casa e começar a pontuar na Copa.
      </p>
      <button type="button" onClick={() => setView("casas")} className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
       🎩 Ir para a cerimônia de seleção
      </button>
     </div>
    )
   )}

   {view === "aulas" && (
    <SpellLessons
     myHouse={myHouse}
     learnedSpells={learnedSpells}
     spellCasts={props.spellCasts}
     onAward={onAward}
     onNeedHouse={() => setView("casas")}
    />
   )}

   {view === "quadribol" && (
    <Quidditch
     myHouse={myHouse}
     heroName={heroName}
     heroImg={heroImg}
     wins={props.quidditchWins}
     losses={props.quidditchLosses}
     onAward={onAward}
     onNeedHouse={() => setView("casas")}
    />
   )}

   {view === "copa" && (
    <CopaView
     myHouse={myHouse}
     pointsOf={pointsOf}
     ranking={ranking}
     milestones={props.houseMilestones}
     mural={mural}
     onAward={onAward}
     onNeedHouse={() => setView("casas")}
     goPlay={(v) => setView(v)}
    />
   )}
  </section>
 );
}

/* ---------------- Aulas de feitiços: gestos com a varinha ---------------- */

function SpellLessons({ myHouse, learnedSpells, spellCasts, onAward, onNeedHouse }: {
 myHouse: HouseDef | null;
 learnedSpells: string[];
 spellCasts: number;
 onAward: (a: CastleAward) => void;
 onNeedHouse: () => void;
}) {
 const [activeId, setActiveId] = useState<string | null>(null);
 const [idx, setIdx] = useState(0);
 const [timeLeft, setTimeLeft] = useState(0); // décimos de segundo
 const [msg, setMsg] = useState("Escolha um feitiço e repita o gesto da varinha na ordem certa, antes do tempo acabar!");
 const [flash, setFlash] = useState<string | null>(null);
 const active = SPELLS.find((s) => s.id === activeId) ?? null;
 const totalTime = active ? 40 + active.seq.length * 14 : 1;

 useEffect(() => {
  if (!activeId) return;
  const t = setInterval(() => {
   setTimeLeft((v) => {
    if (v <= 1) {
     clearInterval(t);
     setIdx(0);
     setMsg("⏰ O tempo acabou e a magia se desfez… respire e tente o gesto de novo!");
     return 0;
    }
    return v - 1;
   });
  }, 100);
  return () => clearInterval(t);
 }, [activeId]);

 function start(spell: SpellDef) {
  setActiveId(spell.id);
  setIdx(0);
  setTimeLeft(40 + spell.seq.length * 14);
  setFlash(null);
  setMsg(`Varinha erguida! Faça o gesto de ${spell.name}: ${spell.seq.map((d) => DIR_ARROW[d]).join(" ")}`);
 }

 function press(dir: Dir) {
  if (!active || timeLeft <= 0) return;
  const expected = active.seq[idx];
  if (dir !== expected) {
   setIdx(0);
   setMsg(`💥 Faísca errada! O gesto recomeça: ${active.seq.map((d) => DIR_ARROW[d]).join(" ")}`);
   return;
  }
  const next = idx + 1;
  if (next < active.seq.length) { setIdx(next); return; }
  const learned = learnedSpells.includes(active.id);
  const speedBonus = timeLeft > totalTime * 0.55 ? 5 : 0;
  const points = (learned ? Math.ceil(active.points / 2) : active.points) + speedBonus;
  setFlash(active.color);
  setActiveId(null);
  setIdx(0);
  setMsg(learned
   ? `✨ ${active.name}! Gesto perfeito${speedBonus ? " e rapidíssimo (+5 pts)" : ""}. +${points} pontos para a ${myHouse?.name ?? "sua casa"}!`
   : `🎓 Você aprendeu ${active.name}! ${active.effect}. +${points} pontos para a ${myHouse?.name ?? "sua casa"}!`);
  onAward({
   points, coins: active.coins, xp: active.xp, spellId: active.id,
   label: `🪄 ${learned ? "Feitiço lançado" : "Novo feitiço aprendido"}: ${active.name}! +${points} pontos para a ${myHouse?.name ?? "casa"}, +${active.coins} NP e +${active.xp} XP.`,
  });
 }

 if (!myHouse) {
  return (
   <div className="premium-panel p-4 text-center">
    <p className="text-5xl" aria-hidden="true">🪄</p>
    <h2 className="premium-title pt-1 text-xl font-black uppercase">Aulas de Feitiços</h2>
    <p className="py-2 text-sm font-bold text-[#e9d5ff]">
     Para pontuar nas aulas, você precisa de uma casa. Passe pelo Chapéu Seletor primeiro!
    </p>
    <button type="button" onClick={onNeedHouse} className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
     🎩 Escolher minha casa
    </button>
   </div>
  );
 }

 return (
  <div className="space-y-2">
   <div className="premium-panel relative overflow-hidden p-3 text-center">
    {flash && (
     <div aria-hidden="true" className="spell-flash pointer-events-none absolute inset-0"
      style={{ background: `radial-gradient(circle at 50% 38%, ${flash}cc, transparent 65%)` }} />
    )}
    <h2 className="premium-title relative text-xl font-black uppercase">🪄 Aulas de Feitiços</h2>
    <p className="relative pb-1 text-[11px] font-bold text-[var(--dim)]">
     {learnedSpells.length}/{SPELLS.length} feitiços aprendidos · {spellCasts} lançamentos · valendo pontos para a {myHouse.name}
    </p>
    <p className="relative min-h-[40px] text-sm font-black text-[#ffe9a8]" role="status">{msg}</p>

    {active && (
     <div className="relative">
      <p className="text-lg font-black" style={{ color: active.color }}>{active.name} — {active.effect}</p>
      <div className="flex justify-center gap-1.5 py-2" aria-label={`Gesto: ${active.seq.map((d) => DIR_NAME[d]).join(", ")}. Você fez ${idx} de ${active.seq.length}`}>
       {active.seq.map((d, i) => (
        <span key={i} aria-hidden="true"
         className={`flex h-11 w-11 items-center justify-center border-2 text-2xl font-black transition ${i < idx ? "border-[#4ade80] bg-[#12291a] text-[#a7f3c4]" : i === idx ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_14px_rgba(255,201,60,0.6)]" : "border-[#4a3a8f] bg-black/60 text-[var(--dim)]"}`}>
         {DIR_ARROW[d]}
        </span>
       ))}
      </div>
      <div className="mx-auto h-3 max-w-sm overflow-hidden rounded border border-black bg-black/80" role="progressbar"
       aria-valuenow={Math.round((timeLeft / totalTime) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Tempo restante do gesto">
       <div className="h-full bg-gradient-to-r from-[#ff5d7a] via-[#ffc93c] to-[#4ade80] transition-all duration-100"
        style={{ width: `${Math.max(0, (timeLeft / totalTime) * 100)}%` }} />
      </div>
      <div className="mx-auto grid w-48 grid-cols-3 gap-1.5 pt-3" role="group" aria-label="Gestos da varinha">
       <span />
       <button type="button" onClick={() => press("up")} aria-label="Gesto para cima"
        className="premium-chip py-3 text-2xl font-black text-[#ffe9a8]">↑</button>
       <span />
       <button type="button" onClick={() => press("left")} aria-label="Gesto para a esquerda"
        className="premium-chip py-3 text-2xl font-black text-[#ffe9a8]">←</button>
       <button type="button" onClick={() => press("down")} aria-label="Gesto para baixo"
        className="premium-chip py-3 text-2xl font-black text-[#ffe9a8]">↓</button>
       <button type="button" onClick={() => press("right")} aria-label="Gesto para a direita"
        className="premium-chip py-3 text-2xl font-black text-[#ffe9a8]">→</button>
      </div>
      <button type="button" onClick={() => { setActiveId(null); setIdx(0); setMsg("Aula pausada. Escolha um feitiço quando estiver pronto."); }}
       className="mt-2 border border-[#4a3a8f] bg-black/60 px-4 py-1.5 text-xs font-black uppercase text-[var(--dim)]">
       Parar a aula
      </button>
     </div>
    )}
   </div>

   <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
    {SPELLS.map((spell) => {
     const learned = learnedSpells.includes(spell.id);
     return (
      <article key={spell.id} className="border bg-black/55 p-2.5" style={{ borderColor: learned ? spell.color : "#33265e" }}>
       <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-black leading-tight" style={{ color: spell.color }}>
         {learned ? "✓ " : ""}{spell.name}
        </h3>
        <span className="shrink-0 text-[11px] font-black text-[#ffe9a8]">
         +{learned ? Math.ceil(spell.points / 2) : spell.points} pts · {spell.coins} NP
        </span>
       </div>
       <p className="text-[12px] font-bold leading-snug text-[#e9d5ff]">{spell.effect}. {spell.desc}</p>
       <p className="py-1 text-sm font-black tracking-[0.3em] text-[var(--dim)]" aria-hidden="true">
        {spell.seq.map((d) => DIR_ARROW[d]).join("")}
       </p>
       <button type="button" onClick={() => start(spell)}
        aria-label={`${learned ? "Lançar de novo" : "Aprender"} o feitiço ${spell.name}`}
        className="ornate-btn w-full py-2 text-xs font-black uppercase tracking-wide">
        {learned ? "🪄 Lançar de novo" : "🎓 Aprender na aula"}
       </button>
      </article>
     );
    })}
   </div>
  </div>
 );
}

/* ---------------- Copa das Casas ---------------- */

const MILESTONES = [
 { id: "copa-180", pts: 180, coins: 300, xp: 200, label: "Bronze da Copa" },
 { id: "copa-260", pts: 260, coins: 600, xp: 400, label: "Prata da Copa" },
 { id: "copa-380", pts: 380, coins: 1200, xp: 800, label: "Ouro da Copa" },
 { id: "copa-550", pts: 550, coins: 2500, xp: 1600, label: "Taça Lendária" },
];

function CopaView({ myHouse, pointsOf, ranking, milestones, mural, onAward, onNeedHouse, goPlay }: {
 myHouse: HouseDef | null;
 pointsOf: (h: HouseDef) => number;
 ranking: HouseDef[];
 milestones: string[];
 mural: React.ReactNode;
 onAward: (a: CastleAward) => void;
 onNeedHouse: () => void;
 goPlay: (v: "aulas" | "quadribol" | "sala") => void;
}) {
 const leader = ranking[0] ?? HOUSES[0]!;
 const mine = myHouse ? pointsOf(myHouse) : 0;
 const leading = !!myHouse && leader.id === myHouse.id;
 return (
  <div className="space-y-2">
   <div className="premium-panel p-3 text-center">
    <p className={`text-6xl ${leading ? "anim-victory" : ""}`} aria-hidden="true">🏆</p>
    <h2 className="premium-title text-2xl font-black uppercase">Copa das Casas</h2>
    <p className="py-1 text-sm font-bold text-[#e9d5ff]" role="status">
     {leading
      ? <>👑 A <b style={{ color: myHouse!.accent }}>{myHouse!.name}</b> está liderando a Copa com {mine} pontos. O salão inteiro está com as suas cores!</>
      : myHouse
       ? <>A <b style={{ color: leader.accent }}>{leader.name}</b> lidera com {pointsOf(leader)} pontos. Sua casa, a <b style={{ color: myHouse.accent }}>{myHouse.name}</b>, tem {mine} — faltam {pointsOf(leader) - mine + 1} para virar o jogo!</>
       : "Escolha sua casa e comece a pontuar nas aulas, no quiz e no quadribol!"}
    </p>
    <p className="text-[11px] font-bold text-[var(--dim)]">
      Como pontuar: feitiços nas aulas · quiz na sala comunal · gols e pomo de ouro no quadribol
    </p>
    <div className="grid grid-cols-3 gap-1.5 pt-2">
     <button type="button" onClick={() => goPlay("aulas")} className="ornate-btn py-2.5 text-xs font-black uppercase">🪄 Feitiços</button>
     <button type="button" onClick={() => goPlay("quadribol")} className="premium-btn py-2.5 text-xs font-black uppercase">🧹 Quadribol</button>
     <button type="button" onClick={() => goPlay("sala")} className="ornate-btn py-2.5 text-xs font-black uppercase">📚 Quiz</button>
    </div>
   </div>
   {mural}
   <div className="premium-panel p-3">
    <h3 className="premium-title pb-2 text-center text-base font-black uppercase">🎁 Prêmios da temporada</h3>
    {!myHouse ? (
     <button type="button" onClick={onNeedHouse} className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
      🎩 Escolher minha casa para disputar
     </button>
    ) : (
     <div className="space-y-1.5">
      {MILESTONES.map((m) => {
       const claimed = milestones.includes(m.id);
       const reached = mine >= m.pts;
       return (
        <div key={m.id} className="flex items-center gap-2 border border-[#33265e] bg-black/50 px-2 py-2">
         <span className="text-2xl" aria-hidden="true">{claimed ? "✅" : reached ? "🎁" : "🔒"}</span>
         <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-[#ffe9a8]">{m.label} · {m.pts} pontos da {myHouse.name}</span>
          <span className="block text-[11px] font-bold text-[var(--dim)]">
           {claimed ? "Prêmio já coletado" : reached ? `Pronto! +${m.coins} NP e +${m.xp} XP` : `Você tem ${mine}/${m.pts} pontos`}
          </span>
         </span>
         <button type="button" disabled={!reached || claimed}
          onClick={() => onAward({
           points: 0, coins: m.coins, xp: m.xp, milestoneId: m.id,
           label: `🏆 ${m.label} da Copa das Casas! +${m.coins} NP e +${m.xp} XP para você, Nayton!`,
          })}
          aria-label={claimed ? `${m.label} já coletado` : reached ? `Coletar ${m.label}: ${m.coins} NP e ${m.xp} XP` : `${m.label} bloqueado: faltam ${m.pts - mine} pontos`}
          className="premium-btn shrink-0 px-3 py-2 text-xs font-black uppercase disabled:opacity-50">
          {claimed ? "Coletado" : "Coletar"}
         </button>
        </div>
       );
      })}
     </div>
    )}
   </div>
  </div>
 );
}

/* ---------------- Quadribol jogável ----------------
   Arraste a vassoura pelo campo (ou use as setas do teclado),
   arremesse a goles nos aros com a barra de força e persiga
   o pomo de ouro: pegá-lo vale 150 e encerra a partida. */

function Quidditch({ myHouse, heroName, heroImg, wins, losses, onAward, onNeedHouse }: {
 myHouse: HouseDef | null;
 heroName: string;
 heroImg: string;
 wins: number;
 losses: number;
 onAward: (a: CastleAward) => void;
 onNeedHouse: () => void;
}) {
 const rival = HOUSES.find((h) => h.id !== myHouse?.id) ?? HOUSES[1]!;
 const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
 const [score, setScore] = useState(0);
 const [rivalScore, setRivalScore] = useState(0);
 const [timeLeft, setTimeLeft] = useState(45);
 const [msg, setMsg] = useState("Arraste sua vassoura pelo campo, marque gols com a goles e pegue o pomo de ouro (150 pontos)!");
 const [hasQuaffle, setHasQuaffle] = useState(true);
 const [power, setPower] = useState(0);
 const [snitchCaught, setSnitchCaught] = useState(false);
 const fieldRef = useRef<HTMLDivElement | null>(null);
 const broomRef = useRef<HTMLDivElement | null>(null);
 const snitchRef = useRef<HTMLDivElement | null>(null);
 const posRef = useRef({ x: 22, y: 55 });
 const snitchPosRef = useRef({ x: 72, y: 30, vx: 0.55, vy: 0.4 });
 const draggingRef = useRef(false);
 const awardedRef = useRef(false);
 const stateRef = useRef({ phase, score, rivalScore });
 stateRef.current = { phase, score, rivalScore };

 function draw() {
  const field = fieldRef.current;
  if (!field) return;
  const w = field.clientWidth, h = field.clientHeight;
  if (broomRef.current) {
   broomRef.current.style.left = `${(posRef.current.x / 100) * w}px`;
   broomRef.current.style.top = `${(posRef.current.y / 100) * h}px`;
  }
  if (snitchRef.current) {
   snitchRef.current.style.left = `${(snitchPosRef.current.x / 100) * w}px`;
   snitchRef.current.style.top = `${(snitchPosRef.current.y / 100) * h}px`;
  }
 }

 function finish(finalScore: number, finalRival: number, caught: boolean) {
  if (awardedRef.current) return;
  awardedRef.current = true;
  setPhase("done");
  const win = finalScore > finalRival;
  const points = win ? 35 + Math.floor(finalScore / 10) : 8 + Math.floor(finalScore / 20);
  const coins = win ? 220 + finalScore : 60 + Math.floor(finalScore / 2);
  const xp = win ? 160 : 50;
  setMsg(win
   ? `🏆 VITÓRIA da ${myHouse?.name}! ${finalScore} a ${finalRival}${caught ? " — e o pomo de ouro foi seu!" : ""} +${points} pontos na Copa!`
   : `A ${rival.name} venceu por ${finalRival} a ${finalScore}. +${points} pontos de esforço para a ${myHouse?.name}. Revanche?`);
  onAward({
   points, coins, xp, quidditch: win ? "win" : "loss",
   label: win
    ? `🧹 Quadribol vencido contra a ${rival.name}: ${finalScore} a ${finalRival}! +${points} pontos para a ${myHouse?.name}, +${coins} NP e +${xp} XP.`
    : `🧹 Quadribol: derrota para a ${rival.name} (${finalScore} a ${finalRival}). +${points} pontos, +${coins} NP e +${xp} XP.`,
  });
 }

 function start() {
  awardedRef.current = false;
  posRef.current = { x: 22, y: 55 };
  snitchPosRef.current = { x: 72, y: 28, vx: 0.55, vy: 0.42 };
  setScore(0); setRivalScore(0); setTimeLeft(45);
  setHasQuaffle(true); setSnitchCaught(false);
  setPhase("playing");
  setMsg(`Apita o árbitro! ${myHouse?.name} contra ${rival.name}. Persiga o pomo de ouro!`);
  requestAnimationFrame(draw);
 }

 /* Movimento do pomo + colisão com a vassoura */
 useEffect(() => {
  if (phase !== "playing") return;
  let raf = 0;
  let tick = 0;
  const loop = () => {
   tick += 1;
   const s = snitchPosRef.current;
   s.x += s.vx + Math.sin(tick / 9) * 0.22;
   s.y += s.vy + Math.cos(tick / 7) * 0.26;
   if (s.x < 6 || s.x > 94) { s.vx *= -1; s.x = Math.max(6, Math.min(94, s.x)); }
   if (s.y < 8 || s.y > 88) { s.vy *= -1; s.y = Math.max(8, Math.min(88, s.y)); }
   if (tick % 55 === 0) { s.vx = (Math.random() * 0.9 + 0.35) * (Math.random() < 0.5 ? -1 : 1); s.vy = (Math.random() * 0.8 + 0.3) * (Math.random() < 0.5 ? -1 : 1); }
   draw();
   const dx = posRef.current.x - s.x;
   const dy = (posRef.current.y - s.y) * 1.4;
   if (Math.hypot(dx, dy) < 8.5) {
    setSnitchCaught(true);
    const final = stateRef.current.score + 150;
    setScore(final);
    finish(final, stateRef.current.rivalScore, true);
    return;
   }
   raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [phase]);

 /* Relógio, gols do rival e barra de força */
 useEffect(() => {
  if (phase !== "playing") return;
  const clock = setInterval(() => {
   setTimeLeft((t) => {
    if (t <= 1) {
     clearInterval(clock);
     finish(stateRef.current.score, stateRef.current.rivalScore, false);
     return 0;
    }
    return t - 1;
   });
   if (Math.random() < 0.16) {
    setRivalScore((r) => r + 10);
    setMsg(`Gol da ${rival.name}! A torcida deles faz barulho… responde com a goles!`);
   }
  }, 1000);
  let dir = 1;
  const bar = setInterval(() => {
   setPower((p) => {
    const next = p + dir * 4;
    if (next >= 100) { dir = -1; return 100; }
    if (next <= 0) { dir = 1; return 0; }
    return next;
   });
  }, 45);
  return () => { clearInterval(clock); clearInterval(bar); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [phase]);

 function moveTo(clientX: number, clientY: number) {
  const field = fieldRef.current;
  if (!field) return;
  const rect = field.getBoundingClientRect();
  posRef.current = {
   x: Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)),
   y: Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100)),
  };
  draw();
 }

 function throwQuaffle() {
  if (phase !== "playing" || !hasQuaffle) return;
  setHasQuaffle(false);
  setTimeout(() => setHasQuaffle(true), 2600);
  if (power >= 62 && power <= 88) {
   setScore((s) => s + 10);
   setMsg("⚽ GOL! A goles passou pelo aro do meio! +10 pontos!");
  } else if (power > 88) {
   setMsg("Força demais! A goles voou por cima dos aros…");
  } else {
   setMsg("Fraco demais — o goleiro da " + rival.name + " defendeu fácil.");
  }
 }

 if (!myHouse) {
  return (
   <div className="premium-panel p-4 text-center">
    <p className="text-5xl" aria-hidden="true">🧹</p>
    <h2 className="premium-title pt-1 text-xl font-black uppercase">Quadribol</h2>
    <p className="py-2 text-sm font-bold text-[#e9d5ff]">
     Só joga quem tem casa! Passe pelo Chapéu Seletor e entre para o time.
    </p>
    <button type="button" onClick={onNeedHouse} className="premium-btn w-full py-3 text-sm font-black uppercase tracking-widest">
     🎩 Escolher minha casa
    </button>
   </div>
  );
 }

 return (
  <div className="space-y-2">
   <div className="premium-panel p-3">
    <h2 className="premium-title text-center text-xl font-black uppercase">🧹 Quadribol</h2>
    <div className="flex items-center justify-center gap-2 pt-1 text-center" aria-label={`Placar: ${myHouse.name} ${score}, ${rival.name} ${rivalScore}. Tempo restante ${timeLeft} segundos`}>
     <span className="flex items-center gap-1 border px-2 py-1" style={{ borderColor: myHouse.accent, background: myHouse.dark }}>
      <span aria-hidden="true">{myHouse.animal}</span>
      <b className="text-sm" style={{ color: myHouse.accent }}>{myHouse.name} {score}</b>
     </span>
     <span className="text-lg font-black text-[#ffe9a8]" aria-hidden="true">⏱ {timeLeft}s</span>
     <span className="flex items-center gap-1 border px-2 py-1" style={{ borderColor: rival.accent, background: rival.dark }}>
      <span aria-hidden="true">{rival.animal}</span>
      <b className="text-sm" style={{ color: rival.accent }}>{rival.name} {rivalScore}</b>
     </span>
    </div>
    <p className="pt-1 text-center text-[11px] font-bold text-[var(--dim)]">
     Seu histórico: {wins} vitórias · {losses} derrotas · gol = 10 · pomo de ouro = 150 e encerra o jogo
    </p>
    <p className="min-h-[38px] pt-1 text-center text-sm font-black text-[#ffe9a8]" role="status">{msg}</p>

    <div
     ref={fieldRef}
     role="application"
     aria-label="Campo de quadribol. Arraste para voar com a vassoura atrás do pomo de ouro, ou use as setas do teclado."
     tabIndex={0}
     className="relative h-[46dvh] min-h-[300px] touch-none select-none overflow-hidden border-2 border-[#8a6a10]"
     style={{ background: "linear-gradient(180deg, #1a2a6e 0%, #3a2a7e 42%, #14532d 78%, #0d3319 100%)" }}
     onPointerDown={(e) => { draggingRef.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); moveTo(e.clientX, e.clientY); }}
     onPointerMove={(e) => { if (draggingRef.current) moveTo(e.clientX, e.clientY); }}
     onPointerUp={() => { draggingRef.current = false; }}
     onPointerCancel={() => { draggingRef.current = false; }}
     onKeyDown={(e) => {
      const step = 6;
      if (e.key === "ArrowUp") posRef.current.y = Math.max(8, posRef.current.y - step);
      else if (e.key === "ArrowDown") posRef.current.y = Math.min(92, posRef.current.y + step);
      else if (e.key === "ArrowLeft") posRef.current.x = Math.max(4, posRef.current.x - step);
      else if (e.key === "ArrowRight") posRef.current.x = Math.min(96, posRef.current.x + step);
      else return;
      e.preventDefault();
      draw();
     }}
    >
     {/* arquibancadas e aros */}
     <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-black/55" />
     <div aria-hidden="true" className="absolute bottom-9 left-0 right-0 flex justify-around text-[10px] tracking-[0.4em] text-[#ffe9a8]/70">
      <span>✦✦✦✦✦✦✦✦</span><span>✦✦✦✦✦✦✦✦</span>
     </div>
     <div aria-hidden="true" className="absolute right-[4%] top-[16%] flex flex-col items-center gap-1">
      {[44, 34, 44].map((s, i) => (
       <span key={i} className="block rounded-full border-4 border-[#f4c542] bg-transparent shadow-[0_0_10px_rgba(244,197,66,0.7)]"
        style={{ width: s, height: s }} />
      ))}
      <span className="h-16 w-1.5 bg-[#8a6a10]" />
     </div>
     <div aria-hidden="true" className="absolute left-[4%] top-[16%] flex flex-col items-center gap-1 opacity-70">
      {[44, 34, 44].map((s, i) => (
       <span key={i} className="block rounded-full border-4 border-[#c0c8d4] bg-transparent" style={{ width: s, height: s }} />
      ))}
      <span className="h-16 w-1.5 bg-[#5a4632]" />
     </div>

     {/* pomo de ouro */}
     {phase === "playing" && (
      <div ref={snitchRef} aria-hidden="true" className="absolute left-0 top-0 z-10 -ml-4 -mt-4">
       <span className="snitch-wing absolute -left-4 top-0 block h-2.5 w-5 rounded-full bg-white/85" />
       <span className="block h-8 w-8 rounded-full border-2 border-[#8a6a10] shadow-[0_0_18px_6px_rgba(255,201,60,0.85)]"
        style={{ background: "radial-gradient(circle at 35% 30%, #fff3c4, #ffc93c 55%, #b8860b)" }} />
       <span className="snitch-wing-r absolute -right-4 top-0 block h-2.5 w-5 rounded-full bg-white/85" />
      </div>
     )}
     {snitchCaught && (
      <p className="absolute inset-x-0 top-[38%] z-20 text-center text-2xl font-black uppercase text-[#ffc93c] drop-shadow-[0_0_16px_rgba(255,201,60,0.9)]" aria-hidden="true">
       ✨ Pomo de ouro capturado! ✨
      </p>
     )}

     {/* você na vassoura */}
     <div ref={broomRef} className="absolute left-0 top-0 z-10 -ml-9 -mt-10" aria-hidden="true"
      style={{ left: "22%", top: "55%" }}>
      <div className="anim-sylph flex flex-col items-center">
       <img src={heroImg} alt="" className="h-14 w-12 border-2 object-cover object-top shadow-[0_0_16px_rgba(0,0,0,0.8)]"
        style={{ borderColor: myHouse.accent }} />
       <svg width="86" height="22" viewBox="0 0 86 22" className="-mt-1">
        <rect x="18" y="9" width="46" height="4" rx="2" fill="#8a5a2a" />
        <path d="M64 4 L86 0 L80 11 L86 22 L64 18 Z" fill="#c9a227" />
        <circle cx="14" cy="11" r="7" fill="#7a1f1f" stroke="#3a0d0d" strokeWidth="2" />
       </svg>
       <span className="border px-1 text-[9px] font-black uppercase" style={{ borderColor: myHouse.accent, background: myHouse.dark, color: myHouse.accent }}>
        {heroName}
       </span>
      </div>
     </div>

     {phase !== "playing" && (
      <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/55 p-4 text-center">
       <p className="text-4xl" aria-hidden="true">🧹✨</p>
       <p className="max-w-xs text-sm font-black text-[#ffe9a8]">
        {phase === "idle"
         ? `${myHouse.name} contra ${rival.name}: 45 segundos, gols com a goles e o pomo de ouro valendo 150!`
         : "Partida encerrada! Os pontos já entraram na Copa das Casas."}
       </p>
       <button type="button" onClick={start} className="premium-btn px-6 py-3 text-base font-black uppercase tracking-widest">
        {phase === "idle" ? "🏁 Começar a partida" : "🔁 Jogar de novo"}
       </button>
      </div>
     )}
    </div>

    {phase === "playing" && (
     <div className="pt-2">
      <div className="relative h-5 overflow-hidden rounded border border-black bg-black/80" role="progressbar"
       aria-valuenow={power} aria-valuemin={0} aria-valuemax={100} aria-label="Força do arremesso da goles. Acerte na faixa verde">
       <div className="absolute inset-y-0 bg-[#4ade80]/45" style={{ left: "62%", width: "26%" }} aria-hidden="true" />
       <div className="absolute inset-y-0 w-1.5 bg-white shadow-[0_0_8px_#fff]" style={{ left: `calc(${power}% - 3px)` }} aria-hidden="true" />
      </div>
      <button type="button" onClick={throwQuaffle} disabled={!hasQuaffle}
       aria-label={hasQuaffle ? "Arremessar a goles nos aros" : "Esperando a goles voltar"}
       className="premium-btn mt-1.5 w-full py-3 text-base font-black uppercase tracking-widest disabled:opacity-50">
       {hasQuaffle ? "⚽ Arremessar a goles!" : "⏳ A goles está voltando…"}
      </button>
      <p className="pt-1 text-center text-[11px] font-bold text-[var(--dim)]">
       Arraste no campo para voar atrás do pomo · arremesse quando a força estiver na faixa verde
      </p>
     </div>
    )}
   </div>
  </div>
 );
}
