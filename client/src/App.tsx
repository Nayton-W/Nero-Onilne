import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import portalRoxo from "./assets/portal-roxo.webp";
import capitalSombria from "./assets/capital-sombria.webp";
import neroRetrato from "./assets/nero-retrato.webp";
import { Arena3D, type BossKind } from "./Arena3D";

/* ============================================================
   GOD NERO — só universo próprio de caçadores.
   Núcleo, rank E→SOBERANO, portais, Legião do Véu,
   guildas, ranking, missões diárias e combate hack and slash
   estiloso: combos longos, ranking de estilo D→SSS, troca de
   arma no meio do combo, launcher + juggle aéreo, dash com
   esquiva perfeita e ultimate cinematográfico SOMBRAS, VENHAM!.
   ============================================================ */

type GameState = NonNullable<ApiResponse<typeof api, "getGame">["state"]>;
type HunterRank = GameState["hunterRank"];
type Rarity = "comum" | "raro" | "epico" | "lendario" | "supremo";
type Tab = "lobby" | "sistema" | "portais" | "sombras" | "guildas" | "equipamentos";

const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ---------- Ranks de caçador ---------- */
interface RankDef { id: HunterRank; label: string; color: string; reqLevel: number; reqWins: number; desc: string }
const RANKS: RankDef[] = [
  { id: "E", label: "E", color: "#9aa3b8", reqLevel: 1, reqWins: 0, desc: "Caçador iniciante. Todo soberano começa do zero." },
  { id: "D", label: "D", color: "#7be2a8", reqLevel: 5, reqWins: 4, desc: "Já encara portais de verdade." },
  { id: "C", label: "C", color: "#38b6ff", reqLevel: 10, reqWins: 10, desc: "Respeitado nas guildas da cidade." },
  { id: "B", label: "B", color: "#38e1ff", reqLevel: 15, reqWins: 18, desc: "Elite dos caçadores comuns." },
  { id: "A", label: "A", color: "#c084fc", reqLevel: 22, reqWins: 28, desc: "Um exército de um homem só." },
  { id: "S", label: "S", color: "#ffc93c", reqLevel: 30, reqWins: 42, desc: "Lenda viva. Portais S tremem com seu nome." },
  { id: "SS", label: "SS", color: "#ff8a3c", reqLevel: 40, reqWins: 60, desc: "Acima da classificação humana." },
  { id: "SSS", label: "SSS", color: "#ff2ea6", reqLevel: 50, reqWins: 85, desc: "Catástrofe ambulante para os monstros." },
  { id: "MONARCA", label: "SOBERANO", color: "#a855f7", reqLevel: 60, reqWins: 120, desc: "Soberano do Véu. A Legião obedece." },
];
const rankIndex = (r: HunterRank) => Math.max(0, RANKS.findIndex((x) => x.id === r));
const rankDef = (r: HunterRank): RankDef => RANKS[rankIndex(r)] ?? RANKS[0]!;
const nextRankDef = (s: GameState): RankDef | null => RANKS[rankIndex(s.hunterRank) + 1] ?? null;
const examReady = (s: GameState) => {
  const n = nextRankDef(s);
  return !!n && (s.modUnlocked || (s.level >= n.reqLevel && s.wins >= n.reqWins));
};

/* ---------- Atributos do Núcleo ---------- */
type AllocKey = keyof GameState["allocStats"];
const ALLOC_DEFS: { id: AllocKey; name: string; short: string; desc: string; color: string }[] = [
  { id: "str", name: "Força", short: "FOR", desc: "+1,2 de ataque por ponto", color: "#ff5d7a" },
  { id: "agi", name: "Agilidade", short: "AGI", desc: "+0,3% de esquiva por ponto", color: "#4ade80" },
  { id: "vit", name: "Vitalidade", short: "VIT", desc: "+12 de vida e +0,3 de defesa", color: "#ffb020" },
  { id: "int", name: "Inteligência", short: "INT", desc: "+8 de mana e +0,5 de ataque", color: "#38b6ff" },
  { id: "per", name: "Percepção", short: "PER", desc: "+0,4% de crítico por ponto", color: "#c084fc" },
];
const statPointsEarned = (s: GameState) => (s.level - 1) * 3 + rankIndex(s.hunterRank) * 5 + s.bonusStatPoints;
const statPointsAllocated = (s: GameState) => s.allocStats.str + s.allocStats.agi + s.allocStats.vit + s.allocStats.int + s.allocStats.per;
const statPointsAvailable = (s: GameState) => Math.max(0, statPointsEarned(s) - statPointsAllocated(s));

/* ---------- Armas (troca no meio do combo) ---------- */
interface Weapon { id: string; name: string; icon: string; mult: number; styleGain: number; critBonus: number; color: string; desc: string }
const WEAPONS: Weapon[] = [
  { id: "adagas", name: "Adagas do Soberano", icon: "🗡️", mult: 1.0, styleGain: 1.0, critBonus: 0.12, color: "#c084fc", desc: "Rápidas e letais. Crítico alto, combo infinito." },
  { id: "katana", name: "Katana do Vazio", icon: "🌙", mult: 1.25, styleGain: 1.25, critBonus: 0.08, color: "#38e1ff", desc: "Corte limpo e preciso. Estilo e dano em equilíbrio perfeito." },
  { id: "espada-grande", name: "Espada Grande Negra", icon: "⚔️", mult: 1.85, styleGain: 0.8, critBonus: 0, color: "#ffc93c", desc: "Pesada e brutal. Cada corte é um terremoto." },
  { id: "foice", name: "Foice do Ceifador", icon: "☠️", mult: 1.45, styleGain: 1.1, critBonus: 0.06, color: "#4ade80", desc: "Arco largo que ceifa tudo. Pancadaria forte em área." },
  { id: "punhos", name: "Punhos da Sombra", icon: "👊", mult: 0.82, styleGain: 1.7, critBonus: 0.05, color: "#ff2ea6", desc: "Estilo puro: enche o ranking D→SSS voando." },
  { id: "arco", name: "Arco Arcano do Véu", icon: "🏹", mult: 1.18, styleGain: 1.15, critBonus: 0.16, color: "#7dd3fc", desc: "Flechas de energia roxa. Crítico altíssimo à distância." },
  { id: "cajado", name: "Cajado do Vazio", icon: "🔮", mult: 1.55, styleGain: 1.05, critBonus: 0.04, color: "#e879f9", desc: "Explosões do vazio que rasgam o portal por dentro." },
];

/* ---------- Ranking de estilo (D → SSS) ---------- */
interface StyleRank { letter: string; name: string; min: number; color: string }
const STYLE_RANKS: StyleRank[] = [
  { letter: "D", name: "Despertar", min: 1, color: "#9aa3b8" },
  { letter: "C", name: "Caçada", min: 120, color: "#7be2a8" },
  { letter: "B", name: "Fúria", min: 260, color: "#38b6ff" },
  { letter: "A", name: "Abismo", min: 430, color: "#38e1ff" },
  { letter: "S", name: "Soberano", min: 620, color: "#ffc93c" },
  { letter: "SS", name: "Supremo", min: 800, color: "#ff8a3c" },
  { letter: "SSS", name: "Lenda Viva", min: 930, color: "#ff2ea6" },
];
const styleRankOf = (style: number): StyleRank | null => {
  let cur: StyleRank | null = null;
  for (const r of STYLE_RANKS) if (style >= r.min) cur = r;
  return cur;
};

/* ---------- Portais ---------- */
interface PortalDef {
  id: string; name: string; rank: HunterRank; bossName: string; mobId: string; art: string; artPos: string;
  reqLevel: number; hp: number; damage: number; xp: number; coins: number; color: string; desc: string;
  dropName: string; dropRarity: Rarity; shadowGrade: string; shadowPower: number; bossKind: BossKind; arenaId: string;
}
const PORTALS: PortalDef[] = [
  { id: "portal-e", name: "Portal Rachado da Capital", rank: "E", bossName: "Fera do Portal Rachado", mobId: "fera-portal", art: portalRoxo, artPos: "50% 30%", bossKind: "beast", arenaId: "trono", reqLevel: 1, hp: 320, damage: 9, xp: 90, coins: 80, color: "#9aa3b8", desc: "Uma rachadura roxa abriu no meio da cidade. Feche antes que espalhe.", dropName: "Essência do Portal Rachado", dropRarity: "comum", shadowGrade: "Elite", shadowPower: 60 },
  { id: "portal-d", name: "Portal da Floresta Sombria", rank: "D", bossName: "Alfa das Sombras", mobId: "lobo", art: capitalSombria, artPos: "50% 42%", bossKind: "beast", arenaId: "cinzas", reqLevel: 5, hp: 520, damage: 13, xp: 140, coins: 130, color: "#7be2a8", desc: "Uivos roxos entre as árvores mortas. O Alfa comanda a matilha.", dropName: "Presa do Alfa Sombrio", dropRarity: "raro", shadowGrade: "Elite", shadowPower: 95 },
  { id: "portal-c", name: "Portal das Cinzas", rank: "C", bossName: "Rei das Cinzas", mobId: "rei-cinzas", art: portalRoxo, artPos: "50% 22%", bossKind: "knight", arenaId: "cinzas", reqLevel: 10, hp: 780, damage: 18, xp: 200, coins: 190, color: "#38b6ff", desc: "Um rei morto guarda o núcleo do portal com a espada cravada no chão.", dropName: "Coroa das Cinzas", dropRarity: "raro", shadowGrade: "Cavaleiro", shadowPower: 135 },
  { id: "portal-golem", name: "Portal da Pedra Negra", rank: "C", bossName: "Golem de Pedra Negra", mobId: "golem", art: capitalSombria, artPos: "50% 55%", bossKind: "golem", arenaId: "cinzas", reqLevel: 12, hp: 980, damage: 17, xp: 240, coins: 220, color: "#b8a88a", desc: "Uma montanha com punhos. Ele bloqueia golpes frontais — lance ele pro ar ou quebre a guarda com golpe potencializado.", dropName: "Núcleo de Pedra Negra", dropRarity: "epico", shadowGrade: "Cavaleiro", shadowPower: 160 },
  { id: "portal-b", name: "Portal do Gelo Eterno", rank: "B", bossName: "Rainha do Inverno", mobId: "rainha-gelo", art: capitalSombria, artPos: "50% 28%", bossKind: "queen", arenaId: "gelo", reqLevel: 15, hp: 1150, damage: 24, xp: 280, coins: 260, color: "#38e1ff", desc: "O frio dentro do portal congela até a sombra.", dropName: "Coração de Gelo Eterno", dropRarity: "epico", shadowGrade: "Cavaleiro", shadowPower: 185 },
  { id: "portal-serpente", name: "Portal da Serpente do Véu", rank: "B", bossName: "Serpente do Véu", mobId: "serpente", art: portalRoxo, artPos: "30% 45%", bossKind: "serpent", arenaId: "gelo", reqLevel: 18, hp: 1400, damage: 22, xp: 330, coins: 300, color: "#4ade80", desc: "Rápida demais para um olho só: botes duplos em sequência. Dash no limite ou vira presa.", dropName: "Escama da Serpente do Véu", dropRarity: "epico", shadowGrade: "Cavaleiro", shadowPower: 215 },
  { id: "portal-a", name: "Portal do Dragão Negro", rank: "A", bossName: "Dragão Ancião Negro", mobId: "dragao", art: portalRoxo, artPos: "72% 38%", bossKind: "dragon", arenaId: "eclipse", reqLevel: 22, hp: 1650, damage: 31, xp: 380, coins: 350, color: "#c084fc", desc: "Um dragão ancião dorme no núcleo. Acorde ele do seu jeito.", dropName: "Escama do Dragão Ancião", dropRarity: "epico", shadowGrade: "Cavaleiro", shadowPower: 245 },
  { id: "portal-s", name: "Portal Partido do Céu", rank: "S", bossName: "Arcanjo Caído", mobId: "anjo-caido", art: capitalSombria, artPos: "50% 26%", bossKind: "angel", arenaId: "dourada", reqLevel: 30, hp: 2400, damage: 40, xp: 520, coins: 480, color: "#ffc93c", desc: "Rank S: o céu rachou e algo caiu de lá com asas negras.", dropName: "Pena do Arcanjo Caído", dropRarity: "lendario", shadowGrade: "Comandante", shadowPower: 320 },
  { id: "portal-ceifador", name: "Portal do Ceifador Sem Rosto", rank: "S", bossName: "Ceifador Sem Rosto", mobId: "ceifador", art: capitalSombria, artPos: "65% 35%", bossKind: "reaper", arenaId: "eclipse", reqLevel: 35, hp: 2950, damage: 46, xp: 610, coins: 560, color: "#e879f9", desc: "Cada golpe dele rouba sua vida e sua mana para se curar. Não deixe ele encostar.", dropName: "Véu do Ceifador Sem Rosto", dropRarity: "lendario", shadowGrade: "Comandante", shadowPower: 365 },
  { id: "portal-ss", name: "Portal do Inferno Carmesim", rank: "SS", bossName: "Senhor do Inferno", mobId: "rei-demonio", art: portalRoxo, artPos: "50% 30%", bossKind: "demon", arenaId: "inferno", reqLevel: 40, hp: 3400, damage: 52, xp: 700, coins: 650, color: "#ff8a3c", desc: "Rank SS: o trono do inferno está ocupado. Desocupe.", dropName: "Chifre do Senhor do Inferno", dropRarity: "lendario", shadowGrade: "Comandante", shadowPower: 410 },
  { id: "portal-sss", name: "Portal do Abismo Final", rank: "SSS", bossName: "Comandante do Abismo", mobId: "comandante-abismo", art: capitalSombria, artPos: "50% 30%", bossKind: "knight", arenaId: "eclipse", reqLevel: 50, hp: 4800, damage: 66, xp: 950, coins: 900, color: "#ff2ea6", desc: "Rank SSS: o fundo do mundo. Só um soberano volta daqui.", dropName: "Elmo do Comandante do Abismo", dropRarity: "supremo", shadowGrade: "Marechal", shadowPower: 520 },
  { id: "portal-monarca", name: "Portal do Trono Sombrio", rank: "MONARCA", bossName: "Guardião do Trono Sombrio", mobId: "guardiao-trono", art: portalRoxo, artPos: "78% 34%", bossKind: "knight", arenaId: "trono", reqLevel: 60, hp: 6800, damage: 84, xp: 1300, coins: 1200, color: "#a855f7", desc: "O portal final. Do outro lado, um trono vazio espera o Soberano.", dropName: "Trono Sombrio SSSS", dropRarity: "supremo", shadowGrade: "Marechal", shadowPower: 650 },
];
const portalOf = (id: string | null) => PORTALS.find((x) => x.id === id) ?? null;
const RARITY_COLOR: Record<Rarity, string> = { comum: "#c9c2ec", raro: "#38b6ff", epico: "#c084fc", lendario: "#ffc93c", supremo: "#ff2ea6" };
const RARITY_LABEL: Record<Rarity, string> = { comum: "Comum", raro: "Raro", epico: "Épico", lendario: "Lendário", supremo: "SSSS Supremo" };

/* ---------- Arenas de batalha (cenário 3D + bônus real) ---------- */
interface ArenaDef { id: string; name: string; icon: string; desc: string; css: string; sky: number; fog: number; ground: number; accent: number; accent2: number;
  style: number; crit: number; dmg: number; bossDmg: number; charge: number; manaPerHit: number; coins: number; xp: number; bossSpeed: number }
const ARENAS: ArenaDef[] = [
  { id: "trono", name: "Arena do Trono Sombrio", icon: "👑", desc: "Estilo +25%: o ranking D→SSS sobe voando.", css: "#c084fc", sky: 0x07030f, fog: 0x0a0518, ground: 0x150d2b, accent: 0xa855f7, accent2: 0x8b5cf6, style: 1.25, crit: 0, dmg: 1, bossDmg: 1, charge: 1, manaPerHit: 0, coins: 1, xp: 1, bossSpeed: 1 },
  { id: "gelo", name: "Arena do Gelo Eterno", icon: "❄️", desc: "Crítico +8% e chefão 15% mais lento no gelo.", css: "#38e1ff", sky: 0x04121f, fog: 0x0a2438, ground: 0x0d2233, accent: 0x38e1ff, accent2: 0x7dd3fc, style: 1, crit: 0.08, dmg: 1, bossDmg: 1, charge: 1, manaPerHit: 0, coins: 1, xp: 1.1, bossSpeed: 0.85 },
  { id: "inferno", name: "Arena do Inferno Carmesim", icon: "🔥", desc: "Seu dano +15%, dano do chefão +15%, recompensa +20%.", css: "#ff8a3c", sky: 0x17040a, fog: 0x2b0a12, ground: 0x2b1010, accent: 0xff5d3c, accent2: 0xff2ea6, style: 1, crit: 0, dmg: 1.15, bossDmg: 1.15, charge: 1.1, manaPerHit: 0, coins: 1.2, xp: 1.2, bossSpeed: 1.05 },
  { id: "cinzas", name: "Arena das Cinzas", icon: "🌋", desc: "Cada golpe seu recupera +3 de mana.", css: "#ffb020", sky: 0x120c06, fog: 0x241708, ground: 0x241a10, accent: 0xffb020, accent2: 0xff8a3c, style: 1, crit: 0, dmg: 1, bossDmg: 1, charge: 1, manaPerHit: 3, coins: 1.05, xp: 1.05, bossSpeed: 1 },
  { id: "eclipse", name: "Arena do Eclipse", icon: "🌑", desc: "Ultimate carrega 50% mais rápido.", css: "#ff2ea6", sky: 0x0d0214, fog: 0x1c0530, ground: 0x180826, accent: 0xff2ea6, accent2: 0xa855f7, style: 1.1, crit: 0.03, dmg: 1, bossDmg: 1, charge: 1.5, manaPerHit: 0, coins: 1, xp: 1.1, bossSpeed: 1 },
  { id: "dourada", name: "Arena Dourada SSSS", icon: "✨", desc: "NP +50% no fim da luta. Brilha, Soberano.", css: "#ffc93c", sky: 0x140f02, fog: 0x2b2006, ground: 0x2b2110, accent: 0xffc93c, accent2: 0xfde68a, style: 1, crit: 0.02, dmg: 1, bossDmg: 1.05, charge: 1, manaPerHit: 0, coins: 1.5, xp: 1, bossSpeed: 1 },
];
const arenaOf = (id: string | null | undefined): ArenaDef => ARENAS.find((a) => a.id === id) ?? ARENAS[0]!;

/* ---------- Modos de batalha ---------- */
interface BattleMode { id: string; name: string; icon: string; desc: string; hp: number; dmg: number; reward: number; style: number; waves: number }
const BATTLE_MODES: BattleMode[] = [
  { id: "normal", name: "Caçada", icon: "⚔️", desc: "Chefão direto, recompensa padrão.", hp: 1, dmg: 1, reward: 1, style: 1, waves: 1 },
  { id: "horda", name: "Horda", icon: "🌊", desc: "3 ondas: dois lacaios e o chefão. Recompensa +40%, cura entre ondas.", hp: 1, dmg: 0.92, reward: 1.4, style: 1.1, waves: 3 },
  { id: "pesadelo", name: "Pesadelo", icon: "💀", desc: "Chefão +70% de vida e +45% de dano. Recompensa +90%.", hp: 1.7, dmg: 1.45, reward: 1.9, style: 1.15, waves: 1 },
  { id: "estilo", name: "Show de Estilo", icon: "🎭", desc: "Estilo sobe 60% mais rápido e vira NP extra no fim.", hp: 0.85, dmg: 1, reward: 1.15, style: 1.6, waves: 1 },
];
const modeOf = (id: string | null | undefined): BattleMode => BATTLE_MODES.find((m) => m.id === id) ?? BATTLE_MODES[0]!;

/* ---------- Padrão de ataque de cada tipo de chefão ---------- */
interface BossPattern { label: string; interval: number; telegraph: number; dmg: number; doubleFromPhase: number; doubleChance: number }
const BOSS_PATTERNS: Record<BossKind, BossPattern> = {
  beast: { label: "Investidas rápidas e fracas", interval: 0.72, telegraph: 720, dmg: 0.8, doubleFromPhase: 3, doubleChance: 0.35 },
  knight: { label: "Guarda frontal: bloqueia golpe comum — launcher ou golpe potencializado quebra", interval: 1.12, telegraph: 980, dmg: 1.2, doubleFromPhase: 3, doubleChance: 0.3 },
  golem: { label: "Guarda de pedra + pancada lenta e brutal", interval: 1.3, telegraph: 1100, dmg: 1.45, doubleFromPhase: 99, doubleChance: 0 },
  serpent: { label: "Botes duplos rapidíssimos", interval: 0.8, telegraph: 640, dmg: 0.85, doubleFromPhase: 1, doubleChance: 0.55 },
  queen: { label: "Estilhaços de gelo: segundo golpe à distância", interval: 1, telegraph: 900, dmg: 1, doubleFromPhase: 2, doubleChance: 0.45 },
  angel: { label: "Lâminas gêmeas em sequência", interval: 0.95, telegraph: 820, dmg: 1.05, doubleFromPhase: 2, doubleChance: 0.5 },
  dragon: { label: "Sopro do abismo: aviso longo, dano massivo", interval: 1.25, telegraph: 1300, dmg: 1.55, doubleFromPhase: 3, doubleChance: 0.25 },
  demon: { label: "Fúria precoce: fases aos 75% e 45% de vida", interval: 0.92, telegraph: 840, dmg: 1.15, doubleFromPhase: 2, doubleChance: 0.4 },
  reaper: { label: "Rouba vida e mana a cada golpe que acerta", interval: 0.98, telegraph: 860, dmg: 1.1, doubleFromPhase: 3, doubleChance: 0.35 },
};
const guardingNow = (kind: BossKind, phase: number, now: number) =>
  (kind === "knight" || kind === "golem") && phase < 3 && now % 7000 < 1700;

/* ---------- Guildas e ranking de caçadores ---------- */
interface Guild { id: string; name: string; tag: string; leader: string; leaderRank: HunterRank; reqRankIdx: number; members: number; power: number; color: string; desc: string; bonus: { damage: number; hp: number; defense: number; crit: number } }
const GUILDS: Guild[] = [
  { id: "sombras-nero", name: "Legião de Nero", tag: "NERO", leader: "Nero · Nayton", leaderRank: "MONARCA", reqRankIdx: 0, members: 1, power: 0, color: "#c084fc", desc: "Sua própria guilda. Você manda, a Legião obedece. Cresce com seus pontos de guilda.", bonus: { damage: 6, hp: 60, defense: 4, crit: 0.03 } },
  { id: "eclipse", name: "Guilda Eclipse", tag: "ECL", leader: "Vex, o Exilado", leaderRank: "S", reqRankIdx: 5, members: 48, power: 13800, color: "#a855f7", desc: "A guilda mais forte do país. Só Rank S entra — ou quem provar o contrário.", bonus: { damage: 14, hp: 90, defense: 6, crit: 0.04 } },
  { id: "laminas", name: "Lâminas do Amanhecer", tag: "LAM", leader: "Yuna Celestial", leaderRank: "A", reqRankIdx: 4, members: 73, power: 11200, color: "#ffc93c", desc: "Caçadores de elite com disciplina de exército.", bonus: { damage: 10, hp: 70, defense: 5, crit: 0.05 } },
  { id: "veu-arcano", name: "Véu Arcano", tag: "VEU", leader: "Luna Arcana", leaderRank: "A", reqRankIdx: 3, members: 59, power: 9400, color: "#38b6ff", desc: "Magos que estudam os portais por dentro. Conhecimento é poder.", bonus: { damage: 9, hp: 45, defense: 3, crit: 0.035 } },
  { id: "cacadores-livres", name: "Caçadores Livres", tag: "LIV", leader: "Ragnar Negro", leaderRank: "B", reqRankIdx: 2, members: 164, power: 7800, color: "#ff8a3c", desc: "Sem chefes, sem frescura: entrou no portal, saiu rico.", bonus: { damage: 7, hp: 55, defense: 3, crit: 0.025 } },
];
const guildOf = (id: string | null) => GUILDS.find((g) => g.id === id) ?? null;

interface HunterRow { name: string; rank: HunterRank; level: number; power: number; guildTag: string }
const HUNTERS: HunterRow[] = [
  { name: "Vex, o Exilado", rank: "S", level: 34, power: 5400, guildTag: "ECL" },
  { name: "Yuna Celestial", rank: "A", level: 28, power: 4300, guildTag: "LAM" },
  { name: "Luna Arcana", rank: "A", level: 26, power: 4000, guildTag: "VEU" },
  { name: "Ragnar Negro", rank: "B", level: 21, power: 2900, guildTag: "LIV" },
  { name: "Kael Sombrio", rank: "B", level: 19, power: 2600, guildTag: "ECL" },
  { name: "Mira das Sombras", rank: "C", level: 14, power: 1750, guildTag: "LIV" },
];

/* ---------- Missões diárias do Núcleo ---------- */
interface SystemQuest { id: string; name: string; goal: number; rewardText: string; coins: number; points: number }
const SYSTEM_QUESTS: SystemQuest[] = [
  { id: "treino", name: "Treino diário: vença 3 batalhas", goal: 3, rewardText: "+2 pontos de atributo e 60 NP", coins: 60, points: 2 },
  { id: "portais", name: "Feche 1 portal hoje", goal: 1, rewardText: "+2 pontos de atributo e 120 NP", coins: 120, points: 2 },
  { id: "extracao", name: "Vincule 1 sombra de um chefão", goal: 1, rewardText: "+3 pontos de atributo e 100 NP", coins: 100, points: 3 },
  { id: "estilo", name: "Alcance estilo S ou maior numa luta", goal: 1, rewardText: "+2 pontos de atributo e 80 NP", coins: 80, points: 2 },
];
function bumpQuest(s: GameState, id: string, amt = 1): GameState {
  const today = todayKey();
  if (s.systemQuestDate !== today) return { ...s, systemQuestDate: today, systemQuestProgress: { [id]: amt }, systemQuestClaimed: [] };
  return { ...s, systemQuestProgress: { ...s.systemQuestProgress, [id]: (s.systemQuestProgress[id] ?? 0) + amt } };
}

/* ---------- Sombras ---------- */
const activeShadowsOf = (s: GameState) => s.activeShadows.map((uid) => s.shadows.find((x) => x.uid === uid)).filter((x): x is NonNullable<typeof x> => !!x);
const shadowPowerOf = (sh: GameState["shadows"][number]) => Math.round(sh.power * (1 + (sh.level - 1) * 0.08));
const activeShadowPower = (s: GameState) => activeShadowsOf(s).reduce((a, x) => a + shadowPowerOf(x), 0);
const extractionChance = (s: GameState, grade: string) => {
  const base = grade === "Marechal" ? 30 : grade === "Comandante" ? 42 : grade === "Cavaleiro" ? 55 : 70;
  return Math.min(97, base + rankIndex(s.hunterRank) * 5 + (s.modUnlocked ? 40 : 0));
};
const MOD_SHADOWS = [
  { uid: "mod-sombra-marechal", name: "Sombra do Comandante do Abismo", mobId: "comandante-abismo", grade: "Marechal", level: 8, power: 520 },
  { uid: "mod-sombra-comandante", name: "Sombra do Senhor do Inferno", mobId: "rei-demonio", grade: "Comandante", level: 8, power: 410 },
  { uid: "mod-sombra-anjo", name: "Sombra do Arcanjo Caído", mobId: "anjo-caido", grade: "Comandante", level: 7, power: 320 },
  { uid: "mod-sombra-dragao", name: "Sombra do Dragão Negro", mobId: "dragao", grade: "Cavaleiro", level: 7, power: 245 },
  { uid: "mod-sombra-rainha", name: "Sombra da Rainha do Inverno", mobId: "rainha-gelo", grade: "Cavaleiro", level: 6, power: 185 },
  { uid: "mod-sombra-alfa", name: "Sombra do Alfa das Sombras", mobId: "lobo", grade: "Elite", level: 6, power: 95 },
];

/* ---------- Classes originais do God Nero ---------- */
interface ClassDef { id: string; name: string; icon: string; color: string; weaponId: string; attack: number; hp: number; defense: number; crit: number; dodge: number; desc: string; skill: string }
const CLASSES: ClassDef[] = [
  { id: "necromante-soberano", name: "Necromante Soberano", icon: "👑", color: "#c084fc", weaponId: "adagas", attack: 10, hp: 70, defense: 3, crit: 0.02, dodge: 0.01, desc: "Comanda a Legião do Véu. Chefão caiu, vira soldado seu.", skill: "Comando do Soberano: a Legião ataca junto" },
  { id: "lamina-fantasma", name: "Lâmina Fantasma", icon: "🗡️", color: "#38e1ff", weaponId: "katana", attack: 18, hp: 25, defense: 1, crit: 0.06, dodge: 0.05, desc: "Corta antes de ser visto. Dash e crítico são sua assinatura.", skill: "Corte Fantasma: katana +15% e crítico alto" },
  { id: "guardiao-veu", name: "Guardião do Véu", icon: "🛡️", color: "#ffc93c", weaponId: "espada-grande", attack: 12, hp: 190, defense: 12, crit: 0.01, dodge: 0, desc: "Espada grande e escudo sombrio. Uma muralha que anda e bate.", skill: "Muralha do Véu: escudo 3D e defesa bruta" },
  { id: "arqueiro-arcano", name: "Arqueiro Arcano", icon: "🏹", color: "#7dd3fc", weaponId: "arco", attack: 16, hp: 45, defense: 2, crit: 0.08, dodge: 0.03, desc: "Flechas de energia que caçam o ponto fraco do chefão.", skill: "Chuva Arcana: arco com crítico altíssimo" },
  { id: "mago-vazio", name: "Mago do Vazio", icon: "🔮", color: "#e879f9", weaponId: "cajado", attack: 24, hp: 15, defense: 0, crit: 0.03, dodge: 0.02, desc: "Dobra o vazio do portal e explode tudo com o cajado.", skill: "Colapso do Vazio: cajado de dano massivo" },
  { id: "lutador-abismo", name: "Lutador do Abismo", icon: "👊", color: "#ff2ea6", weaponId: "punhos", attack: 14, hp: 130, defense: 6, crit: 0.04, dodge: 0.03, desc: "Punhos nus, estilo SSS. Pancadaria pura sem arma.", skill: "Fúria do Abismo: punhos enchem o estilo voando" },
];
const classOf = (s: GameState): ClassDef => CLASSES.find((c) => c.id === s.titleId) ?? CLASSES[0]!;

/* ---------- Skins do Nero (mudam o modelo 3D) ---------- */
interface SkinDef { id: string; name: string; icon: string; cost: number; attack: number; hp: number; desc: string; coat: number; trim: number; accent: number; hair: number; swatch: string }
const SKINS: SkinDef[] = [
  { id: "street", name: "Street Sombrio", icon: "🕶️", cost: 0, attack: 0, hp: 0, desc: "Casaco preto, óculos escuros e aura roxa. O Nero original da prévia.", coat: 0x100d1e, trim: 0xa855f7, accent: 0xc084fc, hair: 0x07070f, swatch: "#a855f7" },
  { id: "monarca", name: "Soberano do Véu", icon: "👑", cost: 1200, attack: 10, hp: 90, desc: "Manto roxo imperial. A Legião se curva quando você passa.", coat: 0x2a1450, trim: 0xd946ef, accent: 0xe879f9, hair: 0x12081f, swatch: "#d946ef" },
  { id: "eclipse", name: "Eclipse Carmesim", icon: "🌑", cost: 1900, attack: 16, hp: 70, desc: "Preto e vermelho sangue, aura de demônio caçador.", coat: 0x1c0a12, trim: 0xff2e4d, accent: 0xff5d7a, hair: 0x14060a, swatch: "#ff2e4d" },
  { id: "gelo", name: "Rei do Gelo Eterno", icon: "❄️", cost: 1900, attack: 14, hp: 130, desc: "Azul gelo e branco fantasma, frio que congela portal.", coat: 0x10263d, trim: 0x38e1ff, accent: 0x7dd3fc, hair: 0xdbeafe, swatch: "#38e1ff" },
  { id: "dourado", name: "Soberano Dourado", icon: "✨", cost: 3400, attack: 22, hp: 170, desc: "Preto e ouro SSSS. Estilo de quem já zerou o jogo.", coat: 0x171208, trim: 0xffc93c, accent: 0xfde68a, hair: 0x0f0a04, swatch: "#ffc93c" },
  { id: "inferno", name: "Senhor do Inferno", icon: "🔥", cost: 5200, attack: 32, hp: 220, desc: "Chamas laranja e rosa neon. O chefão final é você.", coat: 0x200a18, trim: 0xff8a3c, accent: 0xff2ea6, hair: 0x180510, swatch: "#ff8a3c" },
];
const skinOf = (id: string): SkinDef => SKINS.find((x) => x.id === id) ?? SKINS[0]!;

/* ---------- Equipamentos equipáveis ---------- */
type EquipSlot = "weapon" | "armor" | "helmet" | "boots" | "ring" | "wings" | "accessory";
const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: "Arma", armor: "Armadura", helmet: "Elmo", boots: "Botas", ring: "Anel", wings: "Asas", accessory: "Amuleto",
};
interface EquipItem { id: string; name: string; slot: EquipSlot; icon: string; cost: number; attack: number; hp: number; defense: number; crit: number; rarity: Rarity; desc: string;
  /** forma 3D: tipo de arma na mão, cor do brilho e conjunto (set) */
  weaponType?: string; accent?: number; set?: string }
const SET_DEFS: Record<string, { name: string; icon: string; attack: number; hp: number; defense: number; crit: number }> = {
  gelo: { name: "Gelo Eterno", icon: "❄️", attack: 10, hp: 90, defense: 6, crit: 0.04 },
  eclipse: { name: "Eclipse Carmesim", icon: "🌑", attack: 16, hp: 60, defense: 4, crit: 0.06 },
  dourado: { name: "Soberano Dourado", icon: "✨", attack: 14, hp: 110, defense: 8, crit: 0.03 },
  dragao: { name: "Dragão Ancião", icon: "🐲", attack: 18, hp: 140, defense: 10, crit: 0.02 },
};
const EQUIPMENT: EquipItem[] = [
  { id: "adagas-monarca", name: "Adagas do Soberano", slot: "weapon", icon: "🗡️", cost: 0, attack: 8, hp: 0, defense: 0, crit: 0.03, rarity: "epico", desc: "Suas adagas de sombra fiéis.", weaponType: "adagas", accent: 0xc084fc },
  { id: "lamina-vazio", name: "Lâmina do Vazio SSS", slot: "weapon", icon: "🌙", cost: 2600, attack: 28, hp: 0, defense: 0, crit: 0.05, rarity: "lendario", desc: "Corta até a escuridão do portal.", weaponType: "katana", accent: 0x38e1ff },
  { id: "foice-ceifador", name: "Foice do Ceifador SSSS", slot: "weapon", icon: "☠️", cost: 5800, attack: 45, hp: 60, defense: 0, crit: 0.06, rarity: "supremo", desc: "Quem vê a foice, já virou sombra.", weaponType: "foice", accent: 0x4ade80, set: "eclipse" },
  { id: "manto-monarca", name: "Manto do Soberano", slot: "armor", icon: "🧥", cost: 0, attack: 0, hp: 60, defense: 3, crit: 0, rarity: "epico", desc: "Casaco longo preto da prévia, reforçado com sombra." },
  { id: "armadura-abismo", name: "Armadura do Abismo", slot: "armor", icon: "🛡️", cost: 2400, attack: 8, hp: 160, defense: 9, crit: 0, rarity: "lendario", desc: "Placas negras do Comandante do Abismo." },
  { id: "peitoral-dragao", name: "Peitoral do Dragão Ancião", slot: "armor", icon: "🐲", cost: 5500, attack: 14, hp: 260, defense: 14, crit: 0.02, rarity: "supremo", desc: "Escamas que nenhum chefão atravessa.", accent: 0xff8a3c, set: "dragao" },
  { id: "oculos-nero", name: "Óculos do Nero", slot: "helmet", icon: "🕶️", cost: 350, attack: 4, hp: 20, defense: 1, crit: 0.03, rarity: "raro", desc: "Estilo e precisão. Enxerga o ponto fraco." },
  { id: "elmo-comandante", name: "Elmo do Comandante", slot: "helmet", icon: "⛑️", cost: 2000, attack: 12, hp: 90, defense: 6, crit: 0.01, rarity: "lendario", desc: "Chifres de sombra que impõem respeito." },
  { id: "coroa-monarca", name: "Coroa do Soberano SSSS", slot: "helmet", icon: "👑", cost: 6400, attack: 22, hp: 160, defense: 10, crit: 0.06, rarity: "supremo", desc: "A coroa de quem manda na Legião.", accent: 0xffc93c, set: "dourado" },
  { id: "botas-passo", name: "Botas do Passo Sombrio", slot: "boots", icon: "🥾", cost: 450, attack: 3, hp: 30, defense: 2, crit: 0.01, rarity: "raro", desc: "Dash mais afiado, passo sem som." },
  { id: "botas-vento", name: "Botas do Vento Negro", slot: "boots", icon: "💨", cost: 2300, attack: 12, hp: 85, defense: 5, crit: 0.03, rarity: "lendario", desc: "Você chega antes da própria sombra.", accent: 0x38e1ff, set: "gelo" },
  { id: "anel-sombra", name: "Anel da Sombra", slot: "ring", icon: "💍", cost: 600, attack: 8, hp: 0, defense: 0, crit: 0.04, rarity: "epico", desc: "Um sussurro roxo em cada golpe." },
  { id: "anel-soberano", name: "Anel do Soberano SSSS", slot: "ring", icon: "🔮", cost: 4600, attack: 30, hp: 80, defense: 4, crit: 0.07, rarity: "supremo", desc: "Poder de soberano concentrado no dedo.", accent: 0xff2ea6, set: "dourado" },
  { id: "asas-anjo", name: "Asas do Arcanjo Caído", slot: "wings", icon: "🪽", cost: 3200, attack: 16, hp: 120, defense: 6, crit: 0.02, rarity: "lendario", desc: "Asas negras que escurecem o portal." },
  { id: "asas-abismo", name: "Asas do Abismo Final", slot: "wings", icon: "🦇", cost: 7000, attack: 32, hp: 220, defense: 10, crit: 0.04, rarity: "supremo", desc: "O céu treme quando você abre as asas.", accent: 0xff2ea6, set: "eclipse" },
  { id: "amuleto-sistema", name: "Amuleto do Núcleo", slot: "accessory", icon: "◆", cost: 750, attack: 10, hp: 60, defense: 3, crit: 0.02, rarity: "epico", desc: "Uma janela azul miniatura pendurada no pescoço." },
  { id: "coracao-portal", name: "Coração do Portal SSSS", slot: "accessory", icon: "💜", cost: 6100, attack: 32, hp: 190, defense: 8, crit: 0.04, rarity: "supremo", desc: "O núcleo de um portal batendo no seu peito.", accent: 0xa855f7, set: "eclipse" },
  /* --- arsenal expandido: cada peça muda a forma do Nero 3D --- */
  { id: "espadao-abismo", name: "Espadão do Abismo", slot: "weapon", icon: "⚔️", cost: 1800, attack: 22, hp: 40, defense: 2, crit: 0.01, rarity: "lendario", desc: "Lâmina gigante negra com fio roxo. O Nero vira uma muralha que corta.", weaponType: "espada-grande", accent: 0xa855f7 },
  { id: "arco-veu", name: "Arco Arcano do Véu", slot: "weapon", icon: "🏹", cost: 1500, attack: 18, hp: 0, defense: 0, crit: 0.09, rarity: "lendario", desc: "Arco de energia azul que flutua na mão. Crítico altíssimo.", weaponType: "arco", accent: 0x38e1ff, set: "gelo" },
  { id: "cajado-vazio", name: "Cajado do Vazio", slot: "weapon", icon: "🔮", cost: 2100, attack: 26, hp: 30, defense: 0, crit: 0.04, rarity: "lendario", desc: "Orbe do vazio girando na ponta. Explosões rosa-neon.", weaponType: "cajado", accent: 0xe879f9 },
  { id: "garras-eclipse", name: "Garras do Eclipse", slot: "weapon", icon: "🐾", cost: 3200, attack: 30, hp: 50, defense: 0, crit: 0.08, rarity: "supremo", desc: "Garras carmesim nos punhos. Pancadaria com estilo SSS.", weaponType: "punhos", accent: 0xff2e4d, set: "eclipse" },
  { id: "katana-gelo", name: "Katana do Gelo Eterno", slot: "weapon", icon: "🧊", cost: 2900, attack: 27, hp: 40, defense: 2, crit: 0.07, rarity: "supremo", desc: "Lâmina de gelo que nunca derrete, fio azul brilhante.", weaponType: "katana", accent: 0x7dd3fc, set: "gelo" },
  { id: "lanca-dourada", name: "Lança Dourada do Soberano", slot: "weapon", icon: "🔱", cost: 3600, attack: 32, hp: 70, defense: 3, crit: 0.05, rarity: "supremo", desc: "Espadão dourado SSSS com brilho de realeza.", weaponType: "espada-grande", accent: 0xffc93c, set: "dourado" },
  { id: "manto-eclipse", name: "Manto do Eclipse", slot: "armor", icon: "🌑", cost: 1700, attack: 10, hp: 110, defense: 6, crit: 0.03, rarity: "lendario", desc: "Capa longa carmesim com gola alta de vampiro caçador.", accent: 0xff2e4d, set: "eclipse" },
  { id: "couraca-gelo", name: "Couraça do Gelo Eterno", slot: "armor", icon: "❄️", cost: 1900, attack: 8, hp: 150, defense: 10, crit: 0.02, rarity: "lendario", desc: "Cristais de gelo brotando dos ombros e do peito.", accent: 0x38e1ff, set: "gelo" },
  { id: "tunica-arcana", name: "Túnica Arcana do Véu", slot: "armor", icon: "🧙", cost: 1300, attack: 16, hp: 70, defense: 4, crit: 0.04, rarity: "epico", desc: "Robe azul com runas brilhantes e cinto de orbes.", accent: 0x38b6ff },
  { id: "armadura-dourada", name: "Armadura Dourada SSSS", slot: "armor", icon: "✨", cost: 4200, attack: 16, hp: 220, defense: 13, crit: 0.02, rarity: "supremo", desc: "Placas de ouro negro com ombreiras de rei.", accent: 0xffc93c, set: "dourado" },
  { id: "capuz-veu", name: "Capuz do Véu", slot: "helmet", icon: "🥷", cost: 900, attack: 8, hp: 50, defense: 3, crit: 0.05, rarity: "epico", desc: "Capuz pontudo de assassino das sombras.", accent: 0xa855f7 },
  { id: "mascara-eclipse", name: "Máscara do Eclipse", slot: "helmet", icon: "🎭", cost: 1600, attack: 13, hp: 60, defense: 4, crit: 0.06, rarity: "lendario", desc: "Meia-máscara carmesim com um olho brilhando.", accent: 0xff2e4d, set: "eclipse" },
  { id: "tiara-gelo", name: "Tiara do Gelo Eterno", slot: "helmet", icon: "🧊", cost: 1800, attack: 14, hp: 80, defense: 5, crit: 0.05, rarity: "lendario", desc: "Cristais de gelo como coroa de inverno.", accent: 0x7dd3fc, set: "gelo" },
  { id: "elmo-dragao", name: "Elmo do Dragão Ancião", slot: "helmet", icon: "🐲", cost: 3400, attack: 19, hp: 130, defense: 9, crit: 0.03, rarity: "supremo", desc: "Chifres enormes de dragão e olhos de fogo.", accent: 0xff8a3c, set: "dragao" },
  { id: "grevas-douradas", name: "Grevas Douradas", slot: "boots", icon: "🦵", cost: 1400, attack: 9, hp: 80, defense: 6, crit: 0.01, rarity: "lendario", desc: "Caneleiras de ouro com joelheiras pontudas.", accent: 0xffc93c, set: "dourado" },
  { id: "botas-chamas", name: "Botas das Chamas", slot: "boots", icon: "🔥", cost: 2000, attack: 15, hp: 70, defense: 4, crit: 0.04, rarity: "lendario", desc: "Chamas laranja subindo pelas canelas a cada passo.", accent: 0xff8a3c, set: "dragao" },
  { id: "botas-gelo", name: "Botas do Gelo Eterno", slot: "boots", icon: "⛸️", cost: 1200, attack: 7, hp: 90, defense: 7, crit: 0.02, rarity: "epico", desc: "Cristais de gelo nas canelas, rastro congelado.", accent: 0x38e1ff, set: "gelo" },
  { id: "anel-gelo", name: "Anel do Gelo Eterno", slot: "ring", icon: "💎", cost: 1100, attack: 14, hp: 40, defense: 2, crit: 0.05, rarity: "lendario", desc: "Diamante azul orbitando o dedo.", accent: 0x38e1ff, set: "gelo" },
  { id: "anel-eclipse", name: "Anel do Eclipse", slot: "ring", icon: "🌑", cost: 1900, attack: 20, hp: 30, defense: 0, crit: 0.07, rarity: "lendario", desc: "Pedra carmesim com anel de energia girando.", accent: 0xff2e4d, set: "eclipse" },
  { id: "asas-gelo", name: "Asas do Gelo Eterno", slot: "wings", icon: "🧊", cost: 2600, attack: 15, hp: 130, defense: 8, crit: 0.02, rarity: "lendario", desc: "Asas de cristal azul translúcido.", accent: 0x7dd3fc, set: "gelo" },
  { id: "asas-douradas", name: "Asas Douradas SSSS", slot: "wings", icon: "🪽", cost: 4600, attack: 24, hp: 180, defense: 9, crit: 0.03, rarity: "supremo", desc: "Penas de ouro que brilham como sol negro.", accent: 0xffc93c, set: "dourado" },
  { id: "asas-dragao", name: "Asas do Dragão Ancião", slot: "wings", icon: "🐉", cost: 5200, attack: 28, hp: 200, defense: 10, crit: 0.03, rarity: "supremo", desc: "Membranas de dragão com garras nas pontas.", accent: 0xff8a3c, set: "dragao" },
  { id: "colar-lua", name: "Colar da Lua Negra", slot: "accessory", icon: "🌙", cost: 1000, attack: 12, hp: 70, defense: 3, crit: 0.04, rarity: "epico", desc: "Lua crescente prateada no peito.", accent: 0xe9d5ff },
  { id: "olho-vazio", name: "Olho do Vazio", slot: "accessory", icon: "👁️", cost: 2300, attack: 22, hp: 60, defense: 2, crit: 0.08, rarity: "lendario", desc: "Um olho rosa que flutua e encara o chefão.", accent: 0xff2ea6, set: "eclipse" },
  { id: "chave-portal", name: "Chave do Portal SSSS", slot: "accessory", icon: "🗝️", cost: 3900, attack: 26, hp: 150, defense: 7, crit: 0.04, rarity: "supremo", desc: "A chave dourada que abre qualquer portal.", accent: 0xffc93c, set: "dourado" },
  { id: "escama-dragao", name: "Escama do Dragão Ancião", slot: "accessory", icon: "🐲", cost: 3000, attack: 20, hp: 170, defense: 9, crit: 0.02, rarity: "supremo", desc: "Escama viva que pulsa laranja no peito.", accent: 0xff8a3c, set: "dragao" },
];
const equipOf = (id: string | null | undefined): EquipItem | null => EQUIPMENT.find((x) => x.id === id) ?? null;
function equipmentBonus(s: GameState) {
  const ids = [s.equipment.weapon, s.equipment.armor, s.equipment.helmet, s.equipment.boots, s.equipment.ring, s.equipment.wings, s.equipment.accessory];
  const base = ids.reduce(
    (acc, id) => {
      const item = equipOf(id);
      if (!item) return acc;
      return { attack: acc.attack + item.attack, hp: acc.hp + item.hp, defense: acc.defense + item.defense, crit: acc.crit + item.crit };
    },
    { attack: 0, hp: 0, defense: 0, crit: 0 },
  );
  for (const [setId, set] of Object.entries(SET_DEFS)) {
    const count = ids.filter((id) => equipOf(id)?.set === setId).length;
    if (count >= 3) {
      base.attack += set.attack; base.hp += set.hp; base.defense += set.defense; base.crit += set.crit;
    }
  }
  return base;
}
const setCountOf = (s: GameState, setId: string) =>
  [s.equipment.weapon, s.equipment.armor, s.equipment.helmet, s.equipment.boots, s.equipment.ring, s.equipment.wings, s.equipment.accessory]
    .filter((id) => equipOf(id)?.set === setId).length;

/* ---------- Status do caçador ---------- */
interface Stats { attack: number; maxHp: number; maxMana: number; defense: number; crit: number; critDmg: number; dodge: number; power: number }
function statsOf(s: GameState): Stats {
  const ri = rankIndex(s.hunterRank);
  const g = guildOf(s.guildId)?.bonus ?? { damage: 0, hp: 0, defense: 0, crit: 0 };
  const essence = Math.min(18, s.owned.filter((id) => id.startsWith("drop-")).length);
  const eq = equipmentBonus(s);
  const skin = skinOf(s.skinId);
  const cls = classOf(s);
  const attack = Math.round(16 + (s.level - 1) * 2.1 + s.allocStats.str * 1.2 + s.allocStats.int * 0.5 + ri * 4 + g.damage + essence + eq.attack + skin.attack + cls.attack + activeShadowPower(s) * 0.03);
  const maxHp = Math.round(220 + (s.level - 1) * 16 + s.allocStats.vit * 12 + ri * 35 + g.hp + eq.hp + skin.hp + cls.hp);
  const maxMana = Math.round(90 + s.allocStats.int * 8 + s.level * 1.5);
  const defense = Math.round(4 + s.allocStats.vit * 0.3 + ri * 1.5 + g.defense + eq.defense + cls.defense);
  const crit = clamp(0.08 + s.allocStats.per * 0.004 + g.crit + eq.crit + cls.crit, 0, 0.6);
  const dodge = clamp(0.04 + s.allocStats.agi * 0.003 + cls.dodge, 0, 0.3);
  const power = Math.round(attack * 5 + maxHp * 0.45 + defense * 6 + crit * 700 + activeShadowPower(s) * 0.18 + s.level * 18 + ri * 120);
  return { attack, maxHp, maxMana, defense, crit, critDmg: 2.2, dodge, power };
}
const MAX_LEVEL = 60;
const xpNeed = (level: number) => Math.round(90 + level * 45 + level * level * 1.6);
/* Chefão do portal tem vida/dano próprios do rank; só um ajuste leve se você voltar overlevel. */
const scaledBossHp = (level: number, portal: PortalDef) => Math.round(portal.hp * (1 + clamp(level - portal.reqLevel, 0, 20) * 0.02));
const xpInLevel = (s: GameState) => (s.xp >= xpNeed(s.level) ? s.xp % xpNeed(s.level) : s.xp);
function gainXp(s: GameState, amount: number): { state: GameState; levels: number } {
  let level = s.level;
  let xp = xpInLevel(s) + amount;
  let levels = 0;
  while (xp >= xpNeed(level) && level < MAX_LEVEL) { xp -= xpNeed(level); level += 1; levels += 1; }
  return { state: { ...s, level, xp }, levels };
}

/* Progressão realista: traz saves antigos (nível/NP/atributos absurdos) pra escala normal. */
function normalizeState(s: GameState): GameState {
  const level = clamp(Math.round(s.level) || 1, 1, MAX_LEVEL);
  let next: GameState = {
    ...s,
    level,
    xp: clamp(s.xp, 0, xpNeed(level) - 1),
    coins: clamp(s.coins, 0, 15000),
    potions: clamp(s.potions, 0, 30),
    bonusStatPoints: clamp(s.bonusStatPoints, 0, 40),
    guildPoints: clamp(s.guildPoints, 0, 5000),
    shadows: s.shadows.map((sh) => {
      const portal = PORTALS.find((x) => x.mobId === sh.mobId);
      return { ...sh, level: clamp(sh.level, 1, 10), power: portal ? portal.shadowPower : clamp(sh.power, 40, 650) };
    }),
  };
  next = { ...next, allocStats: {
    str: clamp(next.allocStats.str, 0, 60), agi: clamp(next.allocStats.agi, 0, 60),
    vit: clamp(next.allocStats.vit, 0, 60), int: clamp(next.allocStats.int, 0, 60),
    per: clamp(next.allocStats.per, 0, 60),
  }, equipment: {
    weapon: equipOf(next.equipment.weapon) ? next.equipment.weapon : "adagas-monarca",
    armor: equipOf(next.equipment.armor) ? next.equipment.armor : "manto-monarca",
    accessory: equipOf(next.equipment.accessory) ? next.equipment.accessory : null,
    helmet: equipOf(next.equipment.helmet) ? next.equipment.helmet : null,
    boots: equipOf(next.equipment.boots) ? next.equipment.boots : null,
    ring: equipOf(next.equipment.ring) ? next.equipment.ring : null,
    wings: equipOf(next.equipment.wings) ? next.equipment.wings : null,
  } };
  const earned = statPointsEarned(next);
  const allocated = statPointsAllocated(next);
  if (allocated > earned && allocated > 0) {
    const k = earned / allocated;
    next = { ...next, allocStats: {
      str: Math.floor(next.allocStats.str * k), agi: Math.floor(next.allocStats.agi * k),
      vit: Math.floor(next.allocStats.vit * k), int: Math.floor(next.allocStats.int * k),
      per: Math.floor(next.allocStats.per * k),
    } };
  }
  return next;
}

function defaultState(): GameState {
  return {
    classId: null, level: 1, xp: 0, hp: 240, potions: 3, coins: 50, wins: 0,
    godMode: false, mana: 110, skinId: "street", ownedSkins: ["street"], owned: [],
    equipment: { weapon: "adagas-monarca", armor: "manto-monarca", accessory: null, helmet: null, boots: null, ring: null, wings: null },
    currentMobId: null, enemyHp: 60, enemyMaxHp: 60, specialCooldown: 0,
    mobWins: {}, phase: "idle", lastReward: null,
    gold: 250, daru: 400, honor: 0,
    buildings: { prefeitura: 1, quartel: 1, academia: 1, fazenda: 1, refinaria: 1, arena: 1 },
    tech: { ataque: 0, defesa: 0, vida: 0, critico: 0 },
    lastCollectAt: 0, troopId: "lanceiros", troopCount: 5, troopLevel: 1, troopHp: 0, formation: "front",
    astrals: [], astralSlots: [null, null, null, null, null, null],
    sylphId: "fogo", ownedSylphs: ["fogo"], sylphLevel: 1, sylphCharge: 0,
    worldBossWins: 0, arenaPoints: 1000, arenaWins: 0, arenaLosses: 0,
    battleKind: "mob", rivalId: null, enemyName: "", enemyDamage: 0, enemyXp: 0, enemyCoins: 0, enemyGold: 0, enemyDaru: 0, enemyHonor: 0,
    missionsDate: "", missionProgress: {}, missionsClaimed: [], dungeonsDone: [], dungeonId: null, titleId: null, ownedMounts: [], mountId: null,
    kyanite: 300, catacombsFloor: 1, catacombsBest: 0, campaignStage: 1, enchants: {}, refines: {}, gems: {},
    talents: {}, skillLevels: {}, ownedRunes: [], equippedRunes: [], guardianId: "sentinela",
    ownedGuardians: ["sentinela"], arena3Wins: 0, chatMessages: [],
    portraitId: "nero-anime", portraitData: null, teamIds: [], ddtankWins: 0, ddtankLosses: 0,
    unlockedRegions: ["capital"], currentRegion: "capital", boardWins: 0, boardLosses: 0,
    houseId: null, housePoints: {}, learnedSpells: [], spellCasts: 0, quidditchWins: 0, quidditchLosses: 0, houseMilestones: [],
    modUnlocked: false, lastDrop: null,
    hunterRank: "E", allocStats: { str: 0, agi: 0, vit: 0, int: 0, per: 0 }, bonusStatPoints: 0,
    shadows: [], activeShadows: [], pendingExtraction: null,
    guildId: null, guildPoints: 0, portalsCleared: [], portalWins: 0, portalId: null,
    systemQuestDate: "", systemQuestProgress: {}, systemQuestClaimed: [],
  };
}

/* ---------- Combate ---------- */
interface FloatNum { id: number; side: "hero" | "enemy"; text: string; kind: "dmg" | "crit" | "heal" | "info"; x: number }
interface Run {
  kind: "portal" | "exam";
  portalId: string | null;
  modeId: string; arenaId: string; wave: number; waveTotal: number;
  baseHp: number; baseDamage: number; bossBaseName: string; bossBaseKind: BossKind;
  bossName: string; bossKind: BossKind; bossColor: string; shadowAnimKey: number;
  phase: "fight" | "victory" | "defeat";
  enemyHp: number; enemyMaxHp: number; enemyDamage: number;
  heroHp: number; heroMaxHp: number; mana: number; maxMana: number;
  combo: number; maxCombo: number; style: number; bestStyle: number; charge: number;
  weaponIdx: number; empowered: boolean; lastMove: string; repeatStreak: number;
  airborneUntil: number; airHits: number;
  telegraphAt: number | null; nextEnemyAt: number; bossPhase: number;
  slashId: number; slashRot: number; heroAnim: string; enemyAnim: string; heroAnimKey: number; enemyAnimKey: number;
  floats: FloatNum[]; cooldowns: Record<string, number>;
  critNext: boolean; dodged: number; perfectDodges: number; hits: number;
  lastHitAt: number; cinematic: boolean; slowmoKey: number; shakeKey: number;
  log: string; rewardLines: string[];
}

export function App() {
  const queryClient = useQueryClient();
  const loaded = useQuery({ queryKey: ["game"], queryFn: () => api.getGame({}) });
  const [state, setState] = useState<GameState | null>(null);
  const [tab, setTab] = useState<Tab>("lobby");
  const [run, setRun] = useState<Run | null>(null);
  const [notice, setNotice] = useState<{ title: string; lines: string[] } | null>(null);
  const [modOpen, setModOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [move, setMove] = useState({ x: 0, z: 0 });
  const [nearPoi, setNearPoi] = useState<string | null>(null);
  const [previewEquipId, setPreviewEquipId] = useState<string | null>(null);
  const [battleMode, setBattleMode] = useState("normal");
  const [arenaChoice, setArenaChoice] = useState("auto");
  const bufferedAttackRef = useRef(0);
  const pressAtRef = useRef<Record<string, number>>({});
  /* toque responde no pointerdown (sem esperar o click); click de teclado continua valendo, sem duplicar */
  const press = (key: string, fn: () => void) => ({
    onPointerDown: (e: { preventDefault: () => void }) => { e.preventDefault(); pressAtRef.current[key] = Date.now(); fn(); },
    onClick: () => { if (Date.now() - (pressAtRef.current[key] ?? 0) > 400) fn(); },
  });
  const equipTopRef = useRef<HTMLDivElement | null>(null);
  const [saved, setSaved] = useState(false);
  const [log, setLog] = useState("[NÚCLEO] Bem-vindo, caçador Nero. Um portal se abriu. Feche ele.");
  const runRef = useRef<Run | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const floatId = useRef(0);
  const rewardedRef = useRef(false);
  const dodgeUntilRef = useRef(0);
  stateRef.current = state;

  const save = useMutation({
    mutationFn: (s: GameState) => api.saveGame({ state: s }),
    onSuccess: () => setSaved(true),
    onError: () => setSaved(false),
  });
  const reset = useMutation({
    mutationFn: () => api.resetGame({}),
    onSuccess: () => { setState(null); void queryClient.invalidateQueries({ queryKey: ["game"] }); },
    onError: () => {},
  });

  useEffect(() => {
    if (loaded.data && state === null) {
      let s = normalizeState(loaded.data.state ?? defaultState());
      if (s.systemQuestDate !== todayKey()) {
        s = { ...s, systemQuestDate: todayKey(), systemQuestProgress: {}, systemQuestClaimed: [] };
      }
      const st = statsOf(s);
      s = { ...s, hp: clamp(s.hp <= 0 ? st.maxHp : s.hp, 1, st.maxHp), mana: clamp(s.mana, 0, st.maxMana), phase: "idle" };
      setState(s);
    }
  }, [loaded.data, state]);

  useEffect(() => {
    if (!state) return;
    setSaved(false);
    const t = setTimeout(() => save.mutate(state), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function updateRun(next: Run | null) {
    runRef.current = next;
    setRun(next);
  }
  function addFloat(r: Run, side: "hero" | "enemy", text: string, kind: FloatNum["kind"]): Run {
    const id = ++floatId.current;
    return { ...r, floats: [...r.floats.slice(-7), { id, side, text, kind, x: rand(-46, 46) }] };
  }
  function styleGain(r: Run, move: string, base: number): { style: number; repeatStreak: number } {
    const repeat = r.lastMove === move;
    const streak = repeat ? r.repeatStreak + 1 : 0;
    const variety = repeat ? Math.max(0.25, 1 - streak * 0.22) : 1.25;
    return { style: clamp(r.style + base * variety, 0, 1000), repeatStreak: streak };
  }

  /* ----- iniciar luta ----- */
  function startPortal(portal: PortalDef) {
    const cur = stateRef.current;
    if (!cur) return;
    if (!cur.modUnlocked && cur.level < portal.reqLevel) {
      setLog(`[NÚCLEO] Portal Rank ${rankDef(portal.rank).label} exige nível ${portal.reqLevel}. Você está no nível ${cur.level}.`);
      return;
    }
    const st = statsOf(cur);
    const mode = modeOf(battleMode);
    const arena = arenaChoice === "auto" ? arenaOf(portal.arenaId) : arenaOf(arenaChoice);
    const baseHp = Math.round(scaledBossHp(cur.level, portal) * mode.hp);
    const baseDamage = Math.round((portal.damage + clamp(cur.level - portal.reqLevel, 0, 20) * 0.4) * mode.dmg);
    const waveTotal = mode.waves;
    const firstHp = waveTotal > 1 ? Math.round(baseHp * 0.45) : baseHp;
    const waveKinds: BossKind[] = ["beast", "serpent", portal.bossKind];
    rewardedRef.current = false;
    dodgeUntilRef.current = 0;
    updateRun({
      kind: "portal", portalId: portal.id,
      modeId: mode.id, arenaId: arena.id, wave: 1, waveTotal,
      baseHp, baseDamage, bossBaseName: portal.bossName, bossBaseKind: portal.bossKind,
      bossName: waveTotal > 1 ? `Lacaio do Portal · Onda 1/${waveTotal}` : portal.bossName,
      bossKind: waveTotal > 1 ? (waveKinds[0] ?? portal.bossKind) : portal.bossKind, bossColor: portal.color, shadowAnimKey: 0,
      phase: "fight", enemyHp: firstHp, enemyMaxHp: firstHp, enemyDamage: Math.round(baseDamage * (waveTotal > 1 ? 0.7 : 1)),
      heroHp: st.maxHp, heroMaxHp: st.maxHp, mana: st.maxMana, maxMana: st.maxMana,
      combo: 0, maxCombo: 0, style: 0, bestStyle: 0, charge: 0,
      weaponIdx: 0, empowered: false, lastMove: "", repeatStreak: 0,
      airborneUntil: 0, airHits: 0,
      telegraphAt: null, nextEnemyAt: Date.now() + 2600, bossPhase: 1,
      slashId: 0, slashRot: -38, heroAnim: "idle", enemyAnim: "idle", heroAnimKey: 0, enemyAnimKey: 0,
      floats: [], cooldowns: {}, critNext: false, dodged: 0, perfectDodges: 0, hits: 0,
      lastHitAt: 0, cinematic: false, slowmoKey: 0, shakeKey: 0,
      log: `[NÚCLEO] ${mode.icon} ${mode.name} na ${arena.icon} ${arena.name}. ${portal.bossName} detectado — padrão: ${BOSS_PATTERNS[portal.bossKind].label}. ${arena.desc}`,
      rewardLines: [],
    });
  }
  function startExam() {
    const cur = stateRef.current;
    if (!cur) return;
    const next = nextRankDef(cur);
    if (!next) { setLog("[NÚCLEO] Você já é o SOBERANO. Não há rank acima."); return; }
    if (!examReady(cur)) {
      setLog(`[NÚCLEO] Exame de Rank ${next.label} exige nível ${next.reqLevel} e ${next.reqWins} vitórias. Você: nível ${cur.level}, ${cur.wins} vitórias.`);
      return;
    }
    const st = statsOf(cur);
    const idx = rankIndex(next.id);
    rewardedRef.current = false;
    dodgeUntilRef.current = 0;
    updateRun({
      kind: "exam", portalId: null, modeId: "normal", arenaId: "trono", wave: 1, waveTotal: 1,
      baseHp: Math.round(420 * Math.pow(1.42, idx)), baseDamage: 11 + idx * 7,
      bossBaseName: `Guardião do Exame · Rank ${next.label}`, bossBaseKind: "knight",
      bossName: `Guardião do Exame · Rank ${next.label}`, bossKind: "knight", bossColor: next.color, shadowAnimKey: 0,
      phase: "fight", enemyHp: Math.round(420 * Math.pow(1.42, idx)), enemyMaxHp: Math.round(420 * Math.pow(1.42, idx)),
      enemyDamage: 11 + idx * 7,
      heroHp: st.maxHp, heroMaxHp: st.maxHp, mana: st.maxMana, maxMana: st.maxMana,
      combo: 0, maxCombo: 0, style: 0, bestStyle: 0, charge: 0,
      weaponIdx: 0, empowered: false, lastMove: "", repeatStreak: 0,
      airborneUntil: 0, airHits: 0,
      telegraphAt: null, nextEnemyAt: Date.now() + 2600, bossPhase: 1,
      slashId: 0, slashRot: -38, heroAnim: "idle", enemyAnim: "idle", heroAnimKey: 0, enemyAnimKey: 0,
      floats: [], cooldowns: {}, critNext: false, dodged: 0, perfectDodges: 0, hits: 0,
      lastHitAt: 0, cinematic: false, slowmoKey: 0, shakeKey: 0,
      log: `[NÚCLEO] Exame de reavaliação iniciado. Derrote o guardião e vire Rank ${next.label}.`,
      rewardLines: [],
    });
  }

  /* ----- dano no chefão ----- */
  function dealDamage(r: Run, cur: GameState, rawMult: number, move: string, styleBase: number, opts?: { critForce?: boolean; label?: string }): Run {
    const st = statsOf(cur);
    const weapon = WEAPONS[r.weaponIdx] ?? WEAPONS[0]!;
    const airborne = Date.now() < r.airborneUntil;
    const arena = arenaOf(r.arenaId);
    const crit = opts?.critForce || r.critNext || Math.random() < st.crit + weapon.critBonus + arena.crit;
    const classFav = classOf(cur).weaponId === weapon.id;
    let dmg = st.attack * rawMult * weapon.mult * (classFav ? 1.18 : 1) * (1 + Math.min(0.5, r.combo * 0.004)) * rand(0.9, 1.13) * arena.dmg;
    const blocked = guardingNow(r.bossKind, r.bossPhase, Date.now()) && move.startsWith("attack-") && !airborne && !r.empowered;
    if (blocked) dmg *= 0.25;
    if (airborne) dmg *= 1.25;
    if (r.empowered) dmg *= 1.6;
    if (crit) dmg *= st.critDmg;
    dmg = Math.max(1, Math.round(dmg));
    const sg = styleGain(r, move, styleBase * weapon.styleGain * (crit ? 1.35 : 1) * (airborne ? 1.4 : 1) * arena.style * modeOf(r.modeId).style);
    const combo = r.combo + 1;
    const enemyHp = Math.max(0, r.enemyHp - dmg);
    const t3 = r.bossKind === "demon" ? 0.45 : 0.33;
    const t2 = r.bossKind === "demon" ? 0.75 : 0.66;
    const phase = enemyHp <= r.enemyMaxHp * t3 ? 3 : enemyHp <= r.enemyMaxHp * t2 ? 2 : 1;
    let next: Run = {
      ...r,
      enemyHp, combo, maxCombo: Math.max(r.maxCombo, combo),
      style: sg.style, bestStyle: Math.max(r.bestStyle, sg.style), repeatStreak: sg.repeatStreak, lastMove: move,
      charge: clamp(r.charge + (crit ? 7 : 4.5) * arena.charge, 0, 100),
      mana: clamp(r.mana + arena.manaPerHit, 0, r.maxMana),
      empowered: false, critNext: false, hits: r.hits + 1, lastHitAt: Date.now(),
      slashId: r.slashId + 1, slashRot: r.slashRot === -38 ? 24 : -38,
      enemyAnim: "hurt", enemyAnimKey: r.enemyAnimKey + 1,
      bossPhase: phase,
      airHits: airborne ? r.airHits + 1 : r.airHits,
      airborneUntil: airborne ? Math.max(r.airborneUntil, Date.now() + 620) : r.airborneUntil,
      log: blocked ? "🛡️ BLOQUEADO! A guarda frontal segurou o golpe — Launcher ou golpe potencializado quebra a guarda!"
        : phase > r.bossPhase
        ? phase === 3 ? `⚠ ${r.bossName} entrou em FÚRIA! Golpes duplos vindo — dash na hora certa!` : `${r.bossName} enfureceu! Ataques mais rápidos!`
        : opts?.label ?? r.log,
    };
    next = addFloat(next, "enemy", blocked ? `${fmt(dmg)} BLOQUEIO` : crit ? `${fmt(dmg)} CRIT!` : fmt(dmg), crit ? "crit" : "dmg");
    if (enemyHp <= 0 && next.phase === "fight") {
      if (next.wave < next.waveTotal) {
        const wave = next.wave + 1;
        const isBoss = wave >= next.waveTotal;
        const waveKinds: BossKind[] = ["beast", "serpent", next.bossBaseKind];
        const hp = isBoss ? next.baseHp : Math.round(next.baseHp * 0.6);
        next = {
          ...next, wave, enemyHp: hp, enemyMaxHp: hp,
          enemyDamage: Math.round(next.baseDamage * (isBoss ? 1 : 0.82)),
          bossName: isBoss ? next.bossBaseName : `Guardião da Onda · Onda ${wave}/${next.waveTotal}`,
          bossKind: waveKinds[wave - 1] ?? next.bossBaseKind,
          bossPhase: 1, telegraphAt: null, nextEnemyAt: Date.now() + 2400, airborneUntil: 0, enemyAnim: "attack", enemyAnimKey: next.enemyAnimKey + 1,
          heroHp: clamp(next.heroHp + next.heroMaxHp * 0.14, 0, next.heroMaxHp),
          mana: clamp(next.mana + next.maxMana * 0.3, 0, next.maxMana),
          log: isBoss ? `🌊 Última onda! ${next.bossBaseName} em pessoa — padrão: ${BOSS_PATTERNS[next.bossBaseKind].label}.` : `🌊 Onda ${wave}/${next.waveTotal}! Guardião novo na arena (+14% de vida recuperada).`,
        };
        next = addFloat(next, "enemy", `ONDA ${wave}!`, "info");
      } else {
        next = { ...next, phase: "victory", enemyAnim: "die", telegraphAt: null };
        setTimeout(() => victory(runRef.current), 650);
      }
    }
    return next;
  }

  function attack() {
    const r = runRef.current; const cur = stateRef.current;
    if (!r || !cur || r.phase !== "fight" || r.cinematic) return;
    const now = Date.now();
    const cdLeft = (r.cooldowns.attack ?? 0) - now;
    if (cdLeft > 0) {
      /* buffer de input: o toque não se perde, o golpe sai assim que liberar */
      if (cdLeft < 260 && bufferedAttackRef.current < now) {
        bufferedAttackRef.current = now + cdLeft + 40;
        setTimeout(() => { bufferedAttackRef.current = 0; attack(); }, cdLeft + 5);
      }
      return;
    }
    const weapon = WEAPONS[r.weaponIdx] ?? WEAPONS[0]!;
    const airborne = now < r.airborneUntil;
    const cd = weapon.id === "adagas" ? 150 : weapon.id === "punhos" ? 185 : weapon.id === "katana" ? 225 : weapon.id === "foice" ? 295 : 365;
    let next = dealDamage(r, cur, 1, `attack-${weapon.id}`, airborne ? 34 : 26);
    next = { ...next, heroAnim: airborne ? "air" : "attack", heroAnimKey: next.heroAnimKey + 1, cooldowns: { ...next.cooldowns, attack: now + cd } };
    updateRun(next);
  }

  function swapWeapon() {
    const r = runRef.current;
    if (!r || r.phase !== "fight" || r.cinematic) return;
    const now = Date.now();
    if ((r.cooldowns.swap ?? 0) > now) return;
    const nextIdx = (r.weaponIdx + 1) % WEAPONS.length;
    const weapon = WEAPONS[nextIdx] ?? WEAPONS[0]!;
    const inCombo = r.combo > 0 && now - r.lastHitAt < 2600;
    const sg = styleGain(r, "swap", inCombo ? 55 : 18);
    let next: Run = {
      ...r, weaponIdx: nextIdx, empowered: inCombo,
      style: sg.style, bestStyle: Math.max(r.bestStyle, sg.style), repeatStreak: sg.repeatStreak, lastMove: "swap",
      cooldowns: { ...r.cooldowns, swap: now + 210, attack: 0 },
      log: inCombo ? `Troca no meio do combo! ${weapon.name} — próximo golpe +60% de dano!` : `${weapon.icon} ${weapon.name} equipada. ${weapon.desc}`,
    };
    next = addFloat(next, "hero", weapon.icon, "info");
    updateRun(next);
  }

  function launcher() {
    const r = runRef.current; const cur = stateRef.current;
    if (!r || !cur || r.phase !== "fight" || r.cinematic) return;
    const now = Date.now();
    if ((r.cooldowns.launcher ?? 0) > now) return;
    if (now < r.airborneUntil) {
      /* Slam: joga o chefão no chão */
      let next = dealDamage(r, cur, 2.6, "slam", 70, { label: "💥 SLAM! O chefão esmagou o chão do portal!" });
      next = { ...next, airborneUntil: 0, airHits: 0, heroAnim: "air", heroAnimKey: next.heroAnimKey + 1, shakeKey: next.shakeKey + 1, cooldowns: { ...next.cooldowns, launcher: now + 2600 } };
      updateRun(next);
      return;
    }
    if (r.mana < 15) { updateRun({ ...r, log: "[NÚCLEO] Mana insuficiente para o Launcher (15)." }); return; }
    let next = dealDamage(r, cur, 1.5, "launcher", 62, { label: "🚀 LAUNCHER! Chefão no ar — JUGGLE ele sem deixar cair!" });
    next = {
      ...next, mana: next.mana - 15, airborneUntil: now + 3000, airHits: 0,
      telegraphAt: null, nextEnemyAt: now + 4200,
      heroAnim: "air", heroAnimKey: next.heroAnimKey + 1,
      cooldowns: { ...next.cooldowns, launcher: now + 900 },
    };
    updateRun(next);
  }

  function dash() {
    const r = runRef.current;
    if (!r || r.phase !== "fight" || r.cinematic) return;
    const now = Date.now();
    if ((r.cooldowns.dash ?? 0) > now) return;
    dodgeUntilRef.current = now + 520;
    const perfectWindow = !!r.telegraphAt && r.telegraphAt - now < 520;
    const sg = styleGain(r, "dash", perfectWindow ? 46 : 10);
    let next: Run = {
      ...r, heroAnim: "dash", heroAnimKey: r.heroAnimKey + 1,
      style: sg.style, bestStyle: Math.max(r.bestStyle, sg.style), repeatStreak: sg.repeatStreak, lastMove: "dash",
      charge: clamp(r.charge + (perfectWindow ? 10 : 2), 0, 100),
      cooldowns: { ...r.cooldowns, dash: now + 600 },
      log: perfectWindow ? "Passo Sombrio no limite! Se esquivar, contra-ataque garantido." : "Passo Sombrio!",
    };
    updateRun(next);
  }

  function shadowStrike() {
    const r = runRef.current; const cur = stateRef.current;
    if (!r || !cur || r.phase !== "fight" || r.cinematic) return;
    const now = Date.now();
    if ((r.cooldowns.skill ?? 0) > now) return;
    if (r.mana < 30) { updateRun({ ...r, log: "[NÚCLEO] Mana insuficiente (30) para Comando do Soberano." }); return; }
    const shadows = activeShadowsOf(cur);
    let next: Run = { ...r, mana: r.mana - 30, cooldowns: { ...r.cooldowns, skill: now + 5200 }, heroAnim: "attack", heroAnimKey: r.heroAnimKey + 1, shadowAnimKey: r.shadowAnimKey + 1 };
    const hits = 3 + shadows.length;
    for (let i = 0; i < hits && next.enemyHp > 0; i += 1) {
      next = dealDamage(next, cur, 0.85, "shadow-strike", 30, { label: shadows.length ? `👥 Suas ${shadows.length} sombras atacaram junto!` : "👥 Comando do Soberano: a sombra golpeia!" });
    }
    updateRun(next);
  }

  function ultimate() {
    const r = runRef.current; const cur = stateRef.current;
    if (!r || !cur || r.phase !== "fight" || r.cinematic) return;
    if (r.charge < 100) { updateRun({ ...r, log: `[NÚCLEO] Ultimate em ${Math.floor(r.charge)}%. Bata, esquive e varie o combo para carregar.` }); return; }
    const cinematicRun: Run = { ...r, cinematic: true, charge: 0, shadowAnimKey: r.shadowAnimKey + 1, log: "SOMBRAS, VENHAM!." };
    updateRun(cinematicRun);
    setTimeout(() => {
      const curRun = runRef.current; const curState = stateRef.current;
      if (!curRun || !curState || curRun.phase !== "fight") return;
      let next: Run = { ...curRun, cinematic: false, shakeKey: curRun.shakeKey + 1, heroAnim: "attack", heroAnimKey: curRun.heroAnimKey + 1 };
      for (let i = 0; i < 6 && next.enemyHp > 0; i += 1) {
        next = dealDamage(next, curState, 2.1, "ultimate", 60, { critForce: i === 5, label: "👑 SOMBRAS, VENHAM!! O Legião do Véu devastou o chefão!" });
      }
      next = { ...next, style: clamp(next.style + 160, 0, 1000), bestStyle: Math.max(next.bestStyle, clamp(next.style + 160, 0, 1000)) };
      updateRun(next);
    }, 1750);
  }

  function usePotion() {
    const r = runRef.current; const cur = stateRef.current;
    if (!r || !cur || r.phase !== "fight") return;
    if (cur.potions <= 0) { updateRun({ ...r, log: "[NÚCLEO] Sem poções. Compre no Núcleo com NP." }); return; }
    const heal = Math.round(r.heroMaxHp * 0.45);
    setState({ ...cur, potions: cur.potions - 1 });
    let next: Run = { ...r, heroHp: clamp(r.heroHp + heal, 0, r.heroMaxHp), log: `🧪 Poção usada: +${fmt(heal)} de vida.` };
    next = addFloat(next, "hero", `+${fmt(heal)}`, "heal");
    updateRun(next);
  }

  /* ----- vitória / derrota ----- */
  function victory(r: Run | null) {
    const cur = stateRef.current;
    if (!r || !cur || rewardedRef.current) return;
    rewardedRef.current = true;
    const styleRank = styleRankOf(r.bestStyle);
    const styleBonusCoins = styleRank ? STYLE_RANKS.indexOf(styleRank) * 40 : 0;
    let next: GameState = { ...cur, wins: cur.wins + 1, hp: Math.max(1, Math.round(r.heroHp)), mana: Math.round(r.mana) };
    const lines: string[] = [];
    if (r.kind === "exam") {
      const nr = nextRankDef(cur);
      if (nr) {
        next = { ...next, hunterRank: nr.id, bonusStatPoints: next.bonusStatPoints + 5, coins: next.coins + 500 + styleBonusCoins };
        lines.push(`🏆 REAVALIAÇÃO APROVADA: você agora é caçador Rank ${nr.label}!`);
        lines.push("+5 pontos de atributo · +500 NP");
      }
    } else {
      const portal = portalOf(r.portalId);
      if (portal) {
        const mode = modeOf(r.modeId);
        const arena = arenaOf(r.arenaId);
        const styleShowBonus = r.modeId === "estilo" ? Math.round(r.bestStyle * 0.45) : 0;
        const gained = gainXp(next, Math.round(portal.xp * mode.reward * arena.xp));
        next = gained.state;
        const coins = Math.round(portal.coins * mode.reward * arena.coins) + styleBonusCoins + styleShowBonus;
        next = {
          ...next,
          coins: next.coins + coins,
          portalWins: next.portalWins + 1,
          portalsCleared: [...new Set([...next.portalsCleared, portal.id])],
          guildPoints: next.guildPoints + 60 + rankIndex(portal.rank) * 25,
          pendingExtraction: { name: portal.bossName, mobId: portal.mobId, grade: portal.shadowGrade, power: portal.shadowPower, attempts: 0 },
          lastDrop: { itemId: `drop-${portal.id}`, name: portal.dropName, rarity: portal.dropRarity, equipped: false, bonusCoins: 0 },
          owned: next.owned.length < 380 ? [...next.owned, `drop-${portal.id}-${Date.now()}`] : next.owned,
        };
        lines.push(`🌀 Portal Rank ${rankDef(portal.rank).label} FECHADO! · ${mode.icon} ${mode.name} · ${arena.icon} ${arena.name}`);
        lines.push(`+${fmt(Math.round(portal.xp * mode.reward * arena.xp))} XP · +${fmt(coins)} NP${styleBonusCoins ? ` (bônus de estilo ${styleRank?.letter})` : ""}${styleShowBonus ? ` (show de estilo +${fmt(styleShowBonus)} NP)` : ""}`);
        if (gained.levels > 0) lines.push(`⬆ LEVEL UP! Nível ${next.level} (+${gained.levels * 3} pontos de atributo)`);
        lines.push(`🎁 Drop 100%: ${portal.dropName} (${RARITY_LABEL[portal.dropRarity]}) — essência +2 de ataque`);
        lines.push(`👥 A sombra de ${portal.bossName} está no chão. Toque em SOMBRAS, VENHAM! para vincular!`);
      }
    }
    lines.push(`Combo máximo: ${r.maxCombo} hits · Melhor estilo: ${styleRank ? `${styleRank.letter} ${styleRank.name}` : "—"} · Esquivas perfeitas: ${r.perfectDodges}`);
    next = bumpQuest(next, "treino");
    if (r.kind === "portal") next = bumpQuest(next, "portais");
    if (r.bestStyle >= 620) next = bumpQuest(next, "estilo");
    setState(next);
    updateRun({ ...r, phase: "victory", rewardLines: lines, log: "[NÚCLEO] Chefão derrotado. Recompensas entregues." });
  }
  function defeat(r: Run) {
    const cur = stateRef.current;
    if (cur) setState({ ...cur, hp: Math.round(statsOf(cur).maxHp * 0.5), mana: statsOf(cur).maxMana });
    updateRun({ ...r, phase: "defeat", heroHp: 0, telegraphAt: null, log: "[NÚCLEO] Você caiu… mas um caçador do Véu nunca fica no chão. Levante e tente de novo." });
  }

  /* ----- relógio da luta: chefão ataca, estilo decai ----- */
  useEffect(() => {
    if (!run || run.phase !== "fight") return;
    const t = setInterval(() => {
      const r = runRef.current; const cur = stateRef.current;
      if (!r || !cur || r.phase !== "fight" || r.cinematic) return;
      const now = Date.now();
      if (r.combo > 0 && r.lastHitAt > 0 && now - r.lastHitAt > 3000) {
        updateRun({ ...r, combo: 0, style: Math.max(0, r.style - 90), lastHitAt: 0, log: "O combo esfriou… varie as armas e mantenha a pressão!" });
        return;
      }
      if (r.style > 0 && r.lastHitAt > 0 && now - r.lastHitAt > 1700) {
        updateRun({ ...r, style: Math.max(0, r.style - 7) });
        return;
      }
      if (now < r.airborneUntil) return; /* sem re-render à toa: responsivo no celular */
      if (r.telegraphAt && now >= r.telegraphAt) {
        const st = statsOf(cur);
        const dodged = dodgeUntilRef.current >= now - 80 || Math.random() < st.dodge * 0.55;
        const pattern = BOSS_PATTERNS[r.bossKind];
        const interval = Math.max(1050, (2900 - r.bossPhase * 480) * pattern.interval / arenaOf(r.arenaId).bossSpeed);
        if (dodged || cur.godMode) {
          const perfect = dodgeUntilRef.current >= now - 80 && !cur.godMode;
          let next: Run = {
            ...r, telegraphAt: null, nextEnemyAt: now + interval, dodged: r.dodged + 1,
            perfectDodges: r.perfectDodges + (perfect ? 1 : 0),
            charge: clamp(r.charge + (perfect ? 16 : 8), 0, 100),
            style: clamp(r.style + (perfect ? 85 : 30), 0, 1000),
            bestStyle: Math.max(r.bestStyle, clamp(r.style + (perfect ? 85 : 30), 0, 1000)),
            critNext: perfect, enemyAnim: "attack", enemyAnimKey: r.enemyAnimKey + 1,
            slowmoKey: perfect ? r.slowmoKey + 1 : r.slowmoKey,
            log: cur.godMode && !perfect ? `${r.bossName} atacou… mas você é o SOBERANO. Dano zero.` : perfect ? "⚡ ESQUIVA PERFEITA! Tempo lento — contra-ataque CRÍTICO agora!" : "[NÚCLEO] Você esquivou do golpe!",
          };
          next = addFloat(next, "hero", perfect ? "ESQUIVA PERFEITA!" : "ESQUIVOU!", "info");
          updateRun(next);
        } else {
          const dmg = Math.max(1, Math.round(r.enemyDamage * pattern.dmg * arenaOf(r.arenaId).bossDmg * (1 + (r.bossPhase - 1) * 0.26) * rand(0.88, 1.18) - st.defense * 0.55));
          const heroHp = Math.max(0, r.heroHp - dmg);
          const reaperDrain = r.bossKind === "reaper" ? Math.round(dmg * 0.9) : 0;
          let next: Run = {
            ...r, telegraphAt: null, nextEnemyAt: now + interval, heroHp,
            enemyHp: reaperDrain ? clamp(r.enemyHp + reaperDrain, 0, r.enemyMaxHp) : r.enemyHp,
            mana: reaperDrain ? Math.max(0, r.mana - 18) : r.mana,
            combo: 0, style: Math.max(0, r.style - 130),
            enemyAnim: "attack", enemyAnimKey: r.enemyAnimKey + 1,
            heroAnim: "hurt", heroAnimKey: r.heroAnimKey + 1, shakeKey: r.shakeKey + 1,
            log: reaperDrain ? `👁️ O Ceifador roubou ${fmt(reaperDrain)} de vida e 18 da sua mana! Não deixe ele encostar.` : `${r.bossName} acertou: -${fmt(dmg)} de vida! Dash (Passo Sombrio) quando o aviso piscar.`,
          };
          next = addFloat(next, "hero", `-${fmt(dmg)}`, "dmg");
          updateRun(next);
          if (heroHp <= 0) { setTimeout(() => { const rr = runRef.current; if (rr && rr.phase === "fight") defeat(rr); }, 650); }
        }
        return;
      }
      if (!r.telegraphAt && now >= r.nextEnemyAt) {
        const pattern = BOSS_PATTERNS[r.bossKind];
        const doubleStrike = r.bossPhase >= pattern.doubleFromPhase && Math.random() < pattern.doubleChance;
        const warn = r.bossKind === "dragon" ? "🐉 SOPRO DO ABISMO carregando — dano massivo, DASH no fim do aviso!"
          : r.bossKind === "serpent" ? "🐍 A Serpente encolheu para o bote — rápido, DASH!"
          : doubleStrike ? `⚠⚠ ${r.bossName} prepara GOLPE DUPLO (${pattern.label}) — dash duas vezes!`
          : `⚠ ${r.bossName} prepara um golpe pesado — DASH agora!`;
        updateRun({
          ...r, telegraphAt: now + Math.max(560, pattern.telegraph - (r.bossPhase - 1) * 110),
          log: warn,
        });
        if (doubleStrike) {
          setTimeout(() => {
            const rr = runRef.current;
            if (rr && rr.phase === "fight" && !rr.telegraphAt) {
              updateRun({ ...rr, telegraphAt: Date.now() + 600, nextEnemyAt: Date.now() + 2300, log: "⚠ Segundo golpe vindo — DASH de novo!" });
            }
          }, 1450);
        }
      }
    }, 130);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.phase, run?.kind, run?.portalId]);

  /* ----- vínculo sombrio ----- */
  function extractShadow() {
    const cur = stateRef.current;
    if (!cur || !cur.pendingExtraction) return;
    const p = cur.pendingExtraction;
    const chance = extractionChance(cur, p.grade);
    const ok = Math.random() * 100 < chance;
    if (ok) {
      const shadow = { uid: `sombra-${p.mobId}-${Date.now()}`, name: `Sombra de ${p.name}`, mobId: p.mobId, grade: p.grade, level: 1, power: p.power };
      let next: GameState = { ...cur, shadows: [...cur.shadows, shadow], pendingExtraction: null };
      if (next.activeShadows.length < 3) next = { ...next, activeShadows: [...next.activeShadows, shadow.uid] };
      next = bumpQuest(next, "extracao");
      setState(next);
      setLog(`👥 SOMBRAS, VENHAM!! ${shadow.name} (${p.grade}) entrou para o seu Legião do Véu!`);
      if (runRef.current?.phase === "victory") {
        updateRun({ ...runRef.current, rewardLines: [...runRef.current.rewardLines, `👥 SOMBRAS, VENHAM!! ${shadow.name} agora luta por você.`] });
      }
    } else if (p.attempts + 1 >= 3) {
      setState({ ...cur, pendingExtraction: null });
      setLog(`[NÚCLEO] A sombra de ${p.name} se dissipou após 3 tentativas. Derrote o chefão de novo para tentar outra vez.`);
    } else {
      setState({ ...cur, pendingExtraction: { ...p, attempts: p.attempts + 1 } });
      setLog(`[NÚCLEO] Vínculo falhou (${chance}% de chance). Tentativa ${p.attempts + 2} de 3 — grite SOMBRAS, VENHAM! de novo!`);
    }
  }

  if (!state) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[var(--bg)] text-white">
        <div className="sys-window px-8 py-6 text-center">
          <p className="sys-title text-sm font-black text-[#9fdcff]">NÚCLEO</p>
          <p className="pt-2 text-base font-bold">Carregando o caçador Nero…</p>
        </div>
      </div>
    );
  }

  const stats = statsOf(state);
  const rank = rankDef(state.hunterRank);
  const nextRank = nextRankDef(state);
  const points = statPointsAvailable(state);
  const xpPct = state.level >= MAX_LEVEL ? 100 : clamp((xpInLevel(state) / xpNeed(state.level)) * 100, 0, 100);

  const Bar = ({ pct, color, h = "h-3" }: { pct: number; color: string; h?: string }) => (
    <div className={`bar-shell ${h} w-full rounded-sm`}>
      <div className="bar-fill h-full" style={{ width: `${clamp(pct, 0, 100)}%`, background: `linear-gradient(90deg, ${color}88, ${color})`, boxShadow: `0 0 12px ${color}` }} />
    </div>
  );

  function alloc(key: AllocKey, delta: number) {
    const cur = stateRef.current;
    if (!cur) return;
    if (delta > 0 && statPointsAvailable(cur) <= 0) { setLog("[NÚCLEO] Sem pontos de atributo. Suba de nível, feche portais ou faça as missões diárias."); return; }
    if (delta < 0 && cur.allocStats[key] <= 0) return;
    setState({ ...cur, allocStats: { ...cur.allocStats, [key]: cur.allocStats[key] + delta } });
  }
  function claimQuest(q: SystemQuest) {
    const cur = stateRef.current;
    if (!cur) return;
    const progress = cur.systemQuestDate === todayKey() ? (cur.systemQuestProgress[q.id] ?? 0) : 0;
    if (progress < q.goal || cur.systemQuestClaimed.includes(q.id)) return;
    setState({ ...cur, coins: cur.coins + q.coins, bonusStatPoints: cur.bonusStatPoints + q.points, systemQuestClaimed: [...cur.systemQuestClaimed, q.id] });
    setNotice({ title: "MISSÃO CONCLUÍDA", lines: [q.name, `Recompensa: ${q.rewardText}`] });
  }
  function toggleShadow(uid: string) {
    const cur = stateRef.current;
    if (!cur) return;
    if (cur.activeShadows.includes(uid)) {
      setState({ ...cur, activeShadows: cur.activeShadows.filter((x) => x !== uid) });
    } else if (cur.activeShadows.length >= 3) {
      setLog("[NÚCLEO] Máximo de 3 sombras ativas. Desative uma para trocar.");
    } else {
      setState({ ...cur, activeShadows: [...cur.activeShadows, uid] });
      setLog("[NÚCLEO] Sombra invocada. Ela soma poder e ataca com você.");
    }
  }
  function levelShadow(uid: string) {
    const cur = stateRef.current;
    if (!cur) return;
    const sh = cur.shadows.find((x) => x.uid === uid);
    if (!sh) return;
    const cost = 40 * sh.level;
    if (cur.coins < cost) { setLog(`[NÚCLEO] Faltam NP: evoluir ${sh.name} custa ${fmt(cost)} NP.`); return; }
    setState({ ...cur, coins: cur.coins - cost, shadows: cur.shadows.map((x) => (x.uid === uid ? { ...x, level: x.level + 1 } : x)) });
    setLog(`👥 ${sh.name} evoluiu para o nível ${sh.level + 1}!`);
  }
  function joinGuild(g: Guild) {
    const cur = stateRef.current;
    if (!cur) return;
    if (cur.guildId === g.id) { setState({ ...cur, guildId: null }); setLog(`Você saiu da ${g.name}.`); return; }
    if (rankIndex(cur.hunterRank) < g.reqRankIdx && !cur.modUnlocked) {
      setLog(`[NÚCLEO] A ${g.name} só aceita caçadores Rank ${RANKS[g.reqRankIdx]?.label}+. Suba de rank no exame de reavaliação!`);
      return;
    }
    setState({ ...cur, guildId: g.id });
    setLog(`🏰 Você entrou na ${g.name}! Bônus ativo: +${g.bonus.damage} ataque, +${g.bonus.hp} vida.`);
  }
  function modAction(kind: string) {
    const cur = stateRef.current;
    if (!cur) return;
    if (kind === "unlock") { setState({ ...cur, modUnlocked: true }); setLog("👑 Painel MOD do Nayton desbloqueado. Poder total liberado."); return; }
    if (!cur.modUnlocked) { setLog("[NÚCLEO] Desbloqueie o Painel MOD primeiro."); return; }
    if (kind === "god") setState({ ...cur, godMode: !cur.godMode });
    else if (kind === "np") setState({ ...cur, coins: Math.min(15000, cur.coins + 5000) });
    else if (kind === "level") setState({ ...cur, level: Math.min(MAX_LEVEL, cur.level + 5) });
    else if (kind === "level100") setState({ ...cur, level: MAX_LEVEL });
    else if (kind === "rank") setState({ ...cur, hunterRank: "MONARCA" });
    else if (kind === "portals") setState({ ...cur, portalsCleared: PORTALS.map((p) => p.id), portalWins: Math.max(cur.portalWins, 25) });
    else if (kind === "points") setState({ ...cur, bonusStatPoints: Math.min(40, cur.bonusStatPoints + 20) });
    else if (kind === "potions") setState({ ...cur, potions: cur.potions + 20 });
    else if (kind === "shadows") {
      const have = new Set(cur.shadows.map((s) => s.uid));
      const add = MOD_SHADOWS.filter((s) => !have.has(s.uid));
      setState({ ...cur, shadows: [...cur.shadows, ...add], activeShadows: MOD_SHADOWS.slice(0, 3).map((s) => s.uid) });
      setLog("👑 Legião do Véu MOD invocado: Marechal, Comandantes e Cavaleiros!");
    } else if (kind === "heal") {
      const st = statsOf(cur);
      setState({ ...cur, hp: st.maxHp, mana: st.maxMana });
    }
  }

  function buyOrEquip(item: EquipItem) {
    const cur = stateRef.current;
    if (!cur) return;
    setPreviewEquipId(null);
    const ownedItem = item.cost === 0 || cur.owned.includes(item.id);
    if (!ownedItem) {
      const price = cur.modUnlocked ? 0 : item.cost;
      if (cur.coins < price) { setLog(`[NÚCLEO] Faltam NP: ${item.name} custa ${fmt(price)} NP. Feche portais para farmar.`); return; }
      setState({ ...cur, coins: cur.coins - price, owned: [...cur.owned, item.id], equipment: { ...cur.equipment, [item.slot]: item.id } });
      setLog(`🛡️ ${item.name} comprado e equipado — olha ele no Nero 3D! +${item.attack} ataque · +${item.hp} vida · +${item.defense} defesa.`);
      return;
    }
    setState({ ...cur, equipment: { ...cur.equipment, [item.slot]: item.id } });
    setLog(`🛡️ ${item.name} equipado — já apareceu no Nero 3D.`);
  }
  function chooseClass(cls: ClassDef) {
    const cur = stateRef.current;
    if (!cur) return;
    setState({ ...cur, titleId: cls.id });
    setLog(`${cls.icon} Classe ${cls.name} escolhida! ${cls.skill}. Arma favorita: ${WEAPONS.find((w) => w.id === cls.weaponId)?.name ?? cls.weaponId} (+18% de dano).`);
  }
  function buyOrEquipSkin(skin: SkinDef) {
    const cur = stateRef.current;
    if (!cur) return;
    const ownedSkin = skin.cost === 0 || cur.ownedSkins.includes(skin.id);
    if (!ownedSkin) {
      const price = cur.modUnlocked ? 0 : skin.cost;
      if (cur.coins < price) { setLog(`[NÚCLEO] Faltam NP: skin ${skin.name} custa ${fmt(price)} NP.`); return; }
      setState({ ...cur, coins: cur.coins - price, ownedSkins: [...cur.ownedSkins, skin.id], skinId: skin.id });
      setLog(`✨ Skin ${skin.name} desbloqueada e equipada! Olha o Nero 3D no lobby.`);
      return;
    }
    setState({ ...cur, skinId: skin.id });
    setLog(`✨ Skin ${skin.name} equipada!`);
  }
  const unlockedPortals = PORTALS.filter((x) => state.modUnlocked || state.level >= x.reqLevel);
  const recommendedPortal = [...unlockedPortals].reverse().find((x) => !state.portalsCleared.includes(x.id)) ?? unlockedPortals[unlockedPortals.length - 1] ?? PORTALS[0]!;
  const questsDoneToday = SYSTEM_QUESTS.filter((q) => state.systemQuestClaimed.includes(q.id)).length;
  const heroClass = classOf(state);
  const previewItem = equipOf(previewEquipId);
  const effectiveEquipment = previewItem ? { ...state.equipment, [previewItem.slot]: previewItem.id } : state.equipment;
  const equipWeaponVisual = equipOf(effectiveEquipment.weapon)?.weaponType ?? heroClass.weaponId;
  const equipAccent = [effectiveEquipment.weapon, effectiveEquipment.armor, effectiveEquipment.helmet, effectiveEquipment.wings, effectiveEquipment.accessory]
    .map((id) => equipOf(id)?.accent).find((a) => a !== undefined);
  const equipVisual = {
    coat: effectiveEquipment.armor === "peitoral-dragao" ? 0x2b1608 : effectiveEquipment.armor === "armadura-abismo" ? 0x14102b
      : effectiveEquipment.armor === "manto-eclipse" ? 0x1c0a12 : effectiveEquipment.armor === "couraca-gelo" ? 0x10263d
      : effectiveEquipment.armor === "tunica-arcana" ? 0x0d1b3d : effectiveEquipment.armor === "armadura-dourada" ? 0x171208 : undefined,
    accent: equipAccent,
    wings: !!effectiveEquipment.wings,
    crown: effectiveEquipment.helmet === "coroa-monarca",
    horned: effectiveEquipment.helmet === "elmo-comandante",
    shield: heroClass.id === "guardiao-veu",
    armorId: effectiveEquipment.armor,
    helmetId: effectiveEquipment.helmet,
    bootsId: effectiveEquipment.boots,
    ringId: effectiveEquipment.ring,
    wingsId: effectiveEquipment.wings,
    accessoryId: effectiveEquipment.accessory,
  };
  const equipKey = `${effectiveEquipment.weapon}|${effectiveEquipment.armor}|${effectiveEquipment.helmet}|${effectiveEquipment.boots}|${effectiveEquipment.ring}|${effectiveEquipment.wings}|${effectiveEquipment.accessory}|${heroClass.id}`;
  const hunterRows = [...HUNTERS.map((h) => ({ ...h, me: false })), { name: "Nero · Nayton (você)", rank: state.hunterRank, level: state.level, power: stats.power, guildTag: guildOf(state.guildId)?.tag ?? "—", me: true }].sort((a, b) => b.power - a.power);
  const guildRows = GUILDS.map((g) => ({ ...g, total: g.power + (state.guildId === g.id ? state.guildPoints + stats.power : 0) })).sort((a, b) => b.total - a.total);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[var(--bg)] text-white">
      {/* fundo ambiente */}
      <img src={portalRoxo} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-[#0a0424]/60 to-black/90" />

      {/* cabeçalho do caçador */}
      <header className="relative z-10 flex items-center gap-3 px-3 pb-2 pt-safe">
        <div className="portrait-frame relative ml-1 h-[68px] w-[62px] shrink-0">
          <img src={state.portraitData ?? neroRetrato} alt="Foto do Nero, caçador de óculos escuros com aura roxa" className="h-full w-full object-cover" style={{ objectPosition: "50% 18%" }} />
          <span aria-hidden className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap border bg-black/90 px-1 py-px text-[8px] font-black tracking-wider" style={{ borderColor: rank.color, color: rank.color, boxShadow: `0 0 12px ${rank.color}` }}>
            {rank.id === "MONARCA" ? "👑 SOBERANO" : `RANK ${rank.label}`}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-lg font-black leading-tight">Nero <span className="text-[var(--dim)]">· Nayton</span></p>
            <span className="rank-badge text-xs" style={{ color: rank.color }}>RANK {rank.label}</span>
            {state.godMode && <span className="rank-badge text-xs" style={{ color: "#ffc93c" }}>SOBERANO ∞</span>}
          </div>
          <p className="text-xs font-bold text-[var(--dim)]">Nível {state.level} · FC {fmt(stats.power)} · {state.wins} vitórias · {saved ? "salvo ✓" : "salvando…"}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[10px] font-black tracking-widest text-[#9fdcff]">XP</span>
            <Bar pct={xpPct} color="#38e1ff" h="h-2" />
            <span className="shrink-0 text-[10px] font-bold text-[var(--dim)]">{state.level >= MAX_LEVEL ? "MÁX" : `${fmt(xpInLevel(state))}/${fmt(xpNeed(state.level))}`}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="border border-[#ffc93c]/70 bg-black/70 px-2 py-1 text-sm font-black text-[#ffe9a8] shadow-[0_0_12px_rgba(255,201,60,0.35)]">◆ {fmt(state.coins)} NP</span>
          <button type="button" onClick={() => setModOpen(true)} aria-label="Abrir Painel MOD do Nayton" className="border border-[#ff2ea6]/80 bg-[#2a0218]/90 px-2 py-1 text-xs font-black tracking-widest text-[#ffb3dd] shadow-[0_0_12px_rgba(255,46,166,0.45)] active:scale-95">
            👑 MOD
          </button>
        </div>
      </header>

      {/* log do Núcleo */}
      <div className="relative z-10 mx-3 mb-2 border border-[#38b6ff]/40 bg-black/70 px-3 py-2 text-[13px] font-semibold leading-snug text-[#cfeeff] shadow-[0_0_16px_rgba(56,182,255,0.18)]" role="status">
        {log}
      </div>

      <main className="relative z-10 flex-1 overflow-y-auto px-3 pb-4">
        {tab === "lobby" && (
          <section aria-label="Lobby do caçador Nero" className="mx-auto max-w-2xl">
            <div className="relative overflow-hidden border border-[#a855f7]/70 shadow-[0_0_34px_rgba(168,85,247,0.5)]">
              {!run ? (
                <Arena3D mode="lobby" moveX={move.x} moveZ={move.z} skinId={state.skinId} skin={skinOf(state.skinId)} onNearPoi={setNearPoi} weaponId={equipWeaponVisual} equipKey={equipKey} equipVisual={equipVisual} className="h-[57dvh] min-h-[420px] w-full" ariaLabel="Cidade das Sombras em 3D: ande com o Nero pela avenida organizada, entre prédios, postes, árvores, ferreiro, loja, guilda e o portal gigante na praça" />
              ) : (
                <div className="h-[57dvh] min-h-[420px] w-full bg-black" />
              )}
              {/* janela do Núcleo sobre o lobby */}
              <div className="pointer-events-none absolute left-2.5 top-2.5">
                <p className="text-[10px] font-black tracking-[0.55em] text-[#d8b4fe] drop-shadow-[0_0_10px_rgba(168,85,247,0.9)]">G O D</p>
                <p className="text-[26px] font-black italic leading-none tracking-wide text-white drop-shadow-[0_0_16px_rgba(168,85,247,0.95)]">NERO</p>
                <p className="pt-0.5 text-[9px] font-black tracking-[0.5em] text-[#b3a8e0]">— LOBBY —</p>
              </div>
              <div className="sys-window pointer-events-none absolute left-2.5 top-[86px] z-20 px-2 py-1">
                <p className="text-[10px] font-black tracking-wide text-[#dbeafe]">◆ NÚCLEO · Nv {state.level} · FC {fmt(stats.power)}</p>
              </div>
              <div className="sys-window pointer-events-none absolute right-2.5 top-2.5 z-20 px-2.5 py-1.5 text-center">
                <p className="text-[9px] font-black tracking-[0.22em] text-[#9fdcff]">☠ NÍVEL DE AMEAÇA</p>
                <p className="text-base font-black leading-tight" style={{ color: recommendedPortal.color, textShadow: `0 0 16px ${recommendedPortal.color}` }}>RANK {recommendedPortal.rank}</p>
                <p className="text-[9px] font-black tracking-[0.22em] text-[#dbeafe]">ENTRADA DISPONÍVEL</p>
              </div>
              {state.pendingExtraction && (
                <button type="button" onClick={() => setTab("sombras")} className="absolute right-2.5 top-2.5 border border-[#ff2ea6] bg-[#2a0218]/90 px-2.5 py-2 text-[11px] font-black tracking-widest text-[#ffb3dd] shadow-[0_0_18px_rgba(255,46,166,0.65)] active:scale-95">
                  SOMBRAS, VENHAM!!
                </button>
              )}
              {nearPoi && (
                <button
                  type="button"
                  onClick={() => {
                    if (nearPoi === "portal") startPortal(recommendedPortal);
                    else if (nearPoi === "guilda") setTab("guildas");
                    else if (nearPoi === "legiao") setTab("sombras");
                    else setTab("equipamentos");
                    setLog(
                      nearPoi === "ferreiro" ? "⚒ Ferreiro da Cidade das Sombras: equipamentos equipáveis na aba Equipamentos."
                      : nearPoi === "loja" ? "✨ Loja da Cidade das Sombras: skins do Nero 3D na aba Equipamentos."
                      : nearPoi === "guilda" ? "🏰 Salão das guildas: entre numa guilda e suba no ranking."
                      : nearPoi === "legiao" ? "👥 Posto da Legião do Véu: invoque e evolua suas sombras."
                      : `[NÚCLEO] Portal Rank ${rankDef(recommendedPortal.rank).label} aberto. Boa caçada, Nero.`,
                    );
                  }}
                  aria-label={
                    nearPoi === "ferreiro" ? "Interagir com o ferreiro: abrir equipamentos"
                    : nearPoi === "loja" ? "Interagir com a loja: abrir skins"
                    : nearPoi === "guilda" ? "Interagir com a guilda: abrir guildas"
                    : nearPoi === "legiao" ? "Interagir com o posto da Legião: abrir sombras"
                    : `Interagir com o portal: lutar no Portal Rank ${rankDef(recommendedPortal.rank).label}`
                  }
                  className="absolute bottom-3 right-2.5 z-20 border-2 border-[#ffc93c] bg-gradient-to-b from-[#4a3205]/95 to-black/95 px-3.5 py-3 text-sm font-black uppercase tracking-wider text-[#ffe9a8] shadow-[0_0_26px_rgba(255,201,60,0.65)] active:scale-95"
                  style={{ clipPath: "polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)" }}
                >
                  {nearPoi === "ferreiro" ? "⚒ Ferreiro" : nearPoi === "loja" ? "✨ Loja · Skins" : nearPoi === "guilda" ? "🏰 Guilda" : nearPoi === "legiao" ? "👥 Legião" : "🌀 Entrar no portal"}
                  <span className="block text-[9px] font-black tracking-[0.24em] text-white/85">toque para interagir</span>
                </button>
              )}
              {/* joystick: andar com o Nero pela Cidade das Sombras */}
              <div className="absolute bottom-3 left-2 z-20 select-none opacity-90" aria-label="Controle para andar com o personagem pelo lobby">
                <div className="grid grid-cols-3 gap-1">
                  <span />
                  <button type="button" aria-label="Andar para frente" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#a855f7]/80 bg-black/65 text-lg text-[#e9d5ff] shadow-[0_0_14px_rgba(168,85,247,0.5)] backdrop-blur-sm active:bg-[#4c1d95]"
                    onPointerDown={(e) => { e.preventDefault(); setMove({ x: 0, z: -1 }); }}
                    onPointerUp={() => setMove({ x: 0, z: 0 })} onPointerLeave={() => setMove({ x: 0, z: 0 })} onPointerCancel={() => setMove({ x: 0, z: 0 })}>▲</button>
                  <span />
                  <button type="button" aria-label="Andar para a esquerda" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#a855f7]/80 bg-black/65 text-lg text-[#e9d5ff] shadow-[0_0_14px_rgba(168,85,247,0.5)] backdrop-blur-sm active:bg-[#4c1d95]"
                    onPointerDown={(e) => { e.preventDefault(); setMove({ x: -1, z: 0 }); }}
                    onPointerUp={() => setMove({ x: 0, z: 0 })} onPointerLeave={() => setMove({ x: 0, z: 0 })} onPointerCancel={() => setMove({ x: 0, z: 0 })}>◀</button>
                  <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/50 text-[9px] font-black tracking-widest text-[#c084fc]">ANDAR</span>
                  <button type="button" aria-label="Andar para a direita" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#a855f7]/80 bg-black/65 text-lg text-[#e9d5ff] shadow-[0_0_14px_rgba(168,85,247,0.5)] backdrop-blur-sm active:bg-[#4c1d95]"
                    onPointerDown={(e) => { e.preventDefault(); setMove({ x: 1, z: 0 }); }}
                    onPointerUp={() => setMove({ x: 0, z: 0 })} onPointerLeave={() => setMove({ x: 0, z: 0 })} onPointerCancel={() => setMove({ x: 0, z: 0 })}>▶</button>
                  <span />
                  <button type="button" aria-label="Andar para trás" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#a855f7]/80 bg-black/65 text-lg text-[#e9d5ff] shadow-[0_0_14px_rgba(168,85,247,0.5)] backdrop-blur-sm active:bg-[#4c1d95]"
                    onPointerDown={(e) => { e.preventDefault(); setMove({ x: 0, z: 1 }); }}
                    onPointerUp={() => setMove({ x: 0, z: 0 })} onPointerLeave={() => setMove({ x: 0, z: 0 })} onPointerCancel={() => setMove({ x: 0, z: 0 })}>▼</button>
                  <span />
                </div>
              </div>
            </div>
            {/* HUD do lobby abaixo do 3D: corpo inteiro do Nero visível */}
            <div className="border border-t-0 border-[#a855f7]/70 bg-gradient-to-b from-[#160a33] to-black px-2.5 pb-2.5 pt-2.5 shadow-[0_0_34px_rgba(168,85,247,0.35)]">
                <button
                  type="button"
                  onClick={() => startPortal(recommendedPortal)}
                  aria-label={`Lutar agora no ${recommendedPortal.name}, chefão ${recommendedPortal.bossName}`}
                  className="w-full border-2 border-[#c084fc] bg-gradient-to-b from-[#6d28d9]/95 via-[#3b1470]/95 to-black/95 py-3 text-xl font-black uppercase tracking-[0.24em] text-white shadow-[0_0_34px_rgba(168,85,247,0.9)] active:scale-[0.98]"
                  style={{ clipPath: "polygon(18px 0,calc(100% - 18px) 0,100% 50%,calc(100% - 18px) 100%,18px 100%,0 50%)" }}
                >
                  ▶ Jogar
                  <span className="block text-[10px] font-black tracking-[0.3em] text-[#e9d5ff]">Entrar no portal Rank {rankDef(recommendedPortal.rank).label} ➜</span>
                </button>
                <p className="pb-2 pt-1 text-center text-[11px] font-bold text-[#e9d5ff] drop-shadow-[0_1px_0_#000]">
                  {recommendedPortal.name} — chefão: {recommendedPortal.bossName} · combo D→SSS em 3D
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    ["portais", "🌀", "Dungeons", `${state.portalsCleared.length}/${PORTALS.length} fechados`],
                    ["sistema", "◈", "Sistema", points > 0 ? `${points} pontos!` : `Rank ${rank.label}`],
                    ["sombras", "👥", "Legião", `${state.shadows.length} na Legião`],
                    ["guildas", "🏰", "Guildas", guildOf(state.guildId)?.tag ?? "sem guilda"],
                  ] as [Tab, string, string, string][]).map(([target, icon, label, sub]) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setTab(target)}
                      aria-label={`Abrir ${label}: ${sub}`}
                      className="border border-[#38b6ff]/50 bg-[#050d24]/85 px-1 py-2 text-center shadow-[0_0_14px_rgba(56,182,255,0.25)] backdrop-blur-sm active:scale-95"
                      style={{ clipPath: "polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)" }}
                    >
                      <span aria-hidden className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#a855f7]/70 bg-black/70 text-lg leading-none shadow-[0_0_12px_rgba(168,85,247,0.45)]">{icon}</span>
                      <span className="block pt-1 text-[11px] font-black uppercase tracking-widest text-white">{label}</span>
                      <span className="block truncate text-[9px] font-bold text-[#9fdcff]">{sub}</span>
                    </button>
                  ))}
                </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setTab("sistema")} className="sys-window p-3.5 text-left active:scale-[0.98]" aria-label={`Missões diárias do Núcleo: ${questsDoneToday} de ${SYSTEM_QUESTS.length} recebidas`}>
                <p className="sys-title text-[10px] font-black text-[#9fdcff]">MISSÕES DIÁRIAS</p>
                <p className="pt-1 text-lg font-black leading-tight">{questsDoneToday}/{SYSTEM_QUESTS.length} recebidas</p>
                <p className="text-xs font-semibold text-[#dbeafe]">Treino, portal, vínculo e estilo S — pontos de atributo todo dia.</p>
              </button>
              {nextRank ? (
                <button type="button" onClick={startExam} className="sys-window p-3.5 text-left active:scale-[0.98]" aria-label={`Exame de reavaliação para Rank ${nextRank.label}`}>
                  <p className="sys-title text-[10px] font-black text-[#9fdcff]">EXAME DE RANK</p>
                  <p className="pt-1 text-lg font-black leading-tight">Virar Rank <span style={{ color: nextRank.color }}>{nextRank.label}</span></p>
                  <p className="text-xs font-semibold text-[#dbeafe]">Exige nível {nextRank.reqLevel} e {nextRank.reqWins} vitórias{examReady(state) ? " — PRONTO, caçador!" : ` · você: nível ${state.level}, ${state.wins} vitórias`}.</p>
                </button>
              ) : (
                <div className="sys-window p-3.5">
                  <p className="sys-title text-[10px] font-black text-[#9fdcff]">CLASSIFICAÇÃO</p>
                  <p className="pt-1 text-lg font-black leading-tight text-[#e9d5ff]">👑 SOBERANO</p>
                  <p className="text-xs font-semibold text-[#dbeafe]">Não existe rank acima de você. A Legião obedece.</p>
                </div>
              )}
            </div>
            <button type="button" onClick={() => setTab("equipamentos")} aria-label="Abrir equipamentos, classes e skins" className="sys-btn mt-2.5 w-full py-3 text-sm font-black uppercase tracking-widest">
              🛡️ Equipamentos · Classes · Skins
            </button>
            <p className="px-1 pt-3 text-center text-xs font-semibold text-[var(--dim)]">
              🏙️ Cidade das Sombras: segure as setas (ou WASD) e ande pela avenida com o Nero 3D — cidade limpa, sem exército poluindo (a Legião só aparece na batalha e na aba Legião). Aproxime-se do ⚒ ferreiro, da ✨ loja, da 🏰 guilda, do 👥 posto da Legião ou do 🌀 portal e toque para interagir.
            </p>
          </section>
        )}

        {tab === "sistema" && (
          <section aria-label="Sistema completo do Núcleo: status, atributos, rank e missões" className="mx-auto max-w-2xl">
            <div className="art-vignette relative overflow-hidden border border-[#a855f7]/60 shadow-[0_0_28px_rgba(168,85,247,0.4)]">
              {!run && <Arena3D mode="lobby" skinId={state.skinId} skin={skinOf(state.skinId)} weaponId={equipWeaponVisual} equipKey={equipKey} equipVisual={equipVisual} className="h-64 w-full sm:h-80" ariaLabel="Nero em 3D, Soberano do Véu, na avenida da Cidade das Sombras diante do portal" />}
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <p className="sys-title text-[11px] font-black text-[#9fdcff]">SISTEMA DO NÚCLEO · JANELA DE STATUS</p>
                <p className="text-2xl font-black drop-shadow-[0_2px_0_#000]">Caçador Nero · Rank {rank.label}</p>
                <p className="text-sm font-semibold text-[#e9d5ff]">{rank.desc}</p>
              </div>
            </div>

            <div className="sys-window mt-3 p-4">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm font-bold sm:grid-cols-4">
                <p>Nível<br /><span className="text-xl font-black text-white">{state.level}</span></p>
                <p>Ataque<br /><span className="text-xl font-black text-[#ff5d7a]">{fmt(stats.attack)}</span></p>
                <p>Vida<br /><span className="text-xl font-black text-[#4ade80]">{fmt(stats.maxHp)}</span></p>
                <p>Mana<br /><span className="text-xl font-black text-[#38b6ff]">{fmt(stats.maxMana)}</span></p>
                <p>Defesa<br /><span className="text-base font-black">{fmt(stats.defense)}</span></p>
                <p>Crítico<br /><span className="text-base font-black">{Math.round(stats.crit * 100)}%</span></p>
                <p>Esquiva<br /><span className="text-base font-black">{Math.round(stats.dodge * 100)}%</span></p>
                <p>FC<br /><span className="text-base font-black text-[#ffc93c]">{fmt(stats.power)}</span></p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-sm font-black text-[#9fdcff]">Pontos de atributo: <span className="text-lg text-white">{points}</span></p>
                <button type="button" disabled={state.coins < 80} onClick={() => { if (state.coins >= 80) { setState({ ...state, coins: state.coins - 80, potions: state.potions + 1 }); setLog("🧪 Poção comprada por 80 NP. Use na luta para recuperar 45% da vida."); } }} className="sys-btn px-3 py-2 text-xs font-black uppercase tracking-wide">
                  🧪 Poção · 80 NP (tem {state.potions})
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {ALLOC_DEFS.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 border border-white/10 bg-black/45 px-3 py-2">
                    <span className="w-12 shrink-0 text-sm font-black" style={{ color: a.color }}>{a.short}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black leading-tight">{a.name} <span className="text-[var(--dim)]">· {state.allocStats[a.id]}</span></p>
                      <p className="truncate text-xs text-[var(--dim)]">{a.desc}</p>
                    </div>
                    <button type="button" aria-label={`Tirar ponto de ${a.name}`} disabled={state.allocStats[a.id] <= 0} onClick={() => alloc(a.id, -1)} className="sys-btn h-10 w-10 shrink-0 text-lg font-black">−</button>
                    <button type="button" aria-label={`Colocar ponto em ${a.name}`} disabled={points <= 0} onClick={() => alloc(a.id, 1)} className="sys-btn h-10 w-10 shrink-0 text-lg font-black">+</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="sys-window mt-3 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">CLASSIFICAÇÃO DE CAÇADOR</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {RANKS.map((r, i) => (
                  <span key={r.id} className="flex items-center gap-1.5">
                    <span className={`rank-badge text-sm ${i === rankIndex(state.hunterRank) ? "scale-110" : i < rankIndex(state.hunterRank) ? "opacity-90" : "opacity-40"}`} style={{ color: r.color }}>{r.label}</span>
                    {i < RANKS.length - 1 && <span className="text-[var(--dim)]">→</span>}
                  </span>
                ))}
              </div>
              {nextRank ? (
                <>
                  <p className="pt-3 text-sm font-semibold text-[#dbeafe]">
                    Próximo rank: <b style={{ color: nextRank.color }}>{nextRank.label}</b> — exige nível {nextRank.reqLevel} e {nextRank.reqWins} vitórias.
                    Você: nível {state.level}, {state.wins} vitórias{state.modUnlocked ? " · MOD libera o exame" : ""}.
                  </p>
                  <button type="button" onClick={startExam} className="sys-btn mt-3 w-full py-3.5 text-sm font-black uppercase tracking-widest">
                    ⚔ Exame de reavaliação · Rank {nextRank.label}
                  </button>
                </>
              ) : (
                <p className="pt-3 text-sm font-black text-[#e9d5ff]">👑 Você é o SOBERANO DO VÉU. Não existe rank acima de você.</p>
              )}
            </div>

            <div className="sys-window mt-3 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">MISSÕES DIÁRIAS DO NÚCLEO</p>
              <div className="mt-3 space-y-2">
                {SYSTEM_QUESTS.map((q) => {
                  const progress = state.systemQuestDate === todayKey() ? (state.systemQuestProgress[q.id] ?? 0) : 0;
                  const claimed = state.systemQuestClaimed.includes(q.id);
                  const done = progress >= q.goal;
                  return (
                    <div key={q.id} className="flex items-center gap-3 border border-white/10 bg-black/45 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black leading-tight">{q.name}</p>
                        <p className="text-xs text-[var(--dim)]">{Math.min(progress, q.goal)}/{q.goal} · {q.rewardText}</p>
                        <div className="pt-1"><Bar pct={(Math.min(progress, q.goal) / q.goal) * 100} color="#38e1ff" h="h-1.5" /></div>
                      </div>
                      <button type="button" disabled={!done || claimed} onClick={() => claimQuest(q)} className="sys-btn shrink-0 px-3 py-2.5 text-xs font-black uppercase tracking-wide">
                        {claimed ? "Recebido ✓" : done ? "Receber" : "Em andamento"}
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className="pt-2 text-xs text-[var(--dim)]">As missões renovam todo dia. Penalidade por falhar: nenhuma — você é o Soberano, não o punido.</p>
            </div>
          </section>
        )}

        {tab === "equipamentos" && (
          <section aria-label="Equipamentos, classes e skins" className="mx-auto max-w-2xl">
            <div ref={equipTopRef} className="relative overflow-hidden border border-[#a855f7]/60 shadow-[0_0_28px_rgba(168,85,247,0.4)]">
              {!run && <Arena3D mode="lobby" focusHero skinId={state.skinId} skin={skinOf(state.skinId)} weaponId={equipWeaponVisual} equipKey={equipKey} equipVisual={equipVisual} className="h-72 w-full sm:h-80" ariaLabel={`Nero em 3D com a classe ${heroClass.name} e os equipamentos equipados aparecendo no corpo`} />}
              {previewItem && (
                <div className="absolute left-2 right-2 top-2 z-10 flex items-center gap-2 border border-[#38e1ff]/70 bg-black/85 p-2 shadow-[0_0_18px_rgba(56,225,255,0.5)]">
                  <span aria-hidden className="text-2xl">{previewItem.icon}</span>
                  <p className="min-w-0 flex-1 text-xs font-bold leading-tight">Pré-visualizando <b>{previewItem.name}</b> no Nero — ainda não equipado.</p>
                  <button type="button" onClick={() => buyOrEquip(previewItem)} aria-label={`Equipar ${previewItem.name} agora`} className="sys-btn shrink-0 px-3 py-2 text-[11px] font-black uppercase">Equipar</button>
                  <button type="button" onClick={() => setPreviewEquipId(null)} aria-label="Fechar pré-visualização do equipamento" className="sys-btn shrink-0 px-2.5 py-2 text-[11px] font-black">✕</button>
                </div>
              )}
              <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-10">
                <p className="sys-title text-[10px] font-black text-[#9fdcff]">EQUIPAMENTOS · CLASSES · SKINS</p>
                <p className="text-lg font-black leading-tight">{heroClass.icon} {heroClass.name} · {skinOf(state.skinId).name}</p>
                <p className="text-xs font-semibold text-[#e9d5ff]">Cada peça aparece no corpo do Nero 3D: arma na mão, armadura no peito, elmo/coroa/óculos, botas, anel brilhando, asas e amuleto. Toque em “Ver no Nero” pra pré-visualizar.</p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1" aria-label="Equipamentos equipados agora">
              {(Object.keys(SLOT_LABEL) as EquipSlot[]).map((slot) => {
                const item = equipOf(effectiveEquipment[slot]);
                return (
                  <div key={slot} className="border bg-black/60 px-1 py-1.5 text-center" style={{ borderColor: item ? RARITY_COLOR[item.rarity] : "rgba(255,255,255,0.14)" }} title={item ? item.name : `${SLOT_LABEL[slot]} vazio`}>
                    <span aria-hidden className="block text-lg leading-none">{item ? item.icon : "·"}</span>
                    <span className="mt-1 block truncate text-[8px] font-black uppercase tracking-wide text-[#dbeafe]">{SLOT_LABEL[slot]}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3">
            <div className="sys-window p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">⚔️ CLASSES DO GOD NERO</p>
              <p className="pt-1 text-xs font-semibold text-[#dbeafe]">Além do Necromante Soberano: escolha sua classe original. Bônus reais, arma favorita com +18% de dano e visual 3D próprio. Classe atual: <b style={{ color: heroClass.color }}>{heroClass.icon} {heroClass.name}</b>.</p>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {CLASSES.map((cls) => {
                  const active = heroClass.id === cls.id;
                  return (
                    <div key={cls.id} className={`border bg-black/50 p-3 ${active ? "shadow-[0_0_18px_rgba(168,85,247,0.55)]" : ""}`} style={{ borderColor: active ? cls.color : "rgba(255,255,255,0.14)" }}>
                      <p className="text-base font-black leading-tight" style={{ color: cls.color }}>{cls.icon} {cls.name}</p>
                      <p className="text-[11px] font-bold text-[#dbeafe]">+{cls.attack} ATQ · +{cls.hp} HP · +{cls.defense} DEF · +{Math.round(cls.crit * 100)}% CRIT · +{Math.round(cls.dodge * 100)}% esquiva</p>
                      <p className="pt-0.5 text-xs text-[var(--dim)]">{cls.desc}</p>
                      <p className="text-xs font-bold" style={{ color: cls.color }}>{cls.skill}</p>
                      <button type="button" disabled={active} onClick={() => chooseClass(cls)} aria-label={active ? `Classe ${cls.name} já ativa` : `Escolher classe ${cls.name}`} className="sys-btn mt-2 w-full py-2.5 text-xs font-black uppercase tracking-wide">
                        {active ? "Classe ativa ✓" : `Virar ${cls.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sys-window mt-3 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">🛡️ EQUIPAMENTOS</p>
              <p className="pt-1 text-xs font-semibold text-[#dbeafe]">São {EQUIPMENT.length} peças: cada uma muda a forma do Nero 3D (arma na mão, capa, cristais, asas, máscara…). Equipe 3 peças do mesmo conjunto para o bônus de set.{state.modUnlocked ? " MOD: tudo grátis." : ""}</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {Object.entries(SET_DEFS).map(([setId, set]) => {
                  const count = setCountOf(state, setId);
                  return (
                    <p key={setId} className={`border px-2 py-1.5 text-[11px] font-bold ${count >= 3 ? "border-[#ffc93c] bg-[#2b2006] text-[#ffe9a8] shadow-[0_0_12px_rgba(255,201,60,0.45)]" : "border-white/15 bg-black/50 text-[#dbeafe]"}`}>
                      {set.icon} {set.name} · {count}/3{count >= 3 ? ` ✓ +${set.attack} ATQ +${set.hp} HP` : ""}
                    </p>
                  );
                })}
              </div>
              <div className="mt-3 space-y-3">
                {(Object.keys(SLOT_LABEL) as EquipSlot[]).map((slot) => (
                  <div key={slot}>
                    <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#c084fc]">{SLOT_LABEL[slot]}</p>
                    <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                      {EQUIPMENT.filter((item) => item.slot === slot).map((item) => {
                        const ownedItem = item.cost === 0 || state.owned.includes(item.id);
                        const equipped = state.equipment[slot] === item.id;
                        const price = state.modUnlocked ? 0 : item.cost;
                        return (
                          <div key={item.id} className={`border bg-black/50 p-2.5 ${equipped ? "shadow-[0_0_16px_rgba(168,85,247,0.55)]" : ""}`} style={{ borderColor: equipped ? RARITY_COLOR[item.rarity] : previewEquipId === item.id ? "#38e1ff" : "rgba(255,255,255,0.14)" }}>
                            <div className="flex items-start gap-2.5">
                              <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center border-2 text-3xl" style={{ borderColor: RARITY_COLOR[item.rarity], background: `radial-gradient(circle at 35% 30%, ${RARITY_COLOR[item.rarity]}55, #000 75%)`, boxShadow: `0 0 16px ${RARITY_COLOR[item.rarity]}66` }}>{item.icon}</span>
                              <div className="min-w-0">
                                <p className="text-sm font-black leading-tight">{item.name}</p>
                                <p className="text-[11px] font-bold" style={{ color: RARITY_COLOR[item.rarity] }}>{RARITY_LABEL[item.rarity]} · +{item.attack} ATQ · +{item.hp} HP · +{item.defense} DEF{item.crit ? ` · +${Math.round(item.crit * 100)}% CRIT` : ""}{item.set && SET_DEFS[item.set] ? ` · ${SET_DEFS[item.set]!.icon} Conjunto ${SET_DEFS[item.set]!.name} (${setCountOf(state, item.set)}/3)` : ""}</p>
                                <p className="text-xs text-[var(--dim)]">{item.desc}</p>
                              </div>
                            </div>
                            <div className="mt-2 grid grid-cols-2 gap-1.5">
                              <button type="button" disabled={equipped} onClick={() => { setPreviewEquipId(item.id); equipTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }} aria-label={equipped ? `${item.name} já está no Nero` : `Ver ${item.name} no personagem Nero em 3D`} className="sys-btn py-2 text-xs font-black uppercase tracking-wide">
                                {equipped ? "No Nero ✓" : "👁 Ver no Nero"}
                              </button>
                              <button type="button" disabled={equipped} onClick={() => buyOrEquip(item)} aria-label={equipped ? `${item.name} já equipado` : ownedItem ? `Equipar ${item.name}` : `Comprar e equipar ${item.name} por ${fmt(price)} NP`} className="sys-btn py-2 text-xs font-black uppercase tracking-wide">
                                {equipped ? "Equipado ✓" : ownedItem ? "Equipar" : price === 0 ? "Pegar grátis (MOD)" : `Comprar · ${fmt(price)} NP`}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sys-window mt-3 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">✨ SKINS DO NERO 3D</p>
              <p className="pt-1 text-xs font-semibold text-[#dbeafe]">A skin muda as cores e a aura do Nero 3D no lobby e na luta — e ainda dá bônus de ataque e vida.{state.modUnlocked ? " MOD: tudo grátis." : ""}</p>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {SKINS.map((skin) => {
                  const ownedSkin = skin.cost === 0 || state.ownedSkins.includes(skin.id);
                  const equipped = state.skinId === skin.id;
                  const price = state.modUnlocked ? 0 : skin.cost;
                  return (
                    <div key={skin.id} className={`border bg-black/50 p-2.5 ${equipped ? "shadow-[0_0_16px_rgba(168,85,247,0.55)]" : ""}`} style={{ borderColor: equipped ? skin.swatch : "rgba(255,255,255,0.14)" }}>
                      <div className="flex items-center gap-2">
                        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-lg" style={{ borderColor: skin.swatch, background: `radial-gradient(circle at 35% 30%, ${skin.swatch}66, #000 72%)`, boxShadow: `0 0 14px ${skin.swatch}` }}>{skin.icon}</span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black leading-tight">{skin.name}</p>
                          <p className="text-[11px] font-bold" style={{ color: skin.swatch }}>+{skin.attack} ATQ · +{skin.hp} HP</p>
                        </div>
                      </div>
                      <p className="pt-1 text-xs text-[var(--dim)]">{skin.desc}</p>
                      <button type="button" disabled={equipped} onClick={() => buyOrEquipSkin(skin)} aria-label={equipped ? `Skin ${skin.name} já equipada` : ownedSkin ? `Equipar skin ${skin.name}` : `Comprar e equipar skin ${skin.name} por ${fmt(price)} NP`} className="sys-btn mt-2 w-full py-2 text-xs font-black uppercase tracking-wide">
                        {equipped ? "Equipada ✓" : ownedSkin ? "Equipar skin" : price === 0 ? "Pegar grátis (MOD)" : `Comprar · ${fmt(price)} NP`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            </div>
          </section>
        )}

        {tab === "portais" && (
          <section aria-label="Dungeons e portais por rank" className="mx-auto max-w-2xl">
            <div className="art-vignette relative overflow-hidden border border-[#a855f7]/60 shadow-[0_0_28px_rgba(168,85,247,0.4)]">
              <img src={portalRoxo} alt="Portal dimensional roxo gigante sobre a cidade destruída" className="art-img h-44 w-full object-cover sm:h-56" style={{ objectPosition: "50% 36%" }} />
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <p className="sys-title text-[11px] font-black text-[#9fdcff]">[NÚCLEO] DUNGEONS E PORTAIS DETECTADOS</p>
                <p className="text-xl font-black drop-shadow-[0_2px_0_#000]">{state.portalsCleared.length}/{PORTALS.length} fechados · {state.portalWins} vitórias em portais</p>
                <p className="text-[13px] font-semibold text-[#e9d5ff]">Entre, detone no combo D→SSS, troque de arma no ar e extraia a sombra do chefão.</p>
              </div>
            </div>
            <div className="sys-window mt-3 p-3">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">🎮 MODO DE BATALHA</p>
              <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="Escolher modo de batalha">
                {BATTLE_MODES.map((m) => (
                  <button key={m.id} type="button" aria-pressed={battleMode === m.id} onClick={() => setBattleMode(m.id)}
                    className={`border px-1 py-2 text-center active:scale-95 ${battleMode === m.id ? "border-[#ff2ea6] bg-[#2a0218] shadow-[0_0_14px_rgba(255,46,166,0.55)]" : "border-white/15 bg-black/60"}`}>
                    <span className="block text-lg leading-none" aria-hidden>{m.icon}</span>
                    <span className="block pt-1 text-[10px] font-black uppercase tracking-wide">{m.name}</span>
                  </button>
                ))}
              </div>
              <p className="pt-1.5 text-xs font-semibold text-[#dbeafe]">{modeOf(battleMode).desc}</p>
              <p className="sys-title pt-3 text-[11px] font-black text-[#9fdcff]">🏟️ ARENA</p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Escolher arena de batalha">
                <button type="button" aria-pressed={arenaChoice === "auto"} onClick={() => setArenaChoice("auto")}
                  className={`border px-2.5 py-2 text-xs font-black active:scale-95 ${arenaChoice === "auto" ? "border-[#38e1ff] bg-[#04222e] shadow-[0_0_12px_rgba(56,225,255,0.5)]" : "border-white/15 bg-black/60"}`}>
                  🎲 Do portal
                </button>
                {ARENAS.map((a) => (
                  <button key={a.id} type="button" aria-pressed={arenaChoice === a.id} onClick={() => setArenaChoice(a.id)}
                    className={`border px-2.5 py-2 text-xs font-black active:scale-95 ${arenaChoice === a.id ? "bg-black shadow-[0_0_12px_currentColor]" : "border-white/15 bg-black/60"}`}
                    style={{ color: a.css, borderColor: arenaChoice === a.id ? a.css : undefined }}>
                    {a.icon} {a.name.replace("Arena ", "")}
                  </button>
                ))}
              </div>
              <p className="pt-1.5 text-xs font-semibold text-[#dbeafe]">{arenaChoice === "auto" ? "Cada portal tem sua arena própria, com cenário e bônus únicos." : arenaOf(arenaChoice).desc}</p>
            </div>
            <div className="mt-3 space-y-3">
              {PORTALS.map((p) => {
                const cleared = state.portalsCleared.includes(p.id);
                const locked = !state.modUnlocked && state.level < p.reqLevel;
                return (
                  <article key={p.id} className="relative overflow-hidden border bg-black/70" style={{ borderColor: `${p.color}88`, boxShadow: `0 0 18px ${p.color}33` }}>
                    <div className="art-vignette relative">
                      <img src={p.art} alt={`${p.bossName}, chefão do ${p.name}`} loading="lazy" className="art-img h-40 w-full object-cover sm:h-48" style={{ objectPosition: p.artPos }} />
                      <span className="rank-badge absolute left-2 top-2 text-sm" style={{ color: p.color }}>RANK {rankDef(p.rank).label}</span>
                      {cleared && <span className="rank-badge absolute right-2 top-2 text-xs" style={{ color: "#4ade80" }}>FECHADO ✓</span>}
                      <div className="absolute bottom-0 left-0 right-0 p-3">
                        <h2 className="text-lg font-black leading-tight drop-shadow-[0_2px_0_#000]">{p.name}</h2>
                        <p className="text-sm font-bold" style={{ color: p.color }}>Chefão: {p.bossName}</p>
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-[#e6e0ff]">{p.desc}</p>
                      <p className="pt-1.5 text-xs font-bold text-[var(--dim)]">
                        Nível {p.reqLevel}+ · Vida do chefão {fmt(scaledBossHp(state.level, p))} · Recompensa {fmt(p.xp)} XP + {fmt(p.coins)} NP · Drop 100%: <span style={{ color: RARITY_COLOR[p.dropRarity] }}>{p.dropName}</span> · Sombra {p.shadowGrade}
                        <span className="block pt-0.5" style={{ color: arenaOf(p.arenaId).css }}>{arenaOf(p.arenaId).icon} {arenaOf(p.arenaId).name} — {arenaOf(p.arenaId).desc}</span>
                        <span className="block text-[#ffb3dd]">⚔ Padrão do chefão: {BOSS_PATTERNS[p.bossKind].label}</span>
                      </p>
                      <button type="button" disabled={locked} onClick={() => startPortal(p)} aria-label={locked ? `${p.name} exige nível ${p.reqLevel}` : `Entrar no ${p.name}`} className="sys-btn mt-2.5 w-full py-3.5 text-sm font-black uppercase tracking-widest">
                        {locked ? `🔒 Exige nível ${p.reqLevel}` : `${modeOf(battleMode).icon} Entrar · ${modeOf(battleMode).name}${cleared ? " (de novo)" : ""}`}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {tab === "sombras" && (
          <section aria-label="Legião do Véu" className="mx-auto max-w-2xl">
            <div className="art-vignette relative overflow-hidden border border-[#a855f7]/60 shadow-[0_0_28px_rgba(168,85,247,0.4)]">
              {!run && <Arena3D mode="lobby" showShadows shadowCount={3} skinId={state.skinId} skin={skinOf(state.skinId)} weaponId={equipWeaponVisual} equipKey={equipKey} equipVisual={equipVisual} className="h-52 w-full sm:h-64" ariaLabel="Legião do Véu em 3D diante do portal roxo" />}
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <p className="sys-title text-[11px] font-black text-[#9fdcff]">LEGIÃO DO VÉU</p>
                <p className="text-xl font-black drop-shadow-[0_2px_0_#000]">{state.shadows.length} sombras · {activeShadowsOf(state).length}/3 ativas</p>
                <p className="text-[13px] font-semibold text-[#e9d5ff]">Poder das sombras ativas: {fmt(activeShadowPower(state))} — soma no seu ataque e elas golpeiam no Comando do Soberano.</p>
              </div>
            </div>

            {state.pendingExtraction && (
              <div className="sys-window mt-3 p-4 text-center">
                <p className="sys-title text-[11px] font-black text-[#9fdcff]">VÍNCULO SOMBRIO DISPONÍVEL</p>
                <p className="pt-2 text-base font-black">{state.pendingExtraction.name} · {state.pendingExtraction.grade} · poder {fmt(state.pendingExtraction.power)}</p>
                <p className="text-sm text-[#dbeafe]">Chance: {extractionChance(state, state.pendingExtraction.grade)}% · tentativa {state.pendingExtraction.attempts + 1} de 3</p>
                <button type="button" onClick={extractShadow} className="mt-3 w-full border border-[#a855f7] bg-gradient-to-b from-[#3b1470] to-black py-4 text-lg font-black tracking-[0.3em] text-[#e9d5ff] shadow-[0_0_26px_rgba(168,85,247,0.65)] active:scale-95">
                  SOMBRAS, VENHAM!
                </button>
              </div>
            )}

            {state.shadows.length === 0 ? (
              <div className="sys-window mt-3 p-5 text-center">
                <p className="text-base font-black">Nenhuma sombra ainda, Soberano.</p>
                <p className="pt-1 text-sm text-[#dbeafe]">Derrote o chefão de um portal e grite <b>SOMBRAS, VENHAM!</b> para vincular a sombra dele para o sua Legião.</p>
                <button type="button" onClick={() => setTab("portais")} className="sys-btn mt-3 px-5 py-3 text-sm font-black uppercase tracking-widest">🌀 Ir para os portais</button>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {[...state.shadows].sort((a, b) => shadowPowerOf(b) - shadowPowerOf(a)).map((sh) => {
                  const active = state.activeShadows.includes(sh.uid);
                  const cost = 40 * sh.level;
                  return (
                    <article key={sh.uid} className={`flex items-center gap-3 border bg-black/70 p-3 ${active ? "border-[#a855f7] shadow-[0_0_18px_rgba(168,85,247,0.45)]" : "border-white/15"}`}>
                      <div aria-hidden className={`flex h-16 w-14 shrink-0 items-center justify-center border text-3xl ${active ? "border-[#a855f7] bg-[#2a1656] shadow-[0_0_16px_rgba(168,85,247,0.6)]" : "border-white/15 bg-black/60 opacity-60"}`}>👥</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-black leading-tight">{sh.name}</p>
                        <p className="text-xs font-bold text-[var(--dim)]">{sh.grade} · Nível {sh.level} · Poder {fmt(shadowPowerOf(sh))}{active ? " · ATIVA 👥" : ""}</p>
                        <div className="flex gap-2 pt-2">
                          <button type="button" onClick={() => toggleShadow(sh.uid)} aria-pressed={active} className="sys-btn px-3 py-2 text-xs font-black uppercase tracking-wide">
                            {active ? "Recolher" : "Invocar"}
                          </button>
                          <button type="button" disabled={state.coins < cost} onClick={() => levelShadow(sh.uid)} className="sys-btn px-3 py-2 text-xs font-black uppercase tracking-wide">
                            Evoluir · {fmt(cost)} NP
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === "guildas" && (
          <section aria-label="Guildas e ranking de caçadores" className="mx-auto max-w-2xl">
            <div className="art-vignette relative overflow-hidden border border-[#a855f7]/60 shadow-[0_0_28px_rgba(168,85,247,0.4)]">
              <img src={capitalSombria} alt="Capital sombria sob a lua, sede das guildas de caçadores" className="art-img h-44 w-full object-cover sm:h-56" style={{ objectPosition: "50% 42%" }} />
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <p className="sys-title text-[11px] font-black text-[#9fdcff]">ASSOCIAÇÃO DE CAÇADORES</p>
                <p className="text-xl font-black drop-shadow-[0_2px_0_#000]">Guildas e ranking nacional</p>
                <p className="text-[13px] font-semibold text-[#e9d5ff]">Seus pontos de guilda: {fmt(state.guildPoints)} · feche portais para subir sua guilda.</p>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              {GUILDS.map((g) => {
                const mine = state.guildId === g.id;
                const locked = rankIndex(state.hunterRank) < g.reqRankIdx && !state.modUnlocked;
                return (
                  <article key={g.id} className={`border bg-black/70 p-3 ${mine ? "shadow-[0_0_20px_rgba(168,85,247,0.5)]" : ""}`} style={{ borderColor: mine ? g.color : "rgba(255,255,255,0.15)" }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-black" style={{ color: g.color }}>{g.name} <span className="text-xs text-[var(--dim)]">[{g.tag}]</span></h2>
                        <p className="text-xs font-bold text-[var(--dim)]">Líder: {g.leader} · Rank {g.leaderRank} · {g.members} membros</p>
                      </div>
                      <span className="rank-badge shrink-0 text-xs" style={{ color: g.color }}>{RANKS[g.reqRankIdx]?.label}+</span>
                    </div>
                    <p className="pt-1.5 text-sm font-medium text-[#e6e0ff]">{g.desc}</p>
                    <p className="pt-1 text-xs font-bold text-[var(--dim)]">Bônus: +{g.bonus.damage} ataque · +{g.bonus.hp} vida · +{g.bonus.defense} defesa · +{Math.round(g.bonus.crit * 100)}% crítico</p>
                    <button type="button" disabled={locked && !mine} onClick={() => joinGuild(g)} aria-label={mine ? `Sair da ${g.name}` : locked ? `${g.name} exige Rank ${RANKS[g.reqRankIdx]?.label}` : `Entrar na ${g.name}`} className="sys-btn mt-2.5 w-full py-3 text-sm font-black uppercase tracking-widest">
                      {mine ? "Sair da guilda" : locked ? `🔒 Exige Rank ${RANKS[g.reqRankIdx]?.label}` : `Entrar na ${g.name}`}
                    </button>
                  </article>
                );
              })}
            </div>

            <div className="sys-window mt-4 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">RANKING NACIONAL DE CAÇADORES</p>
              <ol className="mt-3 space-y-1.5">
                {hunterRows.map((h, i) => (
                  <li key={h.name} className={`flex items-center gap-2.5 border px-3 py-2 ${h.me ? "border-[#a855f7] bg-[#2a1656]/80 shadow-[0_0_16px_rgba(168,85,247,0.5)]" : "border-white/10 bg-black/45"}`}>
                    <span className="w-7 shrink-0 text-center text-base font-black" style={{ color: i === 0 ? "#ffc93c" : "#b3a8e0" }}>{i + 1}º</span>
                    <span className="rank-badge shrink-0 text-xs" style={{ color: rankDef(h.rank).color }}>{h.rank}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-black">{h.name}</span>
                    <span className="shrink-0 text-xs font-bold text-[var(--dim)]">Nv {h.level} · [{h.guildTag}]</span>
                    <span className="shrink-0 text-sm font-black text-[#ffc93c]">{fmt(h.power)}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="sys-window mt-3 p-4">
              <p className="sys-title text-[11px] font-black text-[#9fdcff]">RANKING DE GUILDAS</p>
              <ol className="mt-3 space-y-1.5">
                {guildRows.map((g, i) => (
                  <li key={g.id} className={`flex items-center gap-2.5 border px-3 py-2 ${state.guildId === g.id ? "border-[#a855f7] bg-[#2a1656]/80" : "border-white/10 bg-black/45"}`}>
                    <span className="w-7 shrink-0 text-center text-base font-black" style={{ color: i === 0 ? "#ffc93c" : "#b3a8e0" }}>{i + 1}º</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-black" style={{ color: g.color }}>{g.name}</span>
                    <span className="shrink-0 text-sm font-black text-[#ffc93c]">{fmt(g.total)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </main>

      {/* navegação enxuta: só universo próprio de caçadores */}
      <nav aria-label="Menu do God Nero" className="relative z-10 grid grid-cols-6 gap-1 border-t border-[#a855f7]/40 bg-black/85 px-2 pb-safe pt-2 backdrop-blur">
        {([
          ["lobby", "👑", "Lobby"],
          ["portais", "🌀", "Dungeons"],
          ["equipamentos", "🛡️", "Equip."],
          ["sistema", "◈", "Sistema"],
          ["sombras", "👥", "Legião"],
          ["guildas", "🏰", "Guildas"],
        ] as [Tab, string, string][]).map(([target, icon, label]) => (
          <button
            key={target}
            type="button"
            aria-current={tab === target ? "page" : undefined}
            onClick={() => setTab(target)}
            className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 border px-1 py-1.5 text-center transition active:scale-95 ${tab === target ? "border-[#a855f7] bg-gradient-to-b from-[#3b1470] to-black text-white shadow-[0_0_18px_rgba(168,85,247,0.65)]" : "border-white/15 bg-black/60 text-[#cfc4ff]"}`}
          >
            <span className="text-xl leading-none" aria-hidden>{icon}</span>
            <span className="text-[10px] font-black uppercase tracking-wider">{label}</span>
            {target === "sombras" && state.pendingExtraction && <span className="text-[9px] font-black text-[#ff2ea6]">SOMBRAS, VENHAM!!</span>}
            {target === "sistema" && points > 0 && <span className="text-[9px] font-black text-[#38e1ff]">{points} pontos</span>}
          </button>
        ))}
      </nav>

      {/* ================= COMBATE HACK AND SLASH ================= */}
      {run && (() => {
        const weapon = WEAPONS[run.weaponIdx] ?? WEAPONS[0]!;
        const airborne = run.phase === "fight" && Date.now() < run.airborneUntil;
        const styleRank = styleRankOf(run.style);
        const enemyPct = (run.enemyHp / run.enemyMaxHp) * 100;
        const heroPct = (run.heroHp / run.heroMaxHp) * 100;
        const manaPct = (run.mana / run.maxMana) * 100;
        return (
          <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-black text-white" role="dialog" aria-label={`Luta contra ${run.bossName}`}>
            <div className="pointer-events-none absolute inset-0 bg-[#07030f]" />
            {run.slowmoKey > 0 && <div key={run.slowmoKey} className="slowmo pointer-events-none absolute inset-0 z-30 bg-[radial-gradient(circle,transparent_30%,rgba(56,225,255,0.55)_100%)]" />}

            {/* barra do chefão */}
            <div className="relative z-10 px-3 pt-safe">
              <div className="flex items-end justify-between gap-2 pb-1">
                <p className="min-w-0 truncate text-base font-black drop-shadow-[0_2px_0_#000]" style={{ color: run.bossColor }}>{run.bossName}</p>
                <p className="shrink-0 text-xs font-black text-white/90">
                  {run.waveTotal > 1 ? `🌊 Onda ${run.wave}/${run.waveTotal} · ` : ""}{run.bossPhase === 3 ? "🔥 FÚRIA" : run.bossPhase === 2 ? "⚠ Enfurecido" : ""} {fmt(run.enemyHp)}/{fmt(run.enemyMaxHp)}
                </p>
              </div>
              <div className="bar-shell h-4 w-full" style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                <div className="bar-fill h-full" style={{ width: `${clamp(enemyPct, 0, 100)}%`, background: "linear-gradient(90deg,#7f1d3a,#ff2e4d,#ff8a3c)", boxShadow: "0 0 16px rgba(255,46,77,0.8)" }} />
              </div>
              <p className="pt-1 text-center text-[11px] font-black tracking-widest" style={{ color: arenaOf(run.arenaId).css }}>
                {modeOf(run.modeId).icon} {modeOf(run.modeId).name} · {arenaOf(run.arenaId).icon} {arenaOf(run.arenaId).name}
                {run.phase === "fight" && guardingNow(run.bossKind, run.bossPhase, Date.now()) ? " · 🛡️ GUARDA ATIVA — launcher!" : ""}
              </p>
              {run.telegraphAt && run.phase === "fight" && (
                <p className="pt-1 text-center text-sm font-black tracking-widest text-[#ff5d7a] drop-shadow-[0_0_12px_rgba(255,46,77,0.9)]">⚠ GOLPE PESADO VINDO — DASH! ⚠</p>
              )}
              {airborne && (
                <p className="pt-1 text-center text-sm font-black tracking-widest text-[#38e1ff] drop-shadow-[0_0_12px_rgba(56,225,255,0.9)]">🚀 NO AR! JUGGLE ×{run.airHits} — não deixa cair! Launcher de novo = SLAM 💥</p>
              )}
            </div>

            {/* arena 3D: Nero, sombras e chefão em three.js */}
            <div className="relative z-10 min-h-0 flex-1">
              <Arena3D
                mode="battle"
                bossKind={run.bossKind}
                bossColor={run.bossColor}
                weaponId={weapon.id}
                heroAnim={run.heroAnim}
                heroAnimKey={run.heroAnimKey}
                enemyAnim={run.enemyAnim}
                enemyAnimKey={run.enemyAnimKey}
                shadowAnimKey={run.shadowAnimKey}
                shadowCount={activeShadowsOf(state).length}
                airborne={airborne}
                telegraph={!!run.telegraphAt && run.phase === "fight"}
                cinematic={run.cinematic}
                phase={run.phase}
                combo={run.combo}
                arenaId={run.arenaId}
                arena={arenaOf(run.arenaId)}
                skinId={state.skinId}
                skin={skinOf(state.skinId)}
                equipKey={equipKey}
                equipVisual={equipVisual}
                className="absolute inset-0 h-full w-full"
                ariaLabel={`Arena 3D: Nero com ${weapon.name} e ${activeShadowsOf(state).length} sombras lutando contra ${run.bossName}`}
              />
              {/* plaquinhas dos personagens */}
              <p className="pointer-events-none absolute left-3 top-2 z-20 border border-[#a855f7]/80 bg-black/70 px-2 py-1 text-[11px] font-black tracking-widest text-[#e9d5ff] shadow-[0_0_14px_rgba(168,85,247,0.55)]">
                ⚔ NERO · {weapon.icon} {weapon.name}
              </p>
              {activeShadowsOf(state).length > 0 && (
                <p className="pointer-events-none absolute bottom-2 left-3 z-20 border border-[#a855f7]/50 bg-black/65 px-2 py-0.5 text-[10px] font-black tracking-widest text-[#c084fc]">
                  👥 {activeShadowsOf(state).length} SOMBRAS COM VOCÊ
                </p>
              )}

              {/* números flutuantes */}
              {run.floats.map((f) => (
                <span
                  key={f.id}
                  aria-hidden
                  className={`float-num pointer-events-none absolute z-20 font-black ${f.kind === "crit" ? "text-3xl text-[#ffc93c]" : f.kind === "heal" ? "text-2xl text-[#4ade80]" : f.kind === "info" ? "text-lg text-[#38e1ff]" : f.side === "hero" ? "text-2xl text-[#ff5d7a]" : "text-2xl text-white"}`}
                  style={{ left: f.side === "enemy" ? `calc(66% + ${f.x}px)` : `calc(20% + ${f.x}px)`, top: f.side === "enemy" ? "30%" : "42%" }}
                >
                  {f.text}
                </span>
              ))}

              {/* combo */}
              {run.combo >= 2 && run.phase === "fight" && (
                <div className="pointer-events-none absolute left-3 top-12 z-20 text-left">
                  <p key={run.combo} className="combo-num text-4xl font-black leading-none text-white">{run.combo}</p>
                  <p className="text-[11px] font-black tracking-[0.3em] text-[#c084fc]">HITS</p>
                </div>
              )}

              {/* ranking de estilo D→SSS */}
              {styleRank && run.phase === "fight" && (
                <div className="pointer-events-none absolute right-3 top-1 z-20 text-right">
                  <p key={styleRank.letter} className="style-letter text-6xl font-black italic leading-none" style={{ color: styleRank.color }}>{styleRank.letter}</p>
                  <p className="pr-1 text-[11px] font-black uppercase tracking-[0.24em]" style={{ color: styleRank.color }}>{styleRank.name}</p>
                  <div className="bar-shell ml-auto mt-1 h-2 w-28">
                    <div className="bar-fill h-full" style={{ width: `${run.style / 10}%`, background: styleRank.color, boxShadow: `0 0 12px ${styleRank.color}` }} />
                  </div>
                </div>
              )}

              {/* ultimate cinematográfico: câmera 3D fecha no Nero, sombras erguem */}
              {run.cinematic && (
                <div className="pointer-events-none absolute inset-0 z-30">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/50" />
                  <p className="sombras-venham absolute inset-x-0 top-[14%] text-center text-5xl font-black text-white">SOMBRAS, VENHAM!</p>
                </div>
              )}

              {/* vitória / derrota */}
              {run.phase !== "fight" && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
                  <div className="sys-window notice-in max-h-full w-full max-w-md overflow-y-auto p-5 text-center">
                    <p className="sys-title text-[11px] font-black text-[#9fdcff]">{run.phase === "victory" ? "PORTAL FECHADO" : "SISTEMA"}</p>
                    <p className="pt-1 text-3xl font-black">{run.phase === "victory" ? "🏆 VITÓRIA!" : "💀 Você caiu…"}</p>
                    <div className="space-y-1.5 pt-3 text-left text-sm font-semibold text-[#e6f4ff]">
                      {(run.phase === "victory" ? run.rewardLines : [run.log]).map((line) => <p key={line}>{line}</p>)}
                    </div>
                    {run.phase === "victory" && state.pendingExtraction && (
                      <button type="button" onClick={extractShadow} className="mt-4 w-full border border-[#a855f7] bg-gradient-to-b from-[#3b1470] to-black py-4 text-lg font-black tracking-[0.3em] text-[#e9d5ff] shadow-[0_0_26px_rgba(168,85,247,0.65)] active:scale-95">
                        SOMBRAS, VENHAM! · {extractionChance(state, state.pendingExtraction.grade)}%
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          const p = portalOf(run.portalId);
                          if (run.kind === "exam") startExam();
                          else if (p) startPortal(p);
                        }}
                        className="sys-btn py-3.5 text-sm font-black uppercase tracking-wide"
                      >
                        {run.phase === "victory" ? "Lutar de novo" : "Tentar de novo"}
                      </button>
                      <button
                        type="button"
                        onClick={() => { updateRun(null); setTab("lobby"); setLog(run.phase === "victory" ? "[NÚCLEO] Portal fechado. O próximo já está se abrindo…" : "[NÚCLEO] Recuar também é estratégia. Fortaleça-se e volte."); }}
                        className="sys-btn py-3.5 text-sm font-black uppercase tracking-wide"
                      >
                        👑 Lobby
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* status + controles */}
            <div className="relative z-10 px-3 pb-safe">
              <p className="pb-1.5 text-center text-[13px] font-bold leading-snug text-[#e6f4ff] drop-shadow-[0_1px_0_#000]" role="status">{run.log}</p>
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-[10px] font-black tracking-widest text-[#4ade80]">VIDA</span>
                <Bar pct={heroPct} color="#4ade80" />
                <span className="shrink-0 text-xs font-black">{fmt(run.heroHp)}/{fmt(run.heroMaxHp)}</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="w-10 shrink-0 text-[10px] font-black tracking-widest text-[#38b6ff]">MANA</span>
                <Bar pct={manaPct} color="#38b6ff" h="h-2" />
                <span className="shrink-0 text-xs font-black">{fmt(run.mana)}/{fmt(run.maxMana)}</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="w-10 shrink-0 text-[10px] font-black tracking-widest text-[#c084fc]">ULT</span>
                <Bar pct={run.charge} color={run.charge >= 100 ? "#ff2ea6" : "#a855f7"} h="h-2" />
                <span className="shrink-0 text-xs font-black">{Math.floor(run.charge)}%</span>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2.5">
                <button type="button" {...press("swap", swapWeapon)} aria-label={`Trocar de arma. Atual: ${weapon.name}`} className="border bg-black/75 px-1 py-2.5 text-center active:scale-95" style={{ borderColor: weapon.color, boxShadow: `0 0 14px ${weapon.color}55` }}>
                  <span className="block text-xl leading-none" aria-hidden>🔁</span>
                  <span className="block truncate pt-1 text-[10px] font-black uppercase tracking-wide" style={{ color: weapon.color }}>{weapon.name.split(" ")[0]}</span>
                  <span className="block text-[9px] font-bold text-white/70">trocar arma</span>
                </button>
                <button type="button" {...press("launcher", launcher)} aria-label={airborne ? "Slam: esmagar o chefão no chão" : "Launcher: jogar o chefão pro ar"} className="border border-[#38e1ff]/80 bg-black/75 px-1 py-2.5 text-center shadow-[0_0_14px_rgba(56,225,255,0.4)] active:scale-95">
                  <span className="block text-xl leading-none" aria-hidden>{airborne ? "💥" : "🚀"}</span>
                  <span className="block pt-1 text-[10px] font-black uppercase tracking-wide text-[#9fdcff]">{airborne ? "Slam!" : "Launcher"}</span>
                  <span className="block text-[9px] font-bold text-white/70">{airborne ? "esmagar" : "jogar pro ar"}</span>
                </button>
                <button type="button" {...press("dash", dash)} aria-label="Dash: Passo Sombrio para esquivar" className="border border-[#4ade80]/80 bg-black/75 px-1 py-2.5 text-center shadow-[0_0_14px_rgba(74,222,128,0.4)] active:scale-95">
                  <span className="block text-xl leading-none" aria-hidden>💨</span>
                  <span className="block pt-1 text-[10px] font-black uppercase tracking-wide text-[#b7f7cd]">Dash</span>
                  <span className="block text-[9px] font-bold text-white/70">esquiva</span>
                </button>
                <button type="button" {...press("potion", usePotion)} aria-label={`Usar poção. Você tem ${state.potions}`} className="border border-white/30 bg-black/75 px-1 py-2.5 text-center active:scale-95">
                  <span className="block text-xl leading-none" aria-hidden>🧪</span>
                  <span className="block pt-1 text-[10px] font-black uppercase tracking-wide">Poção ×{state.potions}</span>
                  <span className="block text-[9px] font-bold text-white/70">+45% vida</span>
                </button>
              </div>
              <div className="grid grid-cols-[1fr_1.5fr_1fr] gap-2 pb-2 pt-2">
                <button type="button" {...press("shadow", shadowStrike)} aria-label="Comando do Soberano: suas sombras atacam" className="border border-[#a855f7] bg-gradient-to-b from-[#2a1656] to-black px-1 py-3 text-center shadow-[0_0_18px_rgba(168,85,247,0.55)] active:scale-95">
                  <span className="block text-2xl leading-none" aria-hidden>👥</span>
                  <span className="block pt-1 text-[10px] font-black uppercase tracking-wide text-[#e9d5ff]">Sombras</span>
                  <span className="block text-[9px] font-bold text-white/70">30 mana</span>
                </button>
                <button type="button" {...press("attack", attack)} aria-label={`Atacar com ${weapon.name}`} className="border-2 px-1 py-3 text-center active:scale-95" style={{ borderColor: weapon.color, background: `linear-gradient(180deg, ${weapon.color}55, rgba(0,0,0,0.9))`, boxShadow: `0 0 26px ${weapon.color}88` }}>
                  <span className="block text-3xl leading-none" aria-hidden>{weapon.icon}</span>
                  <span className="block pt-1 text-sm font-black uppercase tracking-[0.2em]">Atacar</span>
                  <span className="block text-[9px] font-bold text-white/80">{airborne ? "juggle aéreo!" : run.empowered ? "golpe +60%!" : "combo D→SSS"}</span>
                </button>
                <button type="button" {...press("ult", ultimate)} aria-label={run.charge >= 100 ? "Ultimate Sombras, venham! pronto" : `Ultimate carregando, ${Math.floor(run.charge)} por cento`} className={`border px-1 py-3 text-center active:scale-95 ${run.charge >= 100 ? "border-[#ff2ea6] bg-gradient-to-b from-[#4a0230] to-black shadow-[0_0_28px_rgba(255,46,166,0.8)]" : "border-white/25 bg-black/75"}`}>
                  <span className="block text-2xl leading-none" aria-hidden>👑</span>
                  <span className={`block pt-1 text-[10px] font-black uppercase tracking-wide ${run.charge >= 100 ? "text-[#ffb3dd]" : ""}`}>Sombras, venham!</span>
                  <span className="block text-[9px] font-bold text-white/70">{run.charge >= 100 ? "ULTIMATE PRONTO!" : `${Math.floor(run.charge)}%`}</span>
                </button>
              </div>
              <button type="button" onClick={() => { updateRun(null); setLog("[NÚCLEO] Você saiu do portal. Ele continua aberto te esperando."); }} className="mb-1 w-full py-1.5 text-center text-xs font-black uppercase tracking-widest text-white/60 active:scale-95">
                Fugir do portal
              </button>
            </div>
          </div>
        );
      })()}

      {/* aviso do Núcleo */}
      {notice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="alertdialog" aria-label={notice.title}>
          <div className="sys-window notice-in w-full max-w-sm p-5 text-center">
            <p className="sys-title text-[11px] font-black text-[#9fdcff]">[NÚCLEO]</p>
            <p className="pt-1 text-xl font-black">{notice.title}</p>
            <div className="space-y-1 pt-2 text-sm font-semibold text-[#e6f4ff]">
              {notice.lines.map((line) => <p key={line}>{line}</p>)}
            </div>
            <button type="button" onClick={() => setNotice(null)} className="sys-btn mt-4 w-full py-3 text-sm font-black uppercase tracking-widest">Confirmar</button>
          </div>
        </div>
      )}

      {/* Painel MOD do Nayton */}
      {modOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center" role="dialog" aria-label="Painel MOD do Nayton">
          <div className="notice-in max-h-[92dvh] w-full max-w-md overflow-y-auto border border-[#ff2ea6]/80 bg-[#12031f] p-4 shadow-[0_0_34px_rgba(255,46,166,0.5)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-black text-[#ffb3dd]">👑 Painel MOD do Nayton</p>
                <p className="text-xs font-bold text-[var(--dim)]">{state.modUnlocked ? "Poder total liberado, Soberano." : "Desbloqueie para liberar tudo."}</p>
              </div>
              <button type="button" onClick={() => setModOpen(false)} aria-label="Fechar Painel MOD" className="border border-white/30 bg-black/60 px-3 py-2 font-black active:scale-95">✕</button>
            </div>
            {!state.modUnlocked ? (
              <button type="button" onClick={() => modAction("unlock")} className="mt-4 w-full border border-[#ff2ea6] bg-gradient-to-b from-[#4a0230] to-black py-4 text-base font-black uppercase tracking-widest text-[#ffb3dd] shadow-[0_0_24px_rgba(255,46,166,0.6)] active:scale-95">
                Desbloquear poder total
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-4">
                {([
                  ["god", state.godMode ? "∞ Modo Soberano: ON" : "∞ Modo Soberano: OFF"],
                  ["np", "◆ +100.000 NP"],
                  ["level", "⬆ +5 níveis"],
                  ["level100", "⬆ Nível 60 (máx)"],
                  ["rank", "👑 Rank SOBERANO"],
                  ["portals", "🌀 Fechar todos os portais"],
                  ["shadows", "👥 Legião do Véu SSSS"],
                  ["points", "◈ +100 pontos de atributo"],
                  ["potions", "🧪 +20 poções"],
                  ["heal", "💚 Vida e mana cheias"],
                ] as [string, string][]).map(([kind, label]) => (
                  <button key={kind} type="button" onClick={() => modAction(kind)} className="border border-[#a855f7]/70 bg-black/70 px-2 py-3 text-[13px] font-black active:scale-95">
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="pt-4">
              {!confirmReset ? (
                <button type="button" onClick={() => setConfirmReset(true)} className="w-full border border-red-500/60 bg-black/60 py-3 text-sm font-black uppercase tracking-widest text-red-300 active:scale-95">
                  Apagar progresso e recomeçar
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setConfirmReset(false); setModOpen(false); updateRun(null); reset.mutate(); }} className="border border-red-500 bg-red-950 py-3 text-sm font-black uppercase tracking-wide text-red-200 active:scale-95">
                    Sim, apagar tudo
                  </button>
                  <button type="button" onClick={() => setConfirmReset(false)} className="sys-btn py-3 text-sm font-black uppercase tracking-wide">Cancelar</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
