import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import capitalSombria from "./assets/capital-sombria.webp";
import neroDragao from "./assets/nero-dragao.webp";
import sylphPrateada from "./assets/sylph-prateada.webp";
import reiDemonio from "./assets/rei-demonio.webp";
import { FigureCanvas, type GearVisual, type Palette, type Pose } from "./anim";
import { CityMap } from "./city";
import { Tabuleiro } from "./tabuleiro";
import { Castelo, SPELLS, houseOf, type CastleAward } from "./castelo";
import { REGIONS, RegionMap, regionOf } from "./mundo";

type GameState = NonNullable<ApiResponse<typeof api, "getGame">["state"]>;
type ClassId = NonNullable<GameState["classId"]>;
type Rarity = "comum" | "raro" | "epico" | "lendario" | "supremo";
type Slot = "weapon" | "armor" | "accessory" | "helmet" | "boots" | "ring" | "wings";
type Screen = "castelo" | "tabuleiro" | "classes" | "mobs" | "battle" | "equipment" | "skins" | "cidade" | "astrals" | "sylph" | "arena" | "missoes" | "titulos" | "montarias" | "campanha" | "catacumbas" | "ferreiro" | "habilidades" | "guardioes" | "equipe";

interface HeroClass {
 id: ClassId;
 name: string;
 emoji: string;
 desc: string;
 hp: number;
 strength: number;
 defense: number;
 crit: number;
 critMult: number;
 mana: number;
 speed: number;
 dodge: number;
 critDmg: number;
 specialName: string;
 specialDesc: string;
 specialMult: number;
 specialHits: number;
 color: string;
 dark: string;
}

const CLASSES: HeroClass[] = [
 { id: "guerreiro", name: "Guerreiro", emoji: "", desc: "Forte e resistente. Aguenta muita pancada.", hp: 150, strength: 14, defense: 6, crit: 0.15, critMult: 2, mana: 80, speed: 10, dodge: 0.05, critDmg: 1.8, specialName: "Golpe Brutal", specialDesc: "Um golpe pesado de 2,5x o dano.", specialMult: 2.5, specialHits: 1, color: "#e05252", dark: "#8f2d2d" },
 { id: "mago", name: "Mago", emoji: "", desc: "Pouca vida, mas a magia dele destrói.", hp: 95, strength: 19, defense: 2, crit: 0.15, critMult: 2, mana: 160, speed: 12, dodge: 0.06, critDmg: 2.0, specialName: "Bola de Fogo", specialDesc: "Explosão mágica de 3x o dano.", specialMult: 3, specialHits: 1, color: "#7a5cff", dark: "#4630a8" },
 { id: "arqueiro", name: "Arqueiro", emoji: "", desc: "Rápido e certeiro. Crita toda hora.", hp: 110, strength: 15, defense: 3, crit: 0.35, critMult: 2, mana: 110, speed: 26, dodge: 0.16, critDmg: 2.0, specialName: "Chuva de Flechas", specialDesc: "3 flechas seguidas no inimigo.", specialMult: 0.95, specialHits: 3, color: "#3fae5a", dark: "#256b38" },
 { id: "assassino", name: "Assassino", emoji: "", desc: "Sombra mortal. Crítico gigante.", hp: 100, strength: 16, defense: 3, crit: 0.4, critMult: 2.5, mana: 100, speed: 32, dodge: 0.22, critDmg: 2.6, specialName: "Ataque Furtivo", specialDesc: "Crítico garantido de 3x o dano.", specialMult: 3, specialHits: 1, color: "#3a3f5c", dark: "#1e2133" },
 { id: "deus", name: "Deus", emoji: "", desc: "O poder máximo. A classe do Nayton!", hp: 210, strength: 25, defense: 10, crit: 0.25, critMult: 2.2, mana: 200, speed: 22, dodge: 0.14, critDmg: 2.4, specialName: "Juízo Divino", specialDesc: "Luz do céu: 4x o dano!", specialMult: 4, specialHits: 1, color: "#ffc93c", dark: "#b8860b" },
];

interface Mob {
 id: string;
 name: string;
 hp: number;
 damage: number;
 xp: number;
 coins: number;
 unlockLevel: number;
 boss: boolean;
 desc: string;
}

const MOBS: Mob[] = [
 { id: "slime", name: "Slime Sombrio", hp: 60, damage: 8, xp: 30, coins: 20, unlockLevel: 1, boss: false, desc: "Gelatina escura com olhos roxos brilhantes." },
 { id: "goblin", name: "Goblin", hp: 90, damage: 12, xp: 50, coins: 35, unlockLevel: 2, boss: false, desc: "Pequeno, rápido e adora Neropod (NP)." },
 { id: "lobo", name: "Lobo das Sombras", hp: 115, damage: 16, xp: 70, coins: 48, unlockLevel: 3, boss: false, desc: "Olhos vermelhos na escuridão da floresta." },
 { id: "orc", name: "Orc", hp: 150, damage: 19, xp: 95, coins: 65, unlockLevel: 4, boss: false, desc: "Um monte de músculo com um machado." },
 { id: "esqueleto", name: "Esqueleto", hp: 175, damage: 23, xp: 125, coins: 85, unlockLevel: 5, boss: false, desc: "Já morreu uma vez. Não tem medo de nada." },
 { id: "dragao", name: "Dragão Negro", hp: 260, damage: 30, xp: 200, coins: 150, unlockLevel: 7, boss: true, desc: "CHEFÃO! Asas negras, olhos vermelhos e aura escura." },
 { id: "rei-demonio", name: "Rei Demônio", hp: 380, damage: 38, xp: 320, coins: 260, unlockLevel: 10, boss: true, desc: "CHEFÃO! O rei do submundo em pessoa." },
 { id: "deus-caido", name: "Deus Caído", hp: 560, damage: 48, xp: 550, coins: 450, unlockLevel: 14, boss: true, desc: "CHEFÃO FINAL! Só um Deus pode vencê-lo." },
];

interface Item {
 id: string;
 name: string;
 emoji: string;
 slot: Slot;
 rarity: Rarity;
 price: number;
 damage: number;
 hp: number;
 defense: number;
 crit: number;
}

interface ItemDef extends Item { classId: ClassId; style?: string; color?: string }
/* 8 armas e 8 armaduras por classe, cada uma com forma visual própria no personagem */
const CLASS_GEAR: Record<ClassId, { weapons: string[]; weaponStyles: string[]; armors: string[]; armorStyles: string[]; accessories: string[]; atk: number; def: number; hp: number }> = {
 guerreiro: {
  weapons: ["Espada de Treino", "Espada de Ferro Negro", "Lâmina do Cavaleiro", "Espada do Rei Caído", "Machado de Guerra", "Martelo do Titã", "Katana do Ronin", "Foice do Ceifador"],
  weaponStyles: ["espada", "espada", "espada", "espada", "machado", "martelo", "katana", "foice"],
  armors: ["Armadura de Couro", "Armadura de Ferro", "Armadura de Batalha", "Armadura do Titã", "Armadura de Cristal Negro", "Armadura Sombria do Eclipse", "Armadura Dourada do Rei", "Armadura do Dragão Ancião"],
  armorStyles: ["couro", "placas", "placas", "placas", "cristal", "sombrio", "dourado", "sombrio"],
  accessories: ["Anel do Soldado", "Amuleto do General"], atk: 1, def: 1.4, hp: 1.4 },
 mago: {
  weapons: ["Cajado de Madeira", "Cajado de Cristal", "Cajado do Vazio", "Cajado do Arcanjo", "Orbe do Eclipse", "Cristal do Vazio Vivo", "Grimório Proibido", "Foice Astral"],
  weaponStyles: ["cajado", "cajado", "cajado", "cajado", "orbe", "cristal", "livro", "foice"],
  armors: ["Manto Simples", "Manto Arcano", "Manto das Estrelas", "Manto do Cosmos", "Manto de Cristal Lunar", "Manto Sombrio do Eclipse", "Manto Dourado do Sol", "Manto do Dragão Arcano"],
  armorStyles: ["manto", "manto", "manto", "manto", "cristal", "sombrio", "dourado", "manto"],
  accessories: ["Anel de Mana", "Olho Arcano"], atk: 1.35, def: 0.7, hp: 0.8 },
 arqueiro: {
  weapons: ["Arco de Treino", "Arco Élfico", "Arco do Vento", "Arco Celestial", "Besta de Repetição", "Kunais do Vento", "Katana Curta do Falcão", "Besta Celestial"],
  weaponStyles: ["arco", "arco", "arco", "arco", "besta", "kunai", "katana", "besta"],
  armors: ["Traje de Caçador", "Traje de Couro Élfico", "Manto do Falcão", "Traje do Vento Eterno", "Traje de Cristal da Floresta", "Traje Sombrio do Eclipse", "Traje Dourado da Águia Real", "Traje do Dragão do Vento"],
  armorStyles: ["couro", "couro", "manto", "couro", "cristal", "sombrio", "dourado", "couro"],
  accessories: ["Anel da Mira", "Pena da Águia Real"], atk: 1.1, def: 0.9, hp: 1 },
 assassino: {
  weapons: ["Adaga Enferrujada", "Adagas Gêmeas", "Lâminas da Sombra", "Presas do Abismo", "Kunai Sombria", "Garras do Abismo", "Katana Negra", "Foice da Morte"],
  weaponStyles: ["adaga", "dupla", "dupla", "garras", "kunai", "garras", "katana", "foice"],
  armors: ["Traje Furtivo", "Traje da Noite", "Manto do Assassino", "Manto do Vazio Eterno", "Traje de Cristal Negro", "Traje Sombrio do Eclipse", "Traje Dourado do Ceifador", "Manto do Dragão da Morte"],
  armorStyles: ["couro", "sombrio", "manto", "sombrio", "cristal", "sombrio", "dourado", "manto"],
  accessories: ["Anel do Veneno", "Coração Sombrio"], atk: 1.2, def: 0.8, hp: 0.9 },
 deus: {
  weapons: ["Lâmina Sagrada", "Espada Celestial", "Lâmina do Juízo", "Espada do Criador", "Katana Divina", "Lança do Juízo Final", "Martelo do Criador", "Foice Celestial"],
  weaponStyles: ["espada", "espada", "espada", "espada", "katana", "lanca", "martelo", "foice"],
  armors: ["Manto Sagrado", "Armadura Celestial", "Armadura Divina", "Armadura do Criador", "Armadura de Cristal Celeste", "Armadura Sombria do Eclipse", "Armadura Dourada do Sol Eterno", "Armadura do Dragão Divino"],
  armorStyles: ["manto", "placas", "dourado", "dourado", "cristal", "sombrio", "dourado", "placas"],
  accessories: ["Anel Divino", "Coração de Deus"], atk: 1.3, def: 1.2, hp: 1.3 },
};
const RARITY_TIERS: { rarity: Rarity; price: number; mult: number }[] = [
 { rarity: "comum", price: 0, mult: 1 },
 { rarity: "raro", price: 240, mult: 2.2 },
 { rarity: "epico", price: 620, mult: 3.6 },
 { rarity: "lendario", price: 1500, mult: 6 },
 { rarity: "epico", price: 900, mult: 4.6 },
 { rarity: "lendario", price: 1900, mult: 7.4 },
 { rarity: "lendario", price: 2600, mult: 9 },
 { rarity: "lendario", price: 3400, mult: 11 },
];
const ITEMS: ItemDef[] = (Object.keys(CLASS_GEAR) as ClassId[]).flatMap((classId) => {
 const gear = CLASS_GEAR[classId];
 const weapons: ItemDef[] = gear.weapons.map((name, i) => {
  const t = RARITY_TIERS[i]!;
  return { id: `${classId}-arma-${i}`, name, emoji: "", slot: "weapon" as Slot, rarity: t.rarity, price: t.price, damage: Math.round(4 * t.mult * gear.atk), hp: Math.round(6 * t.mult), defense: 0, crit: Math.min(0.24, i * 0.03), classId, style: gear.weaponStyles[i] };
 });
 const armors: ItemDef[] = gear.armors.map((name, i) => {
  const t = RARITY_TIERS[i]!;
  return { id: `${classId}-armadura-${i}`, name, emoji: "", slot: "armor" as Slot, rarity: t.rarity, price: i === 0 ? 0 : Math.round(t.price * 0.9), damage: 0, hp: Math.round(22 * t.mult * gear.hp), defense: Math.round(2.5 * t.mult * gear.def), crit: 0, classId, style: gear.armorStyles[i] };
 });
 const accessories: ItemDef[] = gear.accessories.map((name, i) => ({
  id: `${classId}-acessorio-${i}`, name, emoji: "", slot: "accessory" as Slot,
  rarity: i === 0 ? "raro" as Rarity : "lendario" as Rarity, price: i === 0 ? 220 : 1400,
  damage: i === 0 ? 4 : 16, hp: i === 0 ? 15 : 55, defense: i === 0 ? 1 : 4, crit: i === 0 ? 0.06 : 0.16, classId,
 }));
 return [...weapons, ...armors, ...accessories];
});



const EXTRA_GEAR: Record<ClassId, Record<"helmet" | "boots" | "ring", string[]>> = {
 guerreiro: { helmet: ["Elmo de Ferro", "Elmo do Titã"], boots: ["Botas de Batalha", "Botas do Colosso"], ring: ["Anel da Força", "Anel do Rei Guerreiro"] },
 mago: { helmet: ["Chapéu Arcano", "Coroa das Estrelas"], boots: ["Botas do Vento", "Botas do Cosmos"], ring: ["Anel de Fogo", "Anel do Arcanjo"] },
 arqueiro: { helmet: ["Capuz do Falcão", "Capuz do Vento Eterno"], boots: ["Botas Silenciosas", "Botas do Relâmpago"], ring: ["Anel da Precisão", "Anel da Águia Real"] },
 assassino: { helmet: ["Máscara da Sombra", "Máscara do Abismo"], boots: ["Botas Furtivas", "Botas do Vazio"], ring: ["Anel do Veneno Mortal", "Anel do Ceifador"] },
 deus: { helmet: ["Coroa Sagrada", "Coroa do Criador"], boots: ["Botas Celestiais", "Botas do Criador"], ring: ["Anel do Juízo", "Anel do Criador"] },
};
/* Asas equipáveis: 6 tipos por classe, cada um com visual próprio nas costas.
   Os índices 0 e 1 mantêm os nomes antigos para não apagar o que já foi comprado. */
const WINGS_CATALOG: Record<ClassId, { name: string; style: string; color: string }[]> = {
 guerreiro: [
  { name: "Asas de Aço", style: "pena", color: "#8a94b8" },
  { name: "Asas do Titã Celestial", style: "dourada", color: "#e8c96a" },
  { name: "Asas de Morcego de Guerra", style: "morcego", color: "#3a1420" },
  { name: "Asas de Cristal de Batalha", style: "cristal", color: "#7dd3fc" },
  { name: "Asas de Fogo do Dragão", style: "fogo", color: "#ff5a00" },
  { name: "Asas de Raio Violeta", style: "raio", color: "#a855f7" },
 ],
 mago: [
  { name: "Asas de Cristal", style: "cristal", color: "#38e1ff" },
  { name: "Asas do Cosmos", style: "raio", color: "#c05cff" },
  { name: "Asas de Pena Arcana", style: "pena", color: "#4a3a8f" },
  { name: "Asas de Morcego do Vazio", style: "morcego", color: "#241040" },
  { name: "Asas de Fogo Arcano", style: "fogo", color: "#ff7a1a" },
  { name: "Asas Douradas do Arcanjo", style: "dourada", color: "#ffe9a8" },
 ],
 arqueiro: [
  { name: "Asas de Falcão", style: "pena", color: "#5e4a2c" },
  { name: "Asas Celestiais", style: "dourada", color: "#f2ede2" },
  { name: "Asas de Morcego da Floresta", style: "morcego", color: "#17301f" },
  { name: "Asas de Cristal do Vento", style: "cristal", color: "#a7f3c4" },
  { name: "Asas de Fogo da Fênix", style: "fogo", color: "#ff5a3c" },
  { name: "Asas de Raio da Tempestade", style: "raio", color: "#38b6ff" },
 ],
 assassino: [
  { name: "Asas de Morcego", style: "morcego", color: "#1c1033" },
  { name: "Asas do Abismo", style: "morcego", color: "#33102a" },
  { name: "Asas de Pena Negra", style: "pena", color: "#14141f" },
  { name: "Asas de Cristal Sombrio", style: "cristal", color: "#7c3aed" },
  { name: "Asas de Fogo Infernal", style: "fogo", color: "#e11d48" },
  { name: "Asas de Raio da Morte", style: "raio", color: "#c084fc" },
 ],
 deus: [
  { name: "Asas Divinas", style: "pena", color: "#f2ede2" },
  { name: "Asas do Criador", style: "dourada", color: "#ffc93c" },
  { name: "Asas de Morcego do Juízo", style: "morcego", color: "#2a1656" },
  { name: "Asas de Cristal Celeste", style: "cristal", color: "#bfefff" },
  { name: "Asas de Fogo Sagrado", style: "fogo", color: "#ffb020" },
  { name: "Asas de Raio Divino", style: "raio", color: "#ffe9a8" },
 ],
};
const WING_TIERS: { rarity: Rarity; price: number; mult: number }[] = [
 { rarity: "raro", price: 260, mult: 1 },
 { rarity: "lendario", price: 1600, mult: 3 },
 { rarity: "epico", price: 900, mult: 1.9 },
 { rarity: "lendario", price: 2100, mult: 3.6 },
 { rarity: "lendario", price: 2800, mult: 4.4 },
 { rarity: "lendario", price: 3600, mult: 5.4 },
];
const EXTRA_ITEMS: ItemDef[] = (Object.keys(EXTRA_GEAR) as ClassId[]).flatMap((classId) => {
 const gear = EXTRA_GEAR[classId];
 const mk = (slot: Slot, names: string[], dmg: number, hp: number, def: number, crit: number): ItemDef[] =>
  names.map((name, i) => ({
   id: `${classId}-${slot}-${i}`, name, emoji: "", slot,
   rarity: i === 0 ? "raro" as Rarity : "lendario" as Rarity,
   price: i === 0 ? 260 : 1600,
   damage: dmg * (i === 0 ? 1 : 3), hp: hp * (i === 0 ? 1 : 3),
   defense: def * (i === 0 ? 1 : 3), crit: crit * (i === 0 ? 1 : 2.5), classId,
  }));
 const wings: ItemDef[] = WINGS_CATALOG[classId].map((w, i) => {
  const t = WING_TIERS[i]!;
  return {
   id: `${classId}-wings-${i}`, name: w.name, emoji: "", slot: "wings" as Slot,
   rarity: t.rarity, price: t.price,
   damage: Math.round(8 * t.mult), hp: Math.round(40 * t.mult),
   defense: Math.round(3 * t.mult), crit: Math.round(0.04 * t.mult * 1000) / 1000,
   classId, style: w.style, color: w.color,
  };
 });
 return [
  ...mk("helmet", gear.helmet, 0, 30, 3, 0),
  ...mk("boots", gear.boots, 2, 18, 2, 0.02),
  ...mk("ring", gear.ring, 5, 10, 0, 0.05),
  ...wings,
 ];
});
ITEMS.push(...EXTRA_ITEMS);

/* ===== Set SSSS Supremo: raridade acima do lendário (drop de chefão + Painel MOD) ===== */
const SUPREME_NAMES: Record<ClassId, Record<Slot, string>> = {
 guerreiro: { weapon: "Foice SSSS do Juízo", armor: "Armadura SSSS do Titã Eterno", accessory: "Coração SSSS da Guerra", helmet: "Elmo SSSS do Rei Supremo", boots: "Botas SSSS do Colosso", ring: "Anel SSSS do Imperador", wings: "Asas SSSS do Arcanjo Negro" },
 mago: { weapon: "Grimório SSSS do Fim do Mundo", armor: "Manto SSSS do Cosmos Vivo", accessory: "Olho SSSS do Vazio", helmet: "Coroa SSSS das Estrelas", boots: "Botas SSSS do Cosmos", ring: "Anel SSSS do Arcanjo", wings: "Asas SSSS do Cosmos" },
 arqueiro: { weapon: "Besta SSSS Celestial", armor: "Traje SSSS do Dragão do Vento", accessory: "Pena SSSS da Águia Real", helmet: "Capuz SSSS do Vento Eterno", boots: "Botas SSSS do Relâmpago", ring: "Anel SSSS da Águia Real", wings: "Asas SSSS da Fênix" },
 assassino: { weapon: "Foice SSSS da Morte", armor: "Manto SSSS do Dragão da Morte", accessory: "Coração SSSS Sombrio", helmet: "Máscara SSSS do Abismo", boots: "Botas SSSS do Vazio", ring: "Anel SSSS do Ceifador", wings: "Asas SSSS do Abismo" },
 deus: { weapon: "Foice SSSS Celestial do Criador", armor: "Armadura SSSS do Dragão Divino", accessory: "Coração SSSS de Deus", helmet: "Coroa SSSS do Criador", boots: "Botas SSSS do Criador", ring: "Anel SSSS do Criador", wings: "Asas SSSS do Criador" },
};
const SUPREME_STATS: Record<Slot, { damage: number; hp: number; defense: number; crit: number }> = {
 weapon: { damage: 220, hp: 120, defense: 0, crit: 0.22 },
 armor: { damage: 0, hp: 900, defense: 60, crit: 0 },
 accessory: { damage: 80, hp: 300, defense: 18, crit: 0.25 },
 helmet: { damage: 30, hp: 450, defense: 45, crit: 0.08 },
 boots: { damage: 40, hp: 300, defense: 35, crit: 0.12 },
 ring: { damage: 90, hp: 180, defense: 10, crit: 0.25 },
 wings: { damage: 100, hp: 600, defense: 40, crit: 0.18 },
};
const SUPREME_ITEMS: ItemDef[] = (Object.keys(CLASS_GEAR) as ClassId[]).flatMap((classId) =>
 (Object.keys(SUPREME_STATS) as Slot[]).map((slot) => ({
  id: `${classId}-ssss-${slot}`, name: SUPREME_NAMES[classId][slot], emoji: "", slot,
  rarity: "supremo" as Rarity, price: 99999,
  ...SUPREME_STATS[slot], classId,
  style: slot === "weapon" ? CLASS_GEAR[classId].weaponStyles[7] : slot === "armor" ? CLASS_GEAR[classId].armorStyles[7] : slot === "wings" ? "dourada" : undefined,
  color: slot === "wings" ? "#ff2ea6" : undefined,
 })),
);
ITEMS.push(...SUPREME_ITEMS);
const itemScore = (i: ItemDef) => i.damage * 6 + i.hp + i.defense * 18 + i.crit * 900;

interface Skin {
 id: string; name: string; desc: string; unlockLevel: number; price: number;
 unlockText?: string; reqMobId?: string; reqMobWins?: number; reqDungeonId?: string;
 cloth: string; clothDark: string; hair: string; auraA: string; auraB: string; accent: string;
 style?: string; // acessório visual: ninja, pirata, rei, demonio, elfo, mecha, vampiro, anjo, cyber, samurai
 bonus: { damage: number; hp: number; defense: number; crit: number; speed: number; dodge: number; mana: number };
}
const SKINS: Skin[] = [
 { id: "street", name: "Street Preto", desc: "O visual clássico do Nayton: preto da cabeça aos pés.", unlockLevel: 1, price: 0, cloth: "#3d3d52", clothDark: "#16161f", hair: "#0b0b12", auraA: "#a855f7", auraB: "#ffc93c", accent: "#a855f7", bonus: { damage: 0, hp: 0, defense: 0, crit: 0, speed: 0, dodge: 0, mana: 0 } },
 { id: "cavaleiro", name: "Cavaleiro Sombrio", desc: "Armadura negra com aura vermelha de guerra.", unlockLevel: 3, price: 300, cloth: "#3a2028", clothDark: "#140a0e", hair: "#1a0d12", auraA: "#ff2244", auraB: "#7a1f30", accent: "#ff4757", bonus: { damage: 4, hp: 45, defense: 8, crit: 0, speed: 0, dodge: 0, mana: 0 } },
 { id: "arcano", name: "Mago Arcano", desc: "Manto cósmico com aura azul e roxa.", unlockLevel: 5, price: 500, cloth: "#2a1a5e", clothDark: "#12082e", hair: "#241145", auraA: "#38b6ff", auraB: "#a855f7", accent: "#38e1ff", bonus: { damage: 10, hp: 0, defense: 0, crit: 0.03, speed: 0, dodge: 0, mana: 45 } },
 { id: "cacador", name: "Caçador Noturno", desc: "Silencioso como a floresta à noite.", unlockLevel: 7, price: 800, cloth: "#17301f", clothDark: "#08150c", hair: "#0d1f12", auraA: "#4ade80", auraB: "#14532d", accent: "#4ade80", bonus: { damage: 6, hp: 20, defense: 2, crit: 0.1, speed: 16, dodge: 0.08, mana: 0 } },
 { id: "supremo", name: "Deus Supremo", desc: "Aura dourada de quem manda no jogo.", unlockLevel: 10, price: 1500, cloth: "#3d2f08", clothDark: "#171003", hair: "#0b0b12", auraA: "#ffc93c", auraB: "#a855f7", accent: "#ffc93c", bonus: { damage: 18, hp: 85, defense: 6, crit: 0.08, speed: 8, dodge: 0.05, mana: 30 } },
];
function skinOf(id: string): Skin {
 return SKINS.find((sk) => sk.id === id) ?? SKINS[0]!;
}


/* ---------------- Pacote Wartune: cidade, tropas, astrals, sylph ---------------- */

type BuildingId = "prefeitura" | "quartel" | "academia" | "fazenda" | "refinaria" | "arena";
const BUILDINGS: { id: BuildingId; name: string; icon: string; desc: string; effect: (lvl: number) => string }[] = [
 { id: "prefeitura", name: "Prefeitura", icon: "♜", desc: "O coração da sua cidade. Limita o nível de todas as outras construções.", effect: (l) => `Outras construções até o nível ${l}` },
 { id: "quartel", name: "Quartel", icon: "♞", desc: "Recruta e evolui suas tropas. Quartel maior = mais soldados e tropas melhores.", effect: (l) => `Até ${5 + l * 5} soldados` },
 { id: "academia", name: "Academia", icon: "✦", desc: "Pesquise tecnologias que dão bônus permanentes pro herói.", effect: (l) => `Tecnologias até o nível ${l}` },
 { id: "fazenda", name: "Fazenda", icon: "❧", desc: "Produz daru com o tempo. Daru serve pra recrutar e evoluir tropas e sylph.", effect: (l) => `${40 * l} de daru por hora` },
 { id: "refinaria", name: "Refinaria", icon: "◆", desc: "Produz ouro com o tempo. Ouro serve pra upar construções e tecnologias.", effect: (l) => `${35 * l} de ouro por hora` },
 { id: "arena", name: "Arena", icon: "†", desc: "Arena maior rende mais honra nas lutas PvP contra heróis rivais.", effect: (l) => `+${l * 10}% de honra na Arena PvP` },
];
function buildingCost(id: BuildingId, lvl: number) {
 const base = id === "prefeitura" ? 220 : 120;
 return Math.round(base * Math.pow(1.55, lvl - 1));
}
type TechId = "ataque" | "defesa" | "vida" | "critico";
const TECHS: { id: TechId; name: string; desc: string }[] = [
 { id: "ataque", name: "Lâminas Afiadas", desc: "+3 de ataque por nível" },
 { id: "defesa", name: "Muralha Viva", desc: "+2 de defesa por nível" },
 { id: "vida", name: "Sangue de Titã", desc: "+25 de vida por nível" },
 { id: "critico", name: "Olho do Falcão", desc: "+1% de crítico por nível" },
];
function techCost(lvl: number) { return Math.round(90 * Math.pow(1.5, lvl)); }

interface TroopType { id: string; name: string; desc: string; hp: number; damage: number; cost: number; quartel: number; color: string; }
const TROOPS: TroopType[] = [
 { id: "lanceiros", name: "Lanceiros Negros", desc: "Tanques de lança. Aguentam a pancada na frente.", hp: 55, damage: 6, cost: 30, quartel: 1, color: "#5b6ee1" },
 { id: "arqueiros", name: "Arqueiros Sombrios", desc: "Flechas rápidas de longe. Dano alto, pouca vida.", hp: 34, damage: 11, cost: 45, quartel: 2, color: "#3fae5a" },
 { id: "cavaleiros", name: "Cavaleiros do Abismo", desc: "Cavalaria pesada de armadura negra.", hp: 95, damage: 14, cost: 90, quartel: 3, color: "#a855f7" },
 { id: "magos", name: "Magos de Guerra", desc: "Magia dark que derrete chefões.", hp: 60, damage: 22, cost: 140, quartel: 5, color: "#ff5d8f" },
];
function troopOf(id: string): TroopType { return TROOPS.find((t) => t.id === id) ?? TROOPS[0]!; }
function troopStats(state: GameState) {
 const t = troopOf(state.troopId);
 const lvlMult = 1 + (state.troopLevel - 1) * 0.35;
 const eachHp = Math.round(t.hp * lvlMult);
 const eachDmg = Math.round(t.damage * lvlMult);
 const formationMult = state.formation === "back" ? 1.3 : 1;
 return {
  eachHp, eachDmg,
  maxHp: eachHp * state.troopCount,
  damage: Math.round(eachDmg * state.troopCount * formationMult),
 };
}

interface AstralType { id: string; name: string; stat: "damage" | "defense" | "crit" | "hp"; base: number; label: string; color: string; }
const ASTRAL_TYPES: AstralType[] = [
 { id: "forca", name: "Estrela da Força", stat: "damage", base: 4, label: "ataque", color: "#ff4757" },
 { id: "muralha", name: "Estrela da Muralha", stat: "defense", base: 3, label: "defesa", color: "#38b6ff" },
 { id: "sorte", name: "Estrela da Sorte", stat: "crit", base: 0.02, label: "crítico", color: "#ffc93c" },
 { id: "vida", name: "Estrela da Vida", stat: "hp", base: 30, label: "vida", color: "#4ade80" },
];
const ASTRAL_RARITY_MULT: Record<Rarity, number> = { comum: 1, raro: 1.8, epico: 3, lendario: 5, supremo: 8 };
function astralTypeOf(id: string): AstralType { return ASTRAL_TYPES.find((a) => a.id === id) ?? ASTRAL_TYPES[0]!; }
function astralBonus(a: { type: string; rarity: Rarity; level: number }) {
 const t = astralTypeOf(a.type);
 return t.base * ASTRAL_RARITY_MULT[a.rarity] * (1 + (a.level - 1) * 0.5);
}
function astralBonusText(a: { type: string; rarity: Rarity; level: number }) {
 const t = astralTypeOf(a.type);
 const v = astralBonus(a);
 return t.stat === "crit" ? `+${Math.round(v * 100)}% de ${t.label}` : `+${Math.round(v)} de ${t.label}`;
}
function astralSlotsUnlocked(level: number) { return Math.min(6, 2 + Math.floor(level / 3)); }
const ASTRAL_CAPTURE_COST = 80;

interface Sylph { id: string; name: string; element: string; desc: string; damage: number; price: number; currency: "gold" | "honor"; hair: string; dress: string; aura: string; ultName: string; ultDesc: string; ultMult: number; ultHeal?: number; ultCrit?: boolean; fx: "fogo" | "gelo" | "raio" | "sombra" | "luz" }
const SYLPHS: Sylph[] = [
 { id: "fogo", name: "Ignis, a Chama Negra", element: "Fogo", desc: "Asas de chama e cabelo de fogo. Queima tudo que toca.", damage: 12, price: 0, currency: "gold", hair: "#ff5a3c", dress: "#5c1a0c", aura: "#ff7a3c", ultName: "Inferno Negro", ultDesc: "Explosão de chamas negras: 6x o dano dela.", ultMult: 6, fx: "fogo" },
 { id: "gelo", name: "Yuki, a Neve Sombria", element: "Gelo", desc: "Asas de cristal gelado. O ultimate dela também cura você.", damage: 10, price: 600, currency: "gold", hair: "#bfefff", dress: "#16405e", aura: "#38e1ff", ultName: "Zero Absoluto", ultDesc: "Congela o inimigo: 5x o dano + cura 30% da sua vida.", ultMult: 5, ultHeal: 0.3, fx: "gelo" },
 { id: "raio", name: "Raijin, a Tempestade", element: "Raio", desc: "Twin-tails elétricas e asas de raio. Crítico garantido no ultimate.", damage: 14, price: 150, currency: "honor", hair: "#c084fc", dress: "#341a66", aura: "#a855f7", ultName: "Fúria do Céu", ultDesc: "Raios do céu: 5x o dano com crítico garantido.", ultMult: 5, ultCrit: true, fx: "raio" },
 { id: "sombra", name: "Nox, a Princesa do Abismo", element: "Sombra", desc: "Asas de morcego e chifrinhos. O ultimate drena a vida do inimigo pra você.", damage: 15, price: 1100, currency: "gold", hair: "#2a1656", dress: "#160a2e", aura: "#7c3aed", ultName: "Eclipse Eterno", ultDesc: "Trevas absolutas: 5,5x o dano + cura 25% da sua vida.", ultMult: 5.5, ultHeal: 0.25, fx: "sombra" },
 { id: "luz", name: "Aurora, a Serafim", element: "Luz", desc: "Asas de pena e auréola dourada. Cura forte no ultimate.", damage: 13, price: 1300, currency: "gold", hair: "#ffe9a8", dress: "#5e4a10", aura: "#ffc93c", ultName: "Julgamento Celeste", ultDesc: "Luz do céu: 5x o dano + cura 40% da sua vida.", ultMult: 5, ultHeal: 0.4, fx: "luz" },
 { id: "vento", name: "Zephyr, a Borboleta do Vento", element: "Vento", desc: "Asas de borboleta e flor no cabelo. Rápida e certeira.", damage: 14, price: 900, currency: "gold", hair: "#7be2a8", dress: "#14532d", aura: "#4ade80", ultName: "Furacão de Pétalas", ultDesc: "Vendaval cortante: 5,5x o dano com crítico garantido.", ultMult: 5.5, ultCrit: true, fx: "gelo" },
 { id: "natureza", name: "Gaia, a Guardiã da Floresta", element: "Natureza", desc: "Asas de folha e coque com palito dourado. A floresta luta com ela.", damage: 13, price: 1000, currency: "gold", hair: "#3d7a2a", dress: "#1e4028", aura: "#84cc16", ultName: "Fúria da Floresta", ultDesc: "Raízes gigantes esmagam o inimigo: 5,5x o dano + cura 20%.", ultMult: 5.5, ultHeal: 0.2, fx: "luz" },
 { id: "agua", name: "Mizu, a Sereia das Marés", element: "Água", desc: "Twin-tails azuis e asas de cristal líquido. O ultimate afoga o campo.", damage: 15, price: 220, currency: "honor", hair: "#38b6ff", dress: "#0c3a5e", aura: "#38b6ff", ultName: "Tsunami Sombrio", ultDesc: "Onda gigante: 6x o dano dela.", ultMult: 6, fx: "gelo" },
 { id: "estrela", name: "Astra, a Filha das Estrelas", element: "Estrela", desc: "Coque cósmico, auréola e asas de energia estelar.", damage: 17, price: 2000, currency: "gold", hair: "#e9d5ff", dress: "#2a1656", aura: "#c05cff", ultName: "Supernova", ultDesc: "Uma estrela explode no inimigo: 6,5x o dano com crítico garantido.", ultMult: 6.5, ultCrit: true, fx: "raio" },
 { id: "dragao", name: "Ryuna, a Princesa Dragão", element: "Dragão", desc: "Chifres de dragão, asas de morcego e fogo ancestral no sangue.", damage: 19, price: 320, currency: "honor", hair: "#e11d48", dress: "#4c0a1e", aura: "#ff4757", ultName: "Sopro do Dragão Ancião", ultDesc: "Chamas ancestrais: 7x o dano dela.", ultMult: 7, fx: "fogo" },
];
function sylphOf(id: string): Sylph { return SYLPHS.find((x) => x.id === id) ?? SYLPHS[0]!; }
function sylphDamage(state: GameState) {
 return Math.round(sylphOf(state.sylphId).damage * (1 + (state.sylphLevel - 1) * 0.4) + state.level * 1.5);
}

interface Rival { id: string; name: string; classId: ClassId; skinId: string; level: number; hp: number; damage: number; points: number; honor: number; }
const RIVALS: Rival[] = [
 { id: "r1", name: "Kael Sombrio", classId: "assassino", skinId: "cacador", level: 3, hp: 260, damage: 16, points: 850, honor: 18 },
 { id: "r2", name: "Luna Arcana", classId: "mago", skinId: "arcano", level: 5, hp: 340, damage: 22, points: 1020, honor: 24 },
 { id: "r3", name: "Ragnar Negro", classId: "guerreiro", skinId: "cavaleiro", level: 7, hp: 520, damage: 28, points: 1180, honor: 32 },
 { id: "r4", name: "Yuna Celestial", classId: "arqueiro", skinId: "arcano", level: 9, hp: 620, damage: 34, points: 1350, honor: 42 },
 { id: "r5", name: "Dante, o Caído", classId: "deus", skinId: "supremo", level: 12, hp: 950, damage: 46, points: 1560, honor: 60 },
];

interface Mission { id: string; name: string; goal: number; rewardText: string; gold: number; daru: number; coins: number; honor: number; }
const MISSIONS: Mission[] = [
 { id: "vitorias", name: "Vença 3 batalhas", goal: 3, rewardText: "150 de ouro", gold: 150, daru: 0, coins: 0, honor: 0 },
 { id: "coletar", name: "Colete recursos da cidade 1 vez", goal: 1, rewardText: "120 de daru", gold: 0, daru: 120, coins: 0, honor: 0 },
 { id: "upar", name: "Upe 1 construção ou tecnologia", goal: 1, rewardText: "100 NP", gold: 0, daru: 0, coins: 100, honor: 0 },
 { id: "astral", name: "Capture 1 astral", goal: 1, rewardText: "100 de ouro", gold: 100, daru: 0, coins: 0, honor: 0 },
 { id: "arena", name: "Vença 1 luta na Arena PvP", goal: 1, rewardText: "30 de honra", gold: 0, daru: 0, coins: 0, honor: 30 },
 { id: "recrutar", name: "Recrute ou evolua tropas 1 vez", goal: 1, rewardText: "150 de daru", gold: 0, daru: 150, coins: 0, honor: 0 },
];
function todayKey() {
 const d = new Date();
 return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function bumpMission(s: GameState, id: string, amt = 1): GameState {
 const today = todayKey();
 if (s.missionsDate !== today) {
  return { ...s, missionsDate: today, missionProgress: { [id]: amt }, missionsClaimed: [] };
 }
 return { ...s, missionProgress: { ...s.missionProgress, [id]: (s.missionProgress[id] ?? 0) + amt } };
}


const COSPLAY_SKINS: Skin[] = [
 { id: "cacador-demonios", name: "Caçador de Demônios", desc: "Cosplay de caçador de demônios: haori quadriculado, katana e respiração total.", unlockLevel: 4, price: 450, unlockText: "Mapa Floresta Sombria: derrote o Lobo das Sombras 2x", reqMobId: "lobo", reqMobWins: 2, cloth: "#14532d", clothDark: "#08150c", hair: "#5b21b6", auraA: "#4ade80", auraB: "#14532d", accent: "#4ade80", style: "samurai", bonus: { damage: 8, hp: 30, defense: 3, crit: 0.05, speed: 10, dodge: 0.05, mana: 0 } },
 { id: "ninja", name: "Ninja da Aldeia Oculta", desc: "Cosplay ninja: bandana, máscara e jutsus proibidos.", unlockLevel: 5, price: 550, unlockText: "Nível 5", cloth: "#1e3a5f", clothDark: "#0a1626", hair: "#f2c14e", auraA: "#38b6ff", auraB: "#1e3a5f", accent: "#38b6ff", style: "ninja", bonus: { damage: 9, hp: 25, defense: 2, crit: 0.07, speed: 18, dodge: 0.1, mana: 20 } },
 { id: "pirata", name: "Pirata Rei dos Mares", desc: "Cosplay pirata: chapéu de palha estilizado, capa de capitão e haki do rei.", unlockLevel: 6, price: 650, unlockText: "Mapa Floresta Sombria: derrote o Goblin 3x", reqMobId: "goblin", reqMobWins: 3, cloth: "#7a1f1f", clothDark: "#2a0a0a", hair: "#14141f", auraA: "#ff4757", auraB: "#ffc93c", accent: "#ff8a5c", style: "pirata", bonus: { damage: 12, hp: 55, defense: 3, crit: 0.05, speed: 8, dodge: 0.04, mana: 0 } },
 { id: "mago-supremo", name: "Mago Supremo", desc: "Cosplay de mago supremo de games: manto cósmico e cajado do fim do mundo.", unlockLevel: 8, price: 900, unlockText: "Nível 8", cloth: "#2a1656", clothDark: "#12082a", hair: "#e8e4f5", auraA: "#c05cff", auraB: "#38e1ff", accent: "#c05cff", style: "elfo", bonus: { damage: 16, hp: 20, defense: 2, crit: 0.06, speed: 4, dodge: 0.03, mana: 70 } },
 { id: "cavaleiro-dourado", name: "Cavaleiro de Armadura Dourada", desc: "Cosplay de cavaleiro dourado: armadura sagrada que brilha como o sol.", unlockLevel: 9, price: 0, unlockText: "Dungeon: Templo Dourado Amaldiçoado", reqDungeonId: "templo-dourado", cloth: "#8a6a10", clothDark: "#3d2f08", hair: "#3a2700", auraA: "#ffc93c", auraB: "#fff3c4", accent: "#ffc93c", style: "rei", bonus: { damage: 14, hp: 90, defense: 12, crit: 0.04, speed: 4, dodge: 0.02, mana: 10 } },
 { id: "heroi-capa", name: "Herói de Capa", desc: "Cosplay de herói de games/anime: capa vermelha e soco que resolve tudo.", unlockLevel: 10, price: 1200, unlockText: "Nível 10", cloth: "#1e3a8f", clothDark: "#0a1638", hair: "#14141f", auraA: "#ff4757", auraB: "#38b6ff", accent: "#ff4757", style: "anjo", bonus: { damage: 18, hp: 80, defense: 6, crit: 0.05, speed: 14, dodge: 0.05, mana: 0 } },
 { id: "mecha", name: "Piloto Mecha", desc: "Cosplay de piloto de robô gigante: traje tecnológico com visor neon.", unlockLevel: 11, price: 1400, unlockText: "Mapa Ruínas Amaldiçoadas: derrote o Esqueleto 2x", reqMobId: "esqueleto", reqMobWins: 2, cloth: "#23232f", clothDark: "#0c0c14", hair: "#38e1ff", auraA: "#38e1ff", auraB: "#ff5d8f", accent: "#38e1ff", style: "mecha", bonus: { damage: 16, hp: 70, defense: 10, crit: 0.05, speed: 10, dodge: 0.06, mana: 30 } },
 { id: "samurai-cyber", name: "Samurai Cyberpunk", desc: "Cosplay samurai do futuro: katana de energia e jaqueta neon.", unlockLevel: 12, price: 0, unlockText: "Dungeon: Neo-Kyoto Subterrânea", reqDungeonId: "neo-kyoto", cloth: "#2a0a2e", clothDark: "#12041a", hair: "#ff5d8f", auraA: "#ff5d8f", auraB: "#38e1ff", accent: "#ff5d8f", style: "samurai", bonus: { damage: 22, hp: 50, defense: 5, crit: 0.12, speed: 20, dodge: 0.09, mana: 10 } },
 { id: "vampiro", name: "Vampiro Aristocrata", desc: "Cosplay vampiro: capa negra, presas e charme mortal.", unlockLevel: 13, price: 1700, unlockText: "Nível 13", cloth: "#2a0a14", clothDark: "#0d0308", hair: "#e8e4f5", auraA: "#ff2244", auraB: "#4c0519", accent: "#ff4757", style: "vampiro", bonus: { damage: 20, hp: 65, defense: 5, crit: 0.14, speed: 16, dodge: 0.1, mana: 25 } },
 { id: "anjo-caido", name: "Anjo Caído", desc: "Cosplay de anjo caído: asas negras e auréola quebrada.", unlockLevel: 15, price: 0, unlockText: "Dungeon: Céu Partido", reqDungeonId: "ceu-partido", cloth: "#1c1033", clothDark: "#0a0618", hair: "#0b0b12", auraA: "#a855f7", auraB: "#ffffff", accent: "#c084fc", style: "anjo", bonus: { damage: 26, hp: 100, defense: 8, crit: 0.1, speed: 14, dodge: 0.08, mana: 40 } },
];
SKINS.push(...COSPLAY_SKINS);
const EXTRA_SKINS: Skin[] = [
 { id: "rei-celestial", name: "Rei Celestial", desc: "Coroa dourada, manto real e aura de quem manda no céu inteiro.", unlockLevel: 8, price: 1100, unlockText: "Nível 8", cloth: "#4a3208", clothDark: "#1c1202", hair: "#f2c14e", auraA: "#ffc93c", auraB: "#fff3c4", accent: "#ffc93c", style: "rei", bonus: { damage: 15, hp: 95, defense: 9, crit: 0.05, speed: 5, dodge: 0.03, mana: 20 } },
 { id: "demonio-ancestral", name: "Demônio Ancestral", desc: "Chifres gigantes, olhos vermelhos e aura infernal de chefão final.", unlockLevel: 12, price: 1900, unlockText: "Mapa Covil dos Chefões: derrote o Rei Demônio 1x", reqMobId: "rei-demonio", reqMobWins: 1, cloth: "#2a0a14", clothDark: "#0d0308", hair: "#16060c", auraA: "#ff2244", auraB: "#ff5a00", accent: "#ff4757", style: "demonio", bonus: { damage: 24, hp: 90, defense: 7, crit: 0.12, speed: 10, dodge: 0.06, mana: 15 } },
 { id: "elfo-real", name: "Elfo Real da Floresta", desc: "Orelhas pontudas, cabelo prateado e elegância de realeza élfica.", unlockLevel: 6, price: 750, unlockText: "Nível 6", cloth: "#17301f", clothDark: "#08150c", hair: "#e8ecf7", auraA: "#4ade80", auraB: "#bfefff", accent: "#7be2a8", style: "elfo", bonus: { damage: 11, hp: 40, defense: 4, crit: 0.1, speed: 18, dodge: 0.1, mana: 35 } },
 { id: "cyber-neon", name: "Cyber Neon 2077", desc: "Circuitos neon no rosto, cabelo azul elétrico e jaqueta do futuro.", unlockLevel: 9, price: 1250, unlockText: "Nível 9", cloth: "#101828", clothDark: "#050a14", hair: "#38b6ff", auraA: "#38e1ff", auraB: "#ff5d8f", accent: "#38e1ff", style: "cyber", bonus: { damage: 16, hp: 55, defense: 5, crit: 0.09, speed: 20, dodge: 0.08, mana: 25 } },
 { id: "ronin-errante", name: "Ronin Errante", desc: "Coque de samurai, faixa na testa e katana sempre pronta.", unlockLevel: 7, price: 850, unlockText: "Mapa Floresta Sombria: derrote o Orc 2x", reqMobId: "orc", reqMobWins: 2, cloth: "#2e2a3d", clothDark: "#12101c", hair: "#1a1426", auraA: "#c084fc", auraB: "#e8e2d2", accent: "#c084fc", style: "samurai", bonus: { damage: 15, hp: 50, defense: 5, crit: 0.13, speed: 16, dodge: 0.09, mana: 0 } },
 { id: "capitao-fantasma", name: "Capitão Fantasma", desc: "Chapéu de capitão, capa rasgada e névoa do mar dos mortos.", unlockLevel: 10, price: 1400, unlockText: "Nível 10", cloth: "#14202e", clothDark: "#060c14", hair: "#9fd8f2", auraA: "#38e1ff", auraB: "#14532d", accent: "#7dd3fc", style: "pirata", bonus: { damage: 17, hp: 70, defense: 6, crit: 0.08, speed: 12, dodge: 0.07, mana: 20 } },
 { id: "ninja-sombra", name: "Ninja da Sombra", desc: "Bandana, máscara e silêncio absoluto. Ninguém vê, ninguém ouve.", unlockLevel: 11, price: 1600, unlockText: "Mapa Ruínas Amaldiçoadas: derrote o Esqueleto 3x", reqMobId: "esqueleto", reqMobWins: 3, cloth: "#14141f", clothDark: "#06060c", hair: "#e8e4f5", auraA: "#7c3aed", auraB: "#14141f", accent: "#a855f7", style: "ninja", bonus: { damage: 20, hp: 55, defense: 5, crit: 0.15, speed: 24, dodge: 0.13, mana: 15 } },
 { id: "anjo-guerreiro", name: "Anjo Guerreiro", desc: "Auréola brilhante, cabelo dourado e luz que cega os mobs.", unlockLevel: 13, price: 2100, unlockText: "Nível 13", cloth: "#3d3410", clothDark: "#171203", hair: "#ffe9a8", auraA: "#fff3c4", auraB: "#ffc93c", accent: "#ffe9a8", style: "anjo", bonus: { damage: 22, hp: 110, defense: 10, crit: 0.07, speed: 10, dodge: 0.05, mana: 45 } },
 { id: "vampiro-lorde", name: "Lorde Vampiro", desc: "Colarinho alto, presas e charme de quem viveu mil anos.", unlockLevel: 14, price: 2300, unlockText: "Nível 14", cloth: "#1c0a1e", clothDark: "#0a040e", hair: "#e8e4f5", auraA: "#e11d48", auraB: "#4c0519", accent: "#ff5d8f", style: "vampiro", bonus: { damage: 25, hp: 85, defense: 7, crit: 0.16, speed: 18, dodge: 0.11, mana: 30 } },
 { id: "mecha-supremo", name: "Mecha Supremo X", desc: "Visor neon, antena de combate e armadura de robô gigante.", unlockLevel: 15, price: 2600, unlockText: "Nível 15", cloth: "#1a2436", clothDark: "#0a0f1c", hair: "#ff5d8f", auraA: "#ff5d8f", auraB: "#38e1ff", accent: "#ff5d8f", style: "mecha", bonus: { damage: 27, hp: 130, defense: 14, crit: 0.08, speed: 12, dodge: 0.06, mana: 35 } },
];
SKINS.push(...EXTRA_SKINS);
function skinUnlocked(state: GameState, skin: Skin): boolean {
 if (state.modUnlocked) return true;
 if (skin.reqDungeonId) return state.dungeonsDone.includes(skin.reqDungeonId);
 if (skin.reqMobId) return state.level >= skin.unlockLevel && (state.mobWins[skin.reqMobId] ?? 0) >= (skin.reqMobWins ?? 1);
 return state.level >= skin.unlockLevel;
}
function skinLockReason(state: GameState, skin: Skin): string {
 if (skin.reqDungeonId) return `Complete a dungeon para liberar`;
 if (skin.reqMobId) return `${skin.unlockText ?? ""} (${state.mobWins[skin.reqMobId] ?? 0}/${skin.reqMobWins ?? 1}) · nível ${skin.unlockLevel}+`;
 return `Bloqueada — nível ${skin.unlockLevel}`;
}

interface Dungeon { id: string; name: string; map: string; desc: string; mobId: string; unlockLevel: number; hpMult: number; dmgMult: number; skinRewardId: string; gold: number; daru: number; xp: number; }
const DUNGEONS: Dungeon[] = [
 { id: "caverna-slime", name: "Caverna do Rei Slime", map: "Floresta Sombria", desc: "Dungeon inicial: um Slime gigante guarda o tesouro.", mobId: "slime", unlockLevel: 2, hpMult: 6, dmgMult: 1.6, skinRewardId: "cacador", gold: 400, daru: 300, xp: 250 },
 { id: "templo-dourado", name: "Templo Dourado Amaldiçoado", map: "Ruínas Amaldiçoadas", desc: "O Esqueleto Guardião protege a armadura dourada.", mobId: "esqueleto", unlockLevel: 6, hpMult: 5, dmgMult: 1.7, skinRewardId: "cavaleiro-dourado", gold: 900, daru: 600, xp: 600 },
 { id: "neo-kyoto", name: "Neo-Kyoto Subterrânea", map: "Ruínas Amaldiçoadas", desc: "O Rei Demônio virou chefe de gangue cyberpunk.", mobId: "rei-demonio", unlockLevel: 10, hpMult: 4.5, dmgMult: 1.8, skinRewardId: "samurai-cyber", gold: 1600, daru: 1000, xp: 1100 },
 { id: "ceu-partido", name: "Céu Partido", map: "Covil dos Chefões", desc: "O Deus Caído espera no topo do céu quebrado.", mobId: "deus-caido", unlockLevel: 14, hpMult: 4, dmgMult: 1.9, skinRewardId: "anjo-caido", gold: 3000, daru: 1800, xp: 2000 },
];

interface Title { id: string; name: string; rarity: Rarity; desc: string; bonus: { damage: number; hp: number; defense: number; crit: number }; }
const TITLES: Title[] = [
 { id: "cacador-slimes", name: "Caçador de Slimes", rarity: "comum", desc: "Derrote o Slime Sombrio 3x", bonus: { damage: 2, hp: 15, defense: 0, crit: 0 } },
 { id: "colecionador", name: "Colecionador de Astrals", rarity: "raro", desc: "Tenha 4 astrals", bonus: { damage: 3, hp: 20, defense: 1, crit: 0.02 } },
 { id: "senhor-cidade", name: "Senhor da Cidade", rarity: "raro", desc: "Prefeitura nível 3", bonus: { damage: 2, hp: 40, defense: 3, crit: 0 } },
 { id: "matador-dragoes", name: "Matador de Dragões", rarity: "epico", desc: "Derrote o Dragão Negro 1x", bonus: { damage: 10, hp: 60, defense: 4, crit: 0.04 } },
 { id: "campeao-arena", name: "Campeão da Arena", rarity: "epico", desc: "Vença 5 lutas na Arena PvP", bonus: { damage: 8, hp: 50, defense: 3, crit: 0.06 } },
 { id: "cacador-worldboss", name: "Pesadelo do World Boss", rarity: "lendario", desc: "Derrote o World Boss 1x", bonus: { damage: 15, hp: 90, defense: 6, crit: 0.06 } },
 { id: "lenda-viva", name: "Lenda Viva", rarity: "lendario", desc: "Alcance o nível 20", bonus: { damage: 18, hp: 120, defense: 8, crit: 0.08 } },
 { id: "top1", name: "Top 1 do Hall da Fama", rarity: "lendario", desc: "Seja o nº 1 do Hall da Fama", bonus: { damage: 22, hp: 140, defense: 10, crit: 0.1 } },
 { id: "deus-supremo", name: "Deus Supremo", rarity: "lendario", desc: "Classe Deus + nível 10", bonus: { damage: 25, hp: 150, defense: 10, crit: 0.1 } },
 { id: "ssss-supremo", name: "SSSS Supremo", rarity: "supremo", desc: "Tenha uma peça SSSS Supremo (drop de chefão ou Painel MOD)", bonus: { damage: 60, hp: 400, defense: 25, crit: 0.2 } },
];
function fameScore(state: GameState) {
 return state.arenaPoints + state.wins * 15 + state.level * 60 + state.worldBossWins * 300 + state.dungeonsDone.length * 200;
}
const FAME_RIVALS = [
 { name: "Dante, o Caído", score: 3400 },
 { name: "Yuna Celestial", score: 2750 },
 { name: "Ragnar Negro", score: 2200 },
 { name: "Luna Arcana", score: 1750 },
 { name: "Kael Sombrio", score: 1400 },
];
function fameRank(state: GameState) {
 return 1 + FAME_RIVALS.filter((r) => r.score > fameScore(state)).length;
}
function titleUnlocked(state: GameState, t: Title): boolean {
 if (state.modUnlocked) return true;
 switch (t.id) {
  case "cacador-slimes": return (state.mobWins["slime"] ?? 0) >= 3;
  case "colecionador": return state.astrals.length >= 4;
  case "senhor-cidade": return state.buildings.prefeitura >= 3;
  case "matador-dragoes": return (state.mobWins["dragao"] ?? 0) >= 1;
  case "campeao-arena": return state.arenaWins >= 5;
  case "cacador-worldboss": return state.worldBossWins >= 1;
  case "lenda-viva": return state.level >= 20;
  case "top1": return fameRank(state) === 1;
  case "deus-supremo": return state.classId === "deus" && state.level >= 10;
  case "ssss-supremo": return state.owned.some((id) => id.includes("-ssss-"));
  default: return false;
 }
}
function titleOf(id: string | null): Title | null {
 return TITLES.find((t) => t.id === id) ?? null;
}

interface Mount { id: string; name: string; icon: string; rarity: Rarity; desc: string; price: number; currency: "coins" | "gold" | "honor"; unlockLevel: number; reqDungeonId?: string; color: string; bonus: { damage: number; hp: number; defense: number; crit: number; speed: number }; }
const MOUNTS: Mount[] = [
 { id: "skate-voador", name: "Skate Voador Neon", icon: "◆", rarity: "comum", desc: "Street style: voa deixando rastro roxo.", price: 300, currency: "coins", unlockLevel: 2, color: "#a855f7", bonus: { damage: 2, hp: 15, defense: 0, crit: 0, speed: 8 } },
 { id: "cavalo-fogo", name: "Cavalo de Fogo", icon: "◆", rarity: "raro", desc: "Crina de chamas negras.", price: 700, currency: "coins", unlockLevel: 4, color: "#ff7a3c", bonus: { damage: 5, hp: 35, defense: 1, crit: 0.01, speed: 10 } },
 { id: "lobo-celestial", name: "Lobo Celestial", icon: "◆", rarity: "raro", desc: "Lobo das estrelas, fiel e veloz.", price: 500, currency: "gold", unlockLevel: 5, color: "#38b6ff", bonus: { damage: 7, hp: 40, defense: 2, crit: 0.03, speed: 14 } },
 { id: "moto-futurista", name: "Moto Futurista", icon: "◆", rarity: "raro", desc: "Moto de neon que ronca como dragão.", price: 900, currency: "coins", unlockLevel: 6, color: "#ff5d8f", bonus: { damage: 6, hp: 30, defense: 1, crit: 0.03, speed: 18 } },
 { id: "unicornio-sombrio", name: "Unicórnio Sombrio", icon: "◆", rarity: "epico", desc: "Chifre de cristal negro, aura roxa.", price: 1000, currency: "gold", unlockLevel: 7, color: "#c084fc", bonus: { damage: 10, hp: 60, defense: 3, crit: 0.05, speed: 12 } },
 { id: "grifo", name: "Grifo Real", icon: "◆", rarity: "epico", desc: "Águia e leão numa fera só.", price: 120, currency: "honor", unlockLevel: 8, color: "#ffc93c", bonus: { damage: 12, hp: 70, defense: 4, crit: 0.04, speed: 14 } },
 { id: "tigre-branco", name: "Tigre Branco Divino", icon: "◆", rarity: "epico", desc: "Um dos quatro deuses guardiões.", price: 1500, currency: "gold", unlockLevel: 9, color: "#e8e4f5", bonus: { damage: 14, hp: 80, defense: 4, crit: 0.06, speed: 12 } },
 { id: "carro-esportivo", name: "Carro Esportivo V12", icon: "◆", rarity: "epico", desc: "Preto fosco, motor que assusta mob.", price: 2200, currency: "coins", unlockLevel: 9, color: "#ff4757", bonus: { damage: 10, hp: 90, defense: 6, crit: 0.03, speed: 20 } },
 { id: "serpente-marinha", name: "Serpente Marinha", icon: "◆", rarity: "epico", desc: "Surfa em ondas de energia dark.", price: 1800, currency: "gold", unlockLevel: 10, color: "#2dd4bf", bonus: { damage: 15, hp: 75, defense: 3, crit: 0.07, speed: 10 } },
 { id: "tanque", name: "Tanque de Guerra", icon: "◆", rarity: "epico", desc: "Blindado até os dentes. Defesa absurda.", price: 2600, currency: "coins", unlockLevel: 10, color: "#84cc16", bonus: { damage: 12, hp: 160, defense: 14, crit: 0, speed: 2 } },
 { id: "fenix", name: "Fênix Negra", icon: "◆", rarity: "lendario", desc: "Renasce das cinzas em chamas roxas.", price: 0, currency: "gold", unlockLevel: 6, reqDungeonId: "templo-dourado", color: "#ff5a3c", bonus: { damage: 20, hp: 110, defense: 6, crit: 0.08, speed: 16 } },
 { id: "dragao-divino", name: "Dragão Divino", icon: "◆", rarity: "lendario", desc: "O dragão dos deuses, só obedece ao Nayton.", price: 4000, currency: "gold", unlockLevel: 12, color: "#ffc93c", bonus: { damage: 28, hp: 150, defense: 8, crit: 0.1, speed: 14 } },
 { id: "mecha-mount", name: "Mecha Gigante", icon: "◆", rarity: "lendario", desc: "Robô de guerra pilotável estilo anime.", price: 0, currency: "gold", unlockLevel: 10, reqDungeonId: "neo-kyoto", color: "#38e1ff", bonus: { damage: 26, hp: 180, defense: 12, crit: 0.06, speed: 8 } },
 { id: "carro-voador", name: "Carro Voador", icon: "◆", rarity: "lendario", desc: "Do futuro direto pra sua garagem.", price: 5000, currency: "coins", unlockLevel: 13, color: "#7dd3fc", bonus: { damage: 18, hp: 120, defense: 8, crit: 0.06, speed: 26 } },
 { id: "nave", name: "Nave Estelar", icon: "◆", rarity: "lendario", desc: "Uma nave inteira só pra você, Deus.", price: 300, currency: "honor", unlockLevel: 15, color: "#c084fc", bonus: { damage: 32, hp: 200, defense: 10, crit: 0.12, speed: 22 } },
 { id: "dragao-gelo", name: "Dragão de Gelo Glacial", icon: "◆", rarity: "lendario", desc: "Cristais de gelo nas costas, sopro que congela o campo.", price: 3600, currency: "gold", unlockLevel: 11, color: "#38b6ff", bonus: { damage: 24, hp: 130, defense: 10, crit: 0.07, speed: 12 } },
 { id: "dragao-tempestade", name: "Dragão da Tempestade", icon: "◆", rarity: "lendario", desc: "Barbatanas de raio violeta, trovão a cada batida de asa.", price: 3800, currency: "gold", unlockLevel: 12, color: "#a855f7", bonus: { damage: 27, hp: 140, defense: 7, crit: 0.11, speed: 16 } },
 { id: "muscle-v8", name: "Muscle V8 Dourado", icon: "◆", rarity: "epico", desc: "Capô gigante, ronco de trovão, escapamento cromado.", price: 2400, currency: "coins", unlockLevel: 9, color: "#ffb020", bonus: { damage: 13, hp: 100, defense: 5, crit: 0.04, speed: 18 } },
 { id: "conversivel-neon", name: "Conversível Neon Rosa", icon: "◆", rarity: "epico", desc: "Capota aberta: você dirige com a capa voando.", price: 2600, currency: "coins", unlockLevel: 10, color: "#ff5d8f", bonus: { damage: 12, hp: 95, defense: 4, crit: 0.06, speed: 21 } },
 { id: "hipercarro-neon", name: "Hipercarro Neon Ciano", icon: "◆", rarity: "lendario", desc: "Aerofólio gigante e neon ciano cortando a noite.", price: 4600, currency: "coins", unlockLevel: 12, color: "#38e1ff", bonus: { damage: 20, hp: 115, defense: 6, crit: 0.09, speed: 25 } },
 { id: "ciclope-gigante", name: "Ciclope Gigante", icon: "◆", rarity: "lendario", desc: "Um olho só, clava de pedra — você monta no ombro dele.", price: 4200, currency: "gold", unlockLevel: 13, color: "#ffb020", bonus: { damage: 30, hp: 220, defense: 14, crit: 0.05, speed: 7 } },
 { id: "fera-mutante", name: "Fera Mutante Garra-X", icon: "◆", rarity: "lendario", desc: "Braço extra, garras enormes e veias de energia roxa.", price: 4400, currency: "gold", unlockLevel: 14, color: "#c084fc", bonus: { damage: 34, hp: 190, defense: 9, crit: 0.13, speed: 13 } },
 { id: "sapo-gigante", name: "Sapo Gigante Invocado", icon: "◆", rarity: "epico", desc: "Invocação ninja: bandana, colete e língua que pega mob de longe. Pula por cima de tudo!", price: 1400, currency: "gold", unlockLevel: 5, color: "#a3e635", bonus: { damage: 13, hp: 95, defense: 5, crit: 0.05, speed: 14 } },
 { id: "sapo-dourado", name: "Sapo Rei Dourado", icon: "◆", rarity: "lendario", desc: "O rei dos sapos com coroa de ouro. Salto real que treme o chão.", price: 4200, currency: "gold", unlockLevel: 12, color: "#ffc93c", bonus: { damage: 26, hp: 180, defense: 11, crit: 0.08, speed: 15 } },
 { id: "raposa-nove-caudas", name: "Raposa de Nove Caudas", icon: "◆", rarity: "lendario", desc: "Nove caudas de chakra laranja e olhos vermelhos. Poder de bijuu!", price: 4800, currency: "gold", unlockLevel: 13, color: "#ff7a1a", bonus: { damage: 36, hp: 175, defense: 8, crit: 0.14, speed: 18 } },
 { id: "nuvem-voadora", name: "Nuvem Voadora Dourada", icon: "◆", rarity: "epico", desc: "Você voa em pé na nuvem dourada, deixando rastro de vento.", price: 1800, currency: "coins", unlockLevel: 6, color: "#ffc93c", bonus: { damage: 9, hp: 60, defense: 3, crit: 0.05, speed: 24 } },
 { id: "tapete-voador", name: "Tapete Voador Real", icon: "◆", rarity: "raro", desc: "Tapete mágico bordado a ouro que ondula no ar.", price: 1100, currency: "coins", unlockLevel: 4, color: "#ff5d8f", bonus: { damage: 6, hp: 45, defense: 2, crit: 0.04, speed: 19 } },
 { id: "espada-voadora", name: "Espada Gigante Voadora", icon: "◆", rarity: "lendario", desc: "Você surfa em pé numa espada gigante de energia ciano.", price: 4000, currency: "gold", unlockLevel: 11, color: "#38e1ff", bonus: { damage: 24, hp: 105, defense: 6, crit: 0.12, speed: 23 } },
 { id: "trex", name: "T-Rex Ancestral", icon: "◆", rarity: "lendario", desc: "Dinossauro de verdade: mandíbula gigante e pisada que treme a arena.", price: 4500, currency: "gold", unlockLevel: 12, color: "#84cc16", bonus: { damage: 32, hp: 210, defense: 12, crit: 0.07, speed: 10 } },
 { id: "aguia-gigante", name: "Águia Gigante Real", icon: "◆", rarity: "epico", desc: "Asas enormes, bico dourado e garras que carregam mob.", price: 2000, currency: "gold", unlockLevel: 8, color: "#ffb020", bonus: { damage: 16, hp: 85, defense: 4, crit: 0.09, speed: 20 } },
 { id: "morcego-gigante", name: "Morcego Gigante do Abismo", icon: "◆", rarity: "epico", desc: "Asas de membrana roxa e presas. Terror da noite.", price: 1900, currency: "gold", unlockLevel: 8, color: "#a855f7", bonus: { damage: 17, hp: 80, defense: 4, crit: 0.1, speed: 19 } },
 { id: "tartaruga-ilha", name: "Tartaruga Ilha", icon: "◆", rarity: "lendario", desc: "Uma ilha inteira nas costas: árvore, cristal e defesa absurda.", price: 3800, currency: "gold", unlockLevel: 10, color: "#4ade80", bonus: { damage: 14, hp: 260, defense: 18, crit: 0.03, speed: 5 } },
 { id: "monster-truck", name: "Monster Truck V8", icon: "◆", rarity: "epico", desc: "Rodas gigantes com cravos que passam por cima de qualquer mob.", price: 2800, currency: "coins", unlockLevel: 9, color: "#ff4757", bonus: { damage: 15, hp: 140, defense: 9, crit: 0.04, speed: 15 } },
 { id: "helicoptero", name: "Helicóptero de Guerra", icon: "◆", rarity: "lendario", desc: "Rotor girando, você pilota de cima vendo tudo.", price: 5200, currency: "coins", unlockLevel: 13, color: "#38b6ff", bonus: { damage: 22, hp: 130, defense: 8, crit: 0.08, speed: 26 } },
 { id: "foguete", name: "Foguete Espacial", icon: "◆", rarity: "lendario", desc: "Você monta no foguete com chama saindo atrás. Direto pras estrelas!", price: 6000, currency: "coins", unlockLevel: 14, color: "#ff5a00", bonus: { damage: 28, hp: 150, defense: 7, crit: 0.1, speed: 30 } },
];
function mountOf(id: string | null): Mount | null {
 return MOUNTS.find((m) => m.id === id) ?? null;
}


/* ===== Sistemas Wartune: ferreiro, talentos, runas, guardiões, campanha ===== */

/* ===== Skills nomeadas por classe (menu interativo estilo jogo moderno) ===== */
interface ClassSkill {
 id: string; name: string; icon: string; element: "fogo" | "gelo" | "raio" | "sombra" | "luz";
 mana: number; cooldown: number; mult: number; hits: number; unlock: number; desc: string; pose: Pose;
}
const ELEMENT_COLOR: Record<ClassSkill["element"], string> = {
 fogo: "#ff7a1a", gelo: "#38b6ff", raio: "#a855f7", sombra: "#7c3aed", luz: "#ffc93c",
};
const ELEMENT_LABEL: Record<ClassSkill["element"], string> = {
 fogo: "Fogo", gelo: "Gelo", raio: "Raio", sombra: "Sombra", luz: "Luz",
};
const CLASS_SKILLS: Record<ClassId, ClassSkill[]> = {
 guerreiro: [
  { id: "corte-crescente", name: "Corte Crescente", icon: "◠", element: "fogo", mana: 16, cooldown: 1, mult: 1.7, hits: 1, unlock: 1, desc: "Arco de chamas que rasga a frente do campo.", pose: "attack" },
  { id: "impacto-sismico", name: "Impacto Sísmico", icon: "✸", element: "fogo", mana: 26, cooldown: 2, mult: 2.2, hits: 1, unlock: 3, desc: "A espada crava no chão e o solo explode sob o inimigo.", pose: "attack" },
  { id: "danca-laminas", name: "Dança das Lâminas", icon: "✦", element: "raio", mana: 34, cooldown: 3, mult: 0.95, hits: 3, unlock: 6, desc: "Três cortes giratórios tão rápidos que faíscam.", pose: "attack" },
  { id: "golpe-brutal", name: "Golpe Brutal", icon: "♜", element: "fogo", mana: 44, cooldown: 4, mult: 3.4, hits: 1, unlock: 10, desc: "Supremo do Guerreiro: um golpe que parte armadura e osso.", pose: "cast" },
 ],
 mago: [
  { id: "lanca-gelo", name: "Lança de Gelo", icon: "❄", element: "gelo", mana: 16, cooldown: 1, mult: 1.8, hits: 1, unlock: 1, desc: "Estaca glacial conjurada que perfura o alvo.", pose: "cast" },
  { id: "bola-fogo", name: "Bola de Fogo", icon: "●", element: "fogo", mana: 26, cooldown: 2, mult: 2.4, hits: 1, unlock: 3, desc: "Esfera de chamas que explode no impacto.", pose: "cast" },
  { id: "tempestade-arcana", name: "Tempestade Arcana", icon: "ϟ", element: "raio", mana: 36, cooldown: 3, mult: 1.05, hits: 3, unlock: 6, desc: "Três raios arcanos caem em sequência sobre o inimigo.", pose: "cast" },
  { id: "zero-absoluto", name: "Zero Absoluto", icon: "✧", element: "gelo", mana: 48, cooldown: 4, mult: 3.8, hits: 1, unlock: 10, desc: "Supremo do Mago: congela até o ar ao redor do alvo.", pose: "cast" },
 ],
 arqueiro: [
  { id: "flecha-perfurante", name: "Flecha Perfurante", icon: "➶", element: "raio", mana: 15, cooldown: 1, mult: 1.7, hits: 1, unlock: 1, desc: "Tiro carregado que atravessa a defesa inimiga.", pose: "attack" },
  { id: "trovao-remanescente", name: "Trovão Remanescente", icon: "ϟ", element: "raio", mana: 27, cooldown: 2, mult: 2.3, hits: 1, unlock: 3, desc: "A flecha deixa um rastro de trovão que detona depois do impacto.", pose: "cast" },
  { id: "chuva-flechas", name: "Chuva de Flechas", icon: "☂", element: "gelo", mana: 34, cooldown: 3, mult: 0.95, hits: 3, unlock: 6, desc: "Três flechas caem do céu em sequência.", pose: "cast" },
  { id: "flecha-julgamento", name: "Flecha do Julgamento", icon: "✦", element: "luz", mana: 46, cooldown: 4, mult: 3.6, hits: 1, unlock: 10, desc: "Supremo do Arqueiro: uma flecha de luz que nunca erra.", pose: "cast" },
 ],
 assassino: [
  { id: "corte-sombrio", name: "Corte Sombrio", icon: "☾", element: "sombra", mana: 15, cooldown: 1, mult: 1.8, hits: 1, unlock: 1, desc: "Adaga envolta em sombra corta sem fazer som.", pose: "attack" },
  { id: "passo-fantasma", name: "Passo Fantasma", icon: "≋", element: "sombra", mana: 26, cooldown: 2, mult: 2.2, hits: 1, unlock: 3, desc: "Some e reaparece atrás do alvo já golpeando.", pose: "attack" },
  { id: "danca-adagas", name: "Dança das Adagas", icon: "✕", element: "raio", mana: 34, cooldown: 3, mult: 0.85, hits: 4, unlock: 6, desc: "Quatro cortes relâmpago em volta do inimigo.", pose: "attack" },
  { id: "ataque-furtivo", name: "Ataque Furtivo", icon: "♞", element: "sombra", mana: 44, cooldown: 4, mult: 3.4, hits: 1, unlock: 10, desc: "Supremo do Assassino: crítico garantido das trevas.", pose: "cast" },
 ],
 deus: [
  { id: "punho-celestial", name: "Punho Celestial", icon: "✊", element: "luz", mana: 16, cooldown: 1, mult: 1.9, hits: 1, unlock: 1, desc: "Punho de luz divina desce sobre o inimigo.", pose: "attack" },
  { id: "trovao-divino", name: "Trovão Divino", icon: "ϟ", element: "raio", mana: 28, cooldown: 2, mult: 2.5, hits: 1, unlock: 3, desc: "O céu responde: um trovão direto na cabeça do alvo.", pose: "cast" },
  { id: "chuva-meteoros", name: "Chuva de Meteoros", icon: "☄", element: "fogo", mana: 38, cooldown: 3, mult: 1.15, hits: 3, unlock: 6, desc: "Três meteoros em chamas caem em sequência.", pose: "cast" },
  { id: "juizo-divino", name: "Juízo Divino", icon: "✦", element: "luz", mana: 50, cooldown: 4, mult: 4.2, hits: 1, unlock: 10, desc: "Supremo de Deus: luz do céu que apaga qualquer mob.", pose: "cast" },
 ],
};

interface GemDef { id: string; name: string; stat: "damage" | "defense" | "hp" | "crit"; value: number; price: number; color: string }
const GEMS: GemDef[] = [
  { id: "rubi", name: "Rubi de Guerra", stat: "damage", value: 6, price: 180, color: "#e11d48" },
  { id: "safira", name: "Safira da Muralha", stat: "defense", value: 4, price: 180, color: "#2563eb" },
  { id: "esmeralda", name: "Esmeralda Vital", stat: "hp", value: 45, price: 180, color: "#059669" },
  { id: "topazio", name: "Topázio do Caçador", stat: "crit", value: 0.03, price: 260, color: "#d97706" },
  { id: "ametista", name: "Ametista do Abismo", stat: "damage", value: 12, price: 520, color: "#9333ea" },
];
const gemOf = (id: string) => GEMS.find((g) => g.id === id) ?? GEMS[0]!;
interface TalentDef { id: string; name: string; branch: string; desc: string; max: number }
const TALENTS: TalentDef[] = [
  { id: "furia", name: "Fúria Ancestral", branch: "Guerra", desc: "+4 de ataque por ponto", max: 10 },
  { id: "baluarte", name: "Baluarte de Obsidiana", branch: "Guerra", desc: "+3 de defesa por ponto", max: 10 },
  { id: "vitalidade", name: "Sangue dos Antigos", branch: "Sobrevivência", desc: "+40 de vida por ponto", max: 10 },
  { id: "precisao", name: "Olho do Julgamento", branch: "Precisão", desc: "+1,5% de crítico por ponto", max: 10 },
  { id: "celeridade", name: "Passo Fantasma", branch: "Precisão", desc: "+3 de velocidade e +1% de esquiva por ponto", max: 10 },
];
interface SkillDef { id: string; name: string; desc: string; max: number }
const SKILL_TREE: SkillDef[] = [
  { id: "golpe", name: "Golpe Primário", desc: "+6% de dano do ataque básico por nível", max: 10 },
  { id: "especial", name: "Técnica Suprema", desc: "+8% de dano da habilidade especial por nível", max: 10 },
  { id: "qte", name: "Instinto de Batalha", desc: "QTE perfeito rende +10% a mais por nível", max: 5 },
  { id: "furia-rage", name: "Fúria Acumulada", desc: "+4 de mana ao atacar por nível", max: 5 },
];
interface RuneDef { id: string; name: string; desc: string; price: number; damage: number; hp: number; defense: number; crit: number; color: string }
const RUNES: RuneDef[] = [
  { id: "runa-guerra", name: "Runa da Guerra", desc: "Gravada em sangue de titã.", price: 400, damage: 10, hp: 0, defense: 0, crit: 0.02, color: "#e11d48" },
  { id: "runa-guardiao", name: "Runa do Guardião", desc: "O escudo dos reis caídos.", price: 400, damage: 0, hp: 80, defense: 6, crit: 0, color: "#38b6ff" },
  { id: "runa-vazio", name: "Runa do Vazio", desc: "Sussurra nomes proibidos.", price: 900, damage: 18, hp: 40, defense: 2, crit: 0.05, color: "#a855f7" },
  { id: "runa-deus", name: "Runa do Criador", desc: "Só o Modo Deus a desperta.", price: 2000, damage: 30, hp: 120, defense: 8, crit: 0.08, color: "#ffc93c" },
];
const runeOf = (id: string) => RUNES.find((r) => r.id === id) ?? RUNES[0]!;
interface Guardian { id: string; name: string; desc: string; damage: number; hp: number; price: number; currency: "gold" | "honor" | "kyanite"; color: string; hair: string }
const GUARDIANS: Guardian[] = [
  { id: "sentinela", name: "Sentinela de Obsidiana", desc: "Cavaleiro espectral jurado à Capital Sombria.", damage: 10, hp: 60, price: 0, currency: "gold", color: "#7c3aed", hair: "#1c1033" },
  { id: "valquiria", name: "Valquíria Prateada", desc: "Coleta as almas dos chefões derrotados.", damage: 18, hp: 90, price: 1200, currency: "gold", color: "#c0c8e8", hair: "#e8ecf7" },
  { id: "ceifador", name: "Ceifador do Eclipse", desc: "A foice que corta a luz da lua.", damage: 28, hp: 110, price: 220, currency: "honor", color: "#e11d48", hair: "#0a0618" },
  { id: "serafim", name: "Serafim Caído", desc: "Seis asas negras, julgamento final.", damage: 42, hp: 180, price: 1500, currency: "kyanite", color: "#ffc93c", hair: "#f5e9c8" },
];
const guardianOf = (id: string) => GUARDIANS.find((g) => g.id === id) ?? GUARDIANS[0]!;
const MOUNT_CATEGORIES: { id: string; name: string; ids: string[] }[] = [
  { id: "invocacao", name: "Invocações", ids: ["sapo-gigante", "sapo-dourado", "raposa-nove-caudas", "nuvem-voadora", "tapete-voador", "espada-voadora"] },
  { id: "feras", name: "Feras", ids: ["cavalo-fogo", "lobo-celestial", "unicornio-sombrio", "grifo", "tigre-branco", "trex", "aguia-gigante", "morcego-gigante", "tartaruga-ilha", "serpente-marinha"] },
  { id: "lendarias", name: "Lendárias", ids: ["fenix", "dragao-divino", "dragao-gelo", "dragao-tempestade", "ciclope-gigante", "fera-mutante"] },
  { id: "veiculos", name: "Veículos", ids: ["skate-voador", "moto-futurista", "carro-esportivo", "muscle-v8", "conversivel-neon", "hipercarro-neon", "monster-truck", "tanque"] },
  { id: "tech", name: "Tech & Espaço", ids: ["mecha-mount", "carro-voador", "helicoptero", "foguete", "nave"] },
];
function skinGrade(skin: Skin): string {
  if (skin.id === "supremo" || skin.id === "anjo-caido") return "S";
  if (skin.bonus.damage >= 18) return "S";
  if (skin.bonus.damage >= 12) return "A";
  if (skin.bonus.damage >= 6) return "B";
  return "C";
}
const CAMPAIGN_REGIONS = ["Floresta Sombria", "Ruínas Amaldiçoadas", "Covil dos Chefões", "Reino Sombrio — Capital"];
function campaignNode(stage: number) {
  const region = CAMPAIGN_REGIONS[Math.min(CAMPAIGN_REGIONS.length - 1, Math.floor((stage - 1) / 8))]!;
  const step = ((stage - 1) % 8) + 1;
  const boss = step === 8;
  const mob = MOBS[Math.min(MOBS.length - 1, Math.floor((stage - 1) / 3) + (boss ? 2 : 0))]!;
  return { region, step, boss, mob };
}

const RARITY_LABEL: Record<Rarity, string> = { comum: "Comum", raro: "Raro", epico: "Épico", lendario: "Lendário", supremo: "SSSS Supremo" };
const RARITY_COLOR: Record<Rarity, string> = { comum: "#b8bdd6", raro: "#38b6ff", epico: "#c05cff", lendario: "#ffc93c", supremo: "#ff2ea6" };
const SLOT_LABEL: Record<Slot, string> = { weapon: "Arma", armor: "Armadura", accessory: "Colar", helmet: "Capacete", boots: "Botas", ring: "Anel", wings: "Asas" };
const SLOT_ICON: Record<Slot, string> = { weapon: "†", armor: "⛨", accessory: "◈", helmet: "♜", boots: "♞", ring: "○", wings: "✦" };

/* ===== Equipamento visível: cor/forma por classe e raridade, sets e FC ===== */
function shadeHex(hex: string, amt: number): string {
 const n = hex.replace("#", "");
 const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
 const r = Math.max(0, Math.min(255, (num >> 16) + amt));
 const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
 const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
 return `rgb(${r},${g},${b})`;
}
const RARITY_TIER: Record<Rarity, number> = { comum: 0, raro: 1, epico: 2, lendario: 3, supremo: 4 };
const GEAR_LOOK: Record<ClassId, { armor: string[]; weapon: string[]; sets: string[] }> = {
 guerreiro: { armor: ["#6a5a44", "#3a3f52", "#7a2436", "#8a6a10"], weapon: ["#b8bdd6", "#38b6ff", "#ff4757", "#ffc93c"], sets: ["Set do Recruta", "Set do Ferro Negro", "Set do Cavaleiro Caído", "Set do Titã", "Set SSSS Supremo"] },
 mago: { armor: ["#3a2a6e", "#16405e", "#341a66", "#4a3a8f"], weapon: ["#a78bfa", "#38e1ff", "#c05cff", "#ffe9a8"], sets: ["Set do Aprendiz", "Set do Cristal", "Set do Vazio", "Set do Cosmos", "Set SSSS Supremo"] },
 arqueiro: { armor: ["#3d4a2a", "#1e4a3a", "#2a3a6e", "#6e5a1a"], weapon: ["#a3e635", "#38e1ff", "#c05cff", "#ffc93c"], sets: ["Set do Caçador", "Set Élfico", "Set do Falcão", "Set do Vento Eterno", "Set SSSS Supremo"] },
 assassino: { armor: ["#2a2a38", "#241a3d", "#33102a", "#12082a"], weapon: ["#b8bdd6", "#7c3aed", "#ff2244", "#c084fc"], sets: ["Set Furtivo", "Set da Noite", "Set da Sombra", "Set do Abismo", "Set SSSS Supremo"] },
 deus: { armor: ["#5e5240", "#4a5a7a", "#6e4a10", "#8a6a10"], weapon: ["#ffe9a8", "#38e1ff", "#c05cff", "#ffc93c"], sets: ["Set Sagrado", "Set Celestial", "Set do Juízo", "Set do Criador", "Set SSSS Supremo"] },
};
const SET_SLOTS: Slot[] = ["weapon", "armor", "helmet", "boots", "ring", "wings"];
interface SetInfo { classId: ClassId; tier: number; pieces: number; name: string; rarity: Rarity }
function setInfoOf(equipment: GameState["equipment"]): SetInfo | null {
 const counts = new Map<string, SetInfo>();
 for (const slot of SET_SLOTS) {
  const item = itemOf(equipment[slot]);
  if (!item) continue;
  const tier = RARITY_TIER[item.rarity];
  const key = `${item.classId}-${tier}`;
  const cur = counts.get(key) ?? { classId: item.classId, tier, pieces: 0, name: GEAR_LOOK[item.classId].sets[tier]!, rarity: item.rarity };
  cur.pieces += 1;
  counts.set(key, cur);
 }
 let best: SetInfo | null = null;
 for (const info of counts.values()) {
  if (!best || info.pieces > best.pieces || (info.pieces === best.pieces && info.tier > best.tier)) best = info;
 }
 return best && best.pieces >= 2 ? best : null;
}
function setBonusOf(info: SetInfo | null): { damage: number; hp: number; defense: number; crit: number } {
 if (!info) return { damage: 0, hp: 0, defense: 0, crit: 0 };
 const mult = [1, 1.4, 1.9, 2.6, 3.8][info.tier]!;
 let damage = 0, hp = 0, defense = 0, crit = 0;
 if (info.pieces >= 2) { damage += 8; hp += 40; }
 if (info.pieces >= 4) { damage += 14; defense += 8; crit += 0.03; }
 if (info.pieces >= 6) { damage += 22; defense += 14; hp += 120; crit += 0.05; }
 return { damage: Math.round(damage * mult), hp: Math.round(hp * mult), defense: Math.round(defense * mult), crit: Math.round(crit * mult * 1000) / 1000 };
}
function gearVisualOf(state: GameState): GearVisual {
 const weapon = itemOf(state.equipment.weapon);
 const armor = itemOf(state.equipment.armor);
 const helmet = itemOf(state.equipment.helmet);
 const wings = itemOf(state.equipment.wings);
 const cls = state.classId ?? "deus";
 const wTier = weapon ? Math.min(3, RARITY_TIER[weapon.rarity]) : 0;
 const aTier = armor ? Math.min(3, RARITY_TIER[armor.rarity]) : 0;
 const set = setInfoOf(state.equipment);
 return {
  weaponTier: wTier,
  weaponColor: GEAR_LOOK[weapon?.classId ?? cls].weapon[wTier]!,
  armorTier: aTier,
  armorColor: GEAR_LOOK[armor?.classId ?? cls].armor[aTier]!,
  helmetTier: helmet ? (helmet.rarity === "lendario" || helmet.rarity === "supremo" ? 1 : 0) : -1,
  wingsTier: wings ? (wings.rarity === "lendario" || wings.rarity === "supremo" ? 1 : 0) : -1,
  setTier: set?.pieces ?? 0,
  weaponStyle: weapon?.style,
  armorStyle: armor?.style,
  wingsStyle: wings?.style,
  wingsColor: wings?.color,
 };
}
/** Paleta do corpo: armadura manda na roupa, skin manda no cabelo, acessório e cor de destaque. */
function gearPaletteOf(state: GameState, skin: Skin): Palette {
 const gear = gearVisualOf(state);
 return {
  cloth: gear.armorColor,
  clothDark: shadeHex(gear.armorColor, -52),
  hair: skin.hair,
  accent: skin.accent,
  aura: gear.weaponColor,
  style: skin.style,
 };
}
const CLASS_EPITHET: Record<ClassId, string> = {
 guerreiro: "Muralha da Capital", mago: "Olho do Vazio", arqueiro: "Flecha do Vento",
 assassino: "Sombra da Capital", deus: "O Deus do Nero Online",
};
/** Título sobre a cabeça: o equipado (com cor da raridade) ou o epíteto da classe. */
function heroTitleOf(state: GameState): { text: string; color: string; equipped: boolean } {
 const title = titleOf(state.titleId);
 if (title) return { text: title.name, color: RARITY_COLOR[title.rarity], equipped: true };
 const cls = CLASSES.find((c) => c.id === state.classId) ?? CLASSES[4]!;
 return { text: CLASS_EPITHET[cls.id], color: cls.id === "deus" ? "#ffc93c" : "#c4b5fd", equipped: false };
}

/** Ícone desenhado do item: forma da arma/peça por classe, cor e brilho da raridade. */
function ItemIcon({ item, size = 44 }: { item: ItemDef; size?: number }) {
 const tier = Math.min(3, RARITY_TIER[item.rarity]);
 const look = GEAR_LOOK[item.classId];
 const wc = look.weapon[tier]!;
 const ac = look.armor[tier]!;
 const rc = RARITY_COLOR[item.rarity];
 const metal = tier >= 3 ? "#ffe9a8" : tier === 2 ? "#e9d5ff" : tier === 1 ? "#bfefff" : "#c8cede";
 const gid = `${item.id}-g`;
 return (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" style={{ filter: `drop-shadow(0 0 ${3 + tier * 3}px ${rc})` }}>
   <defs>
    <linearGradient id={gid} x1="0" y1="1" x2="1" y2="0">
     <stop offset="0" stopColor={shadeHex(ac, -30)} />
     <stop offset="0.55" stopColor={metal} />
     <stop offset="1" stopColor={wc} />
    </linearGradient>
   </defs>
   {tier >= 2 && <circle cx="32" cy="32" r="27" fill="none" stroke={rc} strokeWidth="1.6" strokeDasharray="5 6" opacity="0.85" />}
   {item.slot === "weapon" && item.style === "katana" && (
    <g>
     <path d="M14 52 Q36 30 54 8" stroke={`url(#${gid})`} strokeWidth="6" fill="none" strokeLinecap="round" />
     <path d="M14 52 Q36 30 54 8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.8" />
     <circle cx="15" cy="51" r="6" fill="#1c130a" stroke="#c9a227" strokeWidth="2" />
     <path d="M12 54 L6 60" stroke="#241a30" strokeWidth="5.4" strokeLinecap="round" />
     <circle cx="5" cy="61" r="3.6" fill={wc} />
    </g>
   )}
   {item.slot === "weapon" && item.style === "foice" && (
    <g>
     <path d="M20 60 L44 16" stroke="#1a1226" strokeWidth="5.4" strokeLinecap="round" />
     <path d="M44 16 Q62 14 60 34 Q50 24 40 26 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />
     <circle cx="44" cy="16" r="4.6" fill={wc} stroke="#fff" strokeWidth="1.3" />
    </g>
   )}
   {item.slot === "weapon" && (item.style === "machado" || item.style === "martelo") && (
    <g>
     <path d="M22 60 L42 20" stroke="#3d2a16" strokeWidth="5.6" strokeLinecap="round" />
     {item.style === "machado"
      ? <path d="M42 8 Q62 16 56 36 Q44 28 36 30 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />
      : <rect x="28" y="6" width="30" height="20" rx="4" transform="rotate(24 43 16)" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />}
     <circle cx="43" cy="17" r="4.4" fill={wc} stroke="#fff" strokeWidth="1.3" />
    </g>
   )}
   {item.slot === "weapon" && item.style === "lanca" && (
    <g>
     <path d="M14 58 L46 18" stroke="#2c1c40" strokeWidth="5" strokeLinecap="round" />
     <path d="M42 22 L58 4 L56 26 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />
     <circle cx="44" cy="20" r="4.4" fill={wc} />
    </g>
   )}
   {item.slot === "weapon" && (item.style === "garras" || item.style === "kunai") && (
    <g>
     {[0, 1, 2].map((i) => (
      <path key={i} d={`M${18 + i * 13} 54 L${30 + i * 13} ${10 + Math.abs(i - 1) * 8} L${36 + i * 13} 54 Z`} fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.6" />
     ))}
     <rect x="14" y="52" width="40" height="8" rx="3" fill="#241a30" stroke="#c9a227" strokeWidth="1.8" />
    </g>
   )}
   {item.slot === "weapon" && item.style === "besta" && (
    <g>
     <path d="M10 38 L50 30" stroke="#2c1c40" strokeWidth="7" strokeLinecap="round" />
     <path d="M44 8 Q62 30 44 54" stroke="#3d2a16" strokeWidth="5.4" fill="none" strokeLinecap="round" />
     <path d="M44 8 L34 31 L44 54" stroke="#e8ecf7" strokeWidth="1.8" fill="none" />
     <path d="M30 31 L58 31" stroke="#d8c9a3" strokeWidth="3.2" strokeLinecap="round" />
     <path d="M58 25 L64 31 L58 37 Z" fill={wc} />
    </g>
   )}
   {item.slot === "weapon" && (item.style === "orbe" || item.style === "cristal" || item.style === "livro") && (
    <g>
     <path d="M32 60 L32 30" stroke="#2c1c40" strokeWidth="5" strokeLinecap="round" />
     {item.style === "livro" ? (
      <g>
       <path d="M12 14 Q22 8 32 14 L32 34 Q22 28 12 34 Z" fill="#e8e2d2" stroke="#7a6a4a" strokeWidth="1.8" />
       <path d="M52 14 Q42 8 32 14 L32 34 Q42 28 52 34 Z" fill="#d8cdb2" stroke="#7a6a4a" strokeWidth="1.8" />
       <circle cx="32" cy="20" r="4.6" fill={wc} />
      </g>
     ) : item.style === "cristal" ? (
      <path d="M32 2 L44 20 L38 38 L26 38 L20 20 Z" fill={`url(#${gid})`} stroke="#fff" strokeWidth="1.6" />
     ) : (
      <g>
       <circle cx="32" cy="19" r="14" fill={wc} opacity="0.4" />
       <circle cx="32" cy="19" r="10" fill={`url(#${gid})`} stroke="#fff" strokeWidth="1.6" />
       <ellipse cx="32" cy="19" rx="19" ry="7" fill="none" stroke="#fff" strokeWidth="1.8" transform="rotate(-18 32 19)" />
      </g>
     )}
    </g>
   )}
   {item.slot === "weapon" && !["katana","foice","machado","martelo","lanca","garras","kunai","besta","orbe","cristal","livro"].includes(item.style ?? "") && item.classId === "mago" && (
    <g>
     <path d="M32 60 L32 24" stroke="#3d2a16" strokeWidth="5" strokeLinecap="round" />
     <path d="M32 60 L32 24" stroke={wc} strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
     <path d="M22 26 Q32 12 42 26 M24 30 Q32 20 40 30" stroke={metal} strokeWidth="3.4" fill="none" strokeLinecap="round" />
     <circle cx="32" cy="17" r="10.5" fill={wc} opacity="0.35" />
     <circle cx="32" cy="17" r="7" fill={`url(#${gid})`} stroke="#fff" strokeWidth="1.6" />
     <circle cx="29.4" cy="14.4" r="2.2" fill="#fff" />
    </g>
   )}
   {item.slot === "weapon" && !["katana","foice","machado","martelo","lanca","garras","kunai","besta","orbe","cristal","livro"].includes(item.style ?? "") && item.classId === "arqueiro" && (
    <g>
     <path d="M20 6 Q46 32 20 58" stroke="#3d2a16" strokeWidth="5.4" fill="none" strokeLinecap="round" />
     <path d="M20 6 Q46 32 20 58" stroke={wc} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.85" />
     <path d="M20 6 L20 58" stroke="#e8ecf7" strokeWidth="1.8" />
     <path d="M14 32 L52 32" stroke="#d8c9a3" strokeWidth="3.2" strokeLinecap="round" />
     <path d="M52 26 L62 32 L52 38 Z" fill={wc} stroke="#fff" strokeWidth="1.2" />
     <path d="M14 32 L6 25 M14 32 L6 39" stroke={wc} strokeWidth="3.4" strokeLinecap="round" />
    </g>
   )}
   {item.slot === "weapon" && !["katana","foice","machado","martelo","lanca","garras","kunai","besta","orbe","cristal","livro"].includes(item.style ?? "") && item.classId === "assassino" && (
    <g>
     <path d="M14 52 L44 14 L50 8 L48 20 L22 54 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />
     <path d="M50 52 L20 14 L14 8 L16 20 L42 54 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" opacity="0.92" />
     <path d="M12 48 L20 56 M52 48 L44 56" stroke="#c9a227" strokeWidth="4.4" strokeLinecap="round" />
     <circle cx="32" cy="34" r="4.6" fill={wc} stroke="#fff" strokeWidth="1.4" />
    </g>
   )}
   {item.slot === "weapon" && !["katana","foice","machado","martelo","lanca","garras","kunai","besta","orbe","cristal","livro"].includes(item.style ?? "") && (item.classId === "guerreiro" || item.classId === "deus") && (
    <g>
     <path d="M18 46 L46 12 L54 4 L52 18 L26 50 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="1.8" />
     <path d="M24 44 L48 14" stroke="#fff" strokeWidth="2" opacity="0.75" strokeLinecap="round" />
     <path d="M12 40 L28 54" stroke="#c9a227" strokeWidth="6" strokeLinecap="round" />
     <path d="M16 52 L8 60" stroke="#3d2a16" strokeWidth="5.4" strokeLinecap="round" />
     <circle cx="7" cy="61" r="4" fill={wc} stroke="#fff" strokeWidth="1.3" />
     {item.classId === "deus" && <path d="M14 34 Q4 30 2 20 M26 46 Q20 56 12 58" stroke={wc} strokeWidth="3.2" fill="none" strokeLinecap="round" />}
     <circle cx="20" cy="47" r="3.6" fill={wc} stroke="#fff" strokeWidth="1.2" />
    </g>
   )}
   {item.slot === "armor" && (
    <g>
     <path d="M18 12 Q32 6 46 12 L50 34 Q46 52 32 58 Q18 52 14 34 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="2" />
     <path d="M14 18 Q4 16 5 28 Q12 32 16 28 M50 18 Q60 16 59 28 Q52 32 48 28" fill={ac} stroke="#c9a227" strokeWidth="2.2" />
     <path d="M32 12 L32 56 M20 30 Q32 36 44 30 M22 44 Q32 49 42 44" stroke={shadeHex(ac, -46)} strokeWidth="2.4" fill="none" />
     <path d="M32 20 L38 28 L32 38 L26 28 Z" fill={wc} stroke="#fff" strokeWidth="1.4" />
    </g>
   )}
   {item.slot === "helmet" && (
    <g>
     <path d="M14 40 Q14 14 32 12 Q50 14 50 40 L44 46 L20 46 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="2" />
     {[20, 32, 44].map((x) => <path key={x} d={`M${x - 4} 14 L${x} ${tier >= 3 ? 0 : 4} L${x + 4} 14 Z`} fill={wc} stroke="#7a5200" strokeWidth="1.2" />)}
     <path d="M14 40 L50 40" stroke="#c9a227" strokeWidth="4" />
     <circle cx="32" cy="30" r="5" fill={wc} stroke="#fff" strokeWidth="1.4" />
     <path d="M20 46 L20 56 M44 46 L44 56" stroke={ac} strokeWidth="5" strokeLinecap="round" />
    </g>
   )}
   {item.slot === "boots" && (
    <g>
     <path d="M18 8 L30 8 L30 40 L44 48 L44 56 L16 56 L16 46 L18 40 Z" fill={`url(#${gid})`} stroke="#0a0618" strokeWidth="2" />
     <path d="M38 8 L50 8 L50 34 L60 42 L60 50 L38 50 Z" fill={ac} stroke="#0a0618" strokeWidth="2" opacity="0.9" />
     <path d="M16 48 L44 48 M18 16 L30 16" stroke={wc} strokeWidth="3" />
     <circle cx="24" cy="28" r="3.4" fill={wc} />
    </g>
   )}
   {item.slot === "ring" && (
    <g>
     <circle cx="32" cy="40" r="17" fill="none" stroke="#c9a227" strokeWidth="6" />
     <circle cx="32" cy="40" r="17" fill="none" stroke={wc} strokeWidth="2" strokeDasharray="6 8" opacity="0.9" />
     <path d="M32 4 L42 16 L32 28 L22 16 Z" fill={wc} stroke="#fff" strokeWidth="1.8" />
     <path d="M22 16 L42 16 M32 4 L32 28" stroke="#fff" strokeWidth="1.4" opacity="0.8" />
    </g>
   )}
   {item.slot === "accessory" && (
    <g>
     <path d="M12 8 Q32 44 52 8" stroke="#c9a227" strokeWidth="3.4" fill="none" strokeDasharray="4 3" />
     <path d="M32 34 L42 46 L32 60 L22 46 Z" fill={wc} stroke="#fff" strokeWidth="1.8" />
     <circle cx="32" cy="46" r="4" fill="#fff" opacity="0.9" />
    </g>
   )}
   {item.slot === "wings" && (
    <g>
     {[0, 1, 2].map((i) => (
      <path key={`l-${i}`} d={`M30 ${26 + i * 8} Q${8 - i * 2} ${6 + i * 12} ${4 + i * 4} ${30 + i * 10} Q18 ${34 + i * 7} 30 ${36 + i * 7} Z`} fill={item.color ?? ac} stroke={wc} strokeWidth="1.8" opacity={0.95 - i * 0.16} />
     ))}
     {[0, 1, 2].map((i) => (
      <path key={`r-${i}`} d={`M34 ${26 + i * 8} Q${56 + i * 2} ${6 + i * 12} ${60 - i * 4} ${30 + i * 10} Q46 ${34 + i * 7} 34 ${36 + i * 7} Z`} fill={item.color ?? ac} stroke={wc} strokeWidth="1.8" opacity={0.95 - i * 0.16} />
     ))}
     <circle cx="32" cy="34" r="5.4" fill={wc} stroke="#fff" strokeWidth="1.4" />
    </g>
   )}
   {tier >= 3 && (
    <g fill="#ffe9a8">
     <path d="M10 10 L12 16 L18 18 L12 20 L10 26 L8 20 L2 18 L8 16 Z" />
     <path d="M54 42 L55.6 47 L60 48.6 L55.6 50 L54 55 L52.4 50 L48 48.6 L52.4 47 Z" />
    </g>
   )}
  </svg>
 );
}

const POTION_PRICE = 30;
const SPECIAL_COOLDOWN = 3;
const SPECIAL_MANA = 30;

function defaultState(): GameState {
 return {
  classId: null, level: 1, xp: 0, hp: 100, potions: 3, coins: 50, wins: 0,
  godMode: true, mana: 200, skinId: "street", ownedSkins: ["street"], owned: ["deus-arma-0", "deus-armadura-0"],
  equipment: { weapon: "deus-arma-0", armor: "deus-armadura-0", accessory: null, helmet: null, boots: null, ring: null, wings: null },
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
 };
}

function classOf(state: GameState): HeroClass {
 return CLASSES.find((c) => c.id === state.classId) ?? CLASSES[4]!;
}
function itemOf(id: string | null): ItemDef | null {
 if (!id) return null;
 return ITEMS.find((i) => i.id === id) ?? null;
}
function mobOf(id: string | null): Mob {
 return MOBS.find((m) => m.id === id) ?? MOBS[0]!;
}

interface Stats {
 maxHp: number; maxMana: number; strength: number; defense: number; crit: number;
 critDmg: number; speed: number; dodge: number; battlePower: number;
 fcParts: { label: string; value: number }[];
 setInfo: SetInfo | null;
}
/** Pesos do FC (Força de Combate): cada atributo upado soma o seu valor. */
const FC_WEIGHTS = { ataque: 12, defesa: 10, vida: 0.4, mana: 0.25, criticoPct: 6, velocidade: 3, esquivaPct: 4 };
function statsOf(state: GameState, equipment = state.equipment, level = state.level, classId = state.classId): Stats {
 const cls = CLASSES.find((c) => c.id === classId) ?? CLASSES[4]!;
 const skin = skinOf(state.skinId);
 const items = [equipment.weapon, equipment.armor, equipment.accessory, equipment.helmet, equipment.boots, equipment.ring, equipment.wings].map(itemOf).filter((i): i is ItemDef => i !== null);
 const sum = (k: "damage" | "hp" | "defense" | "crit") => items.reduce((a, i) => a + i[k], 0);
 const equippedAstrals = state.astralSlots
  .slice(0, astralSlotsUnlocked(level))
  .map((uid) => state.astrals.find((a) => a.uid === uid))
  .filter((a): a is NonNullable<typeof a> => !!a);
 const astralSum = (stat: AstralType["stat"]) =>
  equippedAstrals.filter((a) => astralTypeOf(a.type).stat === stat).reduce((acc, a) => acc + astralBonus(a), 0);
 const title = titleOf(state.titleId);
 const mount = mountOf(state.mountId);
 const equippedIds = [equipment.weapon, equipment.armor, equipment.accessory, equipment.helmet, equipment.boots, equipment.ring, equipment.wings].filter((x): x is string => !!x);
 const enchantTotal = equippedIds.reduce((a, id) => a + (state.enchants[id] ?? 0), 0);
 const refineTotal = equippedIds.reduce((a, id) => a + (state.refines[id] ?? 0), 0);
 const gemSum = (stat: GemDef["stat"]) => equippedIds.flatMap((id) => state.gems[id] ?? []).map(gemOf).filter((g) => g.stat === stat).reduce((a, g) => a + g.value, 0);
 const runeSum = (k: "damage" | "hp" | "defense" | "crit") => state.equippedRunes.map(runeOf).reduce((a, r) => a + r[k], 0);
 const guardian = guardianOf(state.guardianId);
 const talent = (id: string) => state.talents[id] ?? 0;
 const setInfo = setInfoOf(equipment);
 const setBonus = setBonusOf(setInfo);

 /* Atributos agrupados por fonte — é daqui que o FC é somado, sem inflar. */
 interface Bucket { damage: number; hp: number; defense: number; crit: number; speed: number; dodge: number; mana: number }
 const bucket = (b: Partial<Bucket>): Bucket => ({ damage: 0, hp: 0, defense: 0, crit: 0, speed: 0, dodge: 0, mana: 0, ...b });
 const buckets: { label: string; b: Bucket }[] = [
  { label: `Classe ${cls.name} + nível ${level} + tecnologia`, b: bucket({
    damage: cls.strength + (level - 1) * 3 + state.tech.ataque * 3,
    hp: cls.hp + (level - 1) * 16 + state.tech.vida * 25,
    defense: cls.defense + state.tech.defesa * 2,
    crit: cls.crit + state.tech.critico * 0.01,
    speed: cls.speed + level, dodge: cls.dodge,
    mana: cls.mana + (level - 1) * 6,
  }) },
  { label: "Equipamentos (arma, armadura, acessórios, gemas e encantes)", b: bucket({
    damage: sum("damage") + enchantTotal * 2 + refineTotal + gemSum("damage"),
    hp: sum("hp") + enchantTotal * 6 + gemSum("hp"),
    defense: sum("defense") + Math.round(enchantTotal * 0.7) + gemSum("defense"),
    crit: sum("crit") + gemSum("crit"),
  }) },
  ...(setInfo ? [{ label: `${setInfo.name} (${setInfo.pieces}/6 peças)`, b: bucket(setBonus) }] : []),
  ...(mount ? [{ label: `Montaria ${mount.name}`, b: bucket({ damage: mount.bonus.damage, hp: mount.bonus.hp, defense: mount.bonus.defense, crit: mount.bonus.crit, speed: mount.bonus.speed }) }] : []),
  ...(title ? [{ label: `Título ${title.name}`, b: bucket(title.bonus) }] : []),
  ...(houseOf(state.houseId) ? [{ label: `Casa ${houseOf(state.houseId)!.name} (Castelo de Magia)`, b: bucket(houseOf(state.houseId)!.bonus) }] : []),
  { label: `Roupa ${skin.name}`, b: bucket({ damage: skin.bonus.damage, hp: skin.bonus.hp, defense: skin.bonus.defense, crit: skin.bonus.crit, speed: skin.bonus.speed, dodge: skin.bonus.dodge, mana: skin.bonus.mana }) },
  { label: "Astrals equipados", b: bucket({
    damage: Math.round(astralSum("damage")), hp: Math.round(astralSum("hp")),
    defense: Math.round(astralSum("defense")), crit: astralSum("crit"),
  }) },
  { label: "Guardião, runas e talentos", b: bucket({
    damage: guardian.damage + runeSum("damage") + talent("furia") * 4,
    hp: guardian.hp + runeSum("hp") + talent("vitalidade") * 40,
    defense: runeSum("defense") + talent("baluarte") * 3,
    crit: runeSum("crit") + talent("precisao") * 0.015,
    speed: talent("celeridade") * 3, dodge: talent("celeridade") * 0.01,
  }) },
 ];
 const total = (k: keyof Bucket) => buckets.reduce((a, x) => a + x.b[k], 0);
 const maxHp = Math.round(total("hp"));
 const maxMana = Math.round(total("mana"));
 const strength = Math.round(total("damage"));
 const defense = Math.round(total("defense"));
 const crit = Math.min(0.9, total("crit"));
 const critDmg = cls.critDmg + crit * 0.5;
 const speed = Math.round(total("speed"));
 const dodge = Math.min(0.6, total("dodge"));

 /* FC = soma dos atributos com pesos fixos + sylph + tropas. Nada de multiplicador escondido. */
 const fcOf = (b: Bucket) =>
  b.damage * FC_WEIGHTS.ataque + b.defense * FC_WEIGHTS.defesa + b.hp * FC_WEIGHTS.vida +
  b.mana * FC_WEIGHTS.mana + b.crit * 100 * FC_WEIGHTS.criticoPct +
  b.speed * FC_WEIGHTS.velocidade + b.dodge * 100 * FC_WEIGHTS.esquivaPct;
 const sylphFc = Math.round(sylphDamage(state) * 7 + state.sylphLevel * 12);
 const troopFc = Math.round(state.troopCount * (4 + state.troopLevel * 2));
 const fcParts = [
  ...buckets.map((x) => ({ label: x.label, value: Math.round(fcOf(x.b)) })),
  { label: `Sylph ${sylphOf(state.sylphId).name} Nv ${state.sylphLevel}`, value: sylphFc },
  { label: `Tropas ${state.troopCount}x ${troopOf(state.troopId).name} Nv ${state.troopLevel}`, value: troopFc },
 ].filter((x) => x.value > 0);
 const battlePower = fcParts.reduce((a, x) => a + x.value, 0);
 return { maxHp, maxMana, strength, defense, crit, critDmg, speed, dodge, battlePower, fcParts, setInfo };
}

function mobStats(mob: Mob, defeats: number) {
 const mult = 1 + defeats * 0.18;
 return {
  hp: Math.round(mob.hp * mult),
  damage: Math.round(mob.damage * (1 + defeats * 0.12)),
  xp: Math.round(mob.xp * mult),
  coins: Math.round(mob.coins * mult),
 };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/* ---------------- Personagens 2D desenhados ---------------- */

function skinPalette(skin: Skin): Palette {
 return { cloth: skin.cloth, clothDark: skin.clothDark, hair: skin.hair, accent: skin.accent, aura: skin.auraA, style: skin.style };
}

/** Nero montado no dragão (cidade/batalha) ou a pé (personagem/classes). Animação articulada em canvas. */
function HeroFigure({ classId, godGlow, skinId, rival, pose, foot, enter, phaseOffset, zoom, mountId, gear, gearState }: {
 classId: ClassId; weaponRarity?: Rarity; armorRarity?: Rarity; godGlow?: boolean; skinId?: string; rival?: boolean;
 pose?: Pose; foot?: boolean; enter?: boolean; phaseOffset?: number; zoom?: number; mountId?: string | null;
 gear?: GearVisual; gearState?: GameState;
}) {
 const cls = CLASSES.find((c) => c.id === classId) ?? CLASSES[4]!;
 const skin = skinOf(skinId ?? "street");
 const effGear = gear ?? (gearState ? gearVisualOf(gearState) : undefined);
 return (
  <FigureCanvas
   kind={foot ? "heroFoot" : "hero"}
   variant={classId}
   pose={pose ?? "idle"}
   facing={rival ? -1 : 1}
   palette={gearState ? gearPaletteOf(gearState, skin) : skinPalette(skin)}
   gear={effGear}
   street={!rival}
   godGlow={godGlow}
   enter={enter}
   phaseOffset={phaseOffset}
   zoom={zoom}
   mount={mountId ?? undefined}
   label={rival ? `Rival ${cls.name} animado, atacando e se movendo` : foot ? `Nero ${cls.name} a pé, respirando e se movendo, visual street do avatar, skin ${skin.name}` : `Nero ${cls.name} montado em ${mountOf(mountId ?? null)?.name ?? "Dragão Divino"}, andando, skin ${skin.name}`}
  />
 );
}

function MobFigure({ mobId, pose, enter, facing }: { mobId: string; pose?: Pose; enter?: boolean; facing?: 1 | -1 }) {
 const mob = mobOf(mobId);
 return (
  <FigureCanvas
   kind="mob"
   variant={mobId}
   pose={pose ?? "idle"}
   facing={facing ?? 1}
   enter={enter}
   label={`${mob.name} animado: respirando, andando, atacando com mandíbula e garras`}
  />
 );
}

function MountFigure({ mountId, pose, classId, skinId, gearState }: { mountId: string; pose?: Pose; classId?: ClassId; skinId?: string; gearState?: GameState }) {
 const m = mountOf(mountId);
 return (
  <FigureCanvas
   kind="mount"
   variant={mountId}
   pose={pose ?? "walk"}
   palette={{ cloth: "#241a3d", clothDark: "#12082a", hair: "#0b0b12", accent: m?.color ?? "#a855f7", aura: m?.color ?? "#a855f7" }}
   riderPalette={gearState ? gearPaletteOf(gearState, skinOf(skinId ?? "street")) : skinPalette(skinOf(skinId ?? "street"))}
   gear={gearState ? gearVisualOf(gearState) : undefined}
   weapon={classId ?? "deus"}
   label={`Nero montado em ${m?.name ?? "montaria"}, andando com a forma própria dela`}
  />
 );
}

function GuardianFigure({ guardianId, pose, zoom }: { guardianId: string; pose?: Pose; zoom?: number }) {
 const g = guardianOf(guardianId);
 return (
  <FigureCanvas
   kind="guardian"
   variant={guardianId}
   pose={pose ?? "idle"}
   zoom={zoom}
   palette={{ cloth: "#2a2148", clothDark: "#140d2b", hair: g.hair, accent: g.color, aura: g.color }}
   label={`Guardião ${g.name} animado, asas de penas batendo e alabarda na mão`}
  />
 );
}

function CapitalScene() {
 return (
  <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
   <img src={capitalSombria} alt="" className="capital-pan h-full w-full object-cover" draggable={false} />
   <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/65" />
  </div>
 );
}

function SylphFigure({ sylphId, awakened, pose, enter, zoom, facing }: { sylphId: string; silver?: boolean; awakened?: boolean; pose?: Pose; enter?: boolean; zoom?: number; facing?: 1 | -1 }) {
 const sy = sylphOf(sylphId);
 return (
  <FigureCanvas
   kind="sylph"
   variant={sylphId}
   pose={pose ?? "idle"}
   facing={facing ?? 1}
   awakened={awakened}
   enter={enter}
   zoom={zoom}
   palette={{ cloth: sy.dress, clothDark: sy.dress, hair: sy.hair, accent: sy.aura, aura: sy.aura }}
   label={`Sylph ${sy.name} flutuando com asas de cristal batendo e cabelo ondulando`}
  />
 );
}

function TroopFigure({ troopId, pose, phaseOffset, facing }: { troopId: string; pose?: Pose; phaseOffset?: number; facing?: 1 | -1 }) {
 const t = troopOf(troopId);
 return (
  <FigureCanvas
   kind="troop"
   variant={troopId}
   pose={pose ?? "walk"}
   facing={facing ?? 1}
   phaseOffset={phaseOffset}
   palette={{ cloth: "#3d3d5e", clothDark: "#1a1a2e", hair: "#14101e", accent: t.color, aura: t.color }}
   label={`${t.name} marchando com pernas e braços se movendo`}
  />
 );
}

/* ---------------- Foto/retrato do personagem (escolhível) ---------------- */

interface PortraitDef { id: string; name: string; kind: "hero" | "img"; classId?: ClassId; skinId?: string; img?: string; pos?: string }
const PORTRAITS: PortraitDef[] = [
 { id: "nero-anime", name: "Nero Anime", kind: "hero", classId: "guerreiro", skinId: "street" },
 { id: "nero-guerreiro", name: "Nero Guerreiro", kind: "hero", classId: "guerreiro", skinId: "cavaleiro" },
 { id: "nero-mago", name: "Nero Mago", kind: "hero", classId: "mago", skinId: "arcano" },
 { id: "nero-arqueiro", name: "Nero Arqueiro", kind: "hero", classId: "arqueiro", skinId: "cacador" },
 { id: "nero-assassino", name: "Nero Assassino", kind: "hero", classId: "assassino", skinId: "supremo" },
 { id: "nero-dragao", name: "Nero e o Dragão", kind: "img", img: neroDragao, pos: "50% 22%" },
 { id: "sylph-prateada", name: "Sylph Prateada", kind: "img", img: sylphPrateada, pos: "50% 20%" },
 { id: "rei-demonio", name: "Rei Demônio", kind: "img", img: reiDemonio, pos: "50% 18%" },
 { id: "capital", name: "Capital Sombria", kind: "img", img: capitalSombria, pos: "50% 30%" },
];

function PortraitView({ state, classId }: { state: GameState; classId: ClassId }) {
 if (state.portraitId === "custom" && state.portraitData) {
  return <img src={state.portraitData} alt="Foto do personagem escolhida por você" className="h-full w-full object-cover" draggable={false} />;
 }
 const def = PORTRAITS.find((x) => x.id === state.portraitId) ?? PORTRAITS[0]!;
 if (def.kind === "img") {
  return <img src={def.img} alt={`Retrato do personagem: ${def.name}`} className="h-full w-full object-cover" style={{ objectPosition: def.pos }} draggable={false} />;
 }
 return <HeroFigure classId={def.classId ?? classId} skinId={def.skinId} foot zoom={1.18} />;
}

function PortraitPicker({ state, onPick, onUpload, onRemoveCustom }: {
 state: GameState; onPick: (id: string) => void; onUpload: (dataUrl: string) => void; onRemoveCustom: () => void;
}) {
 const [error, setError] = useState("");
 const handleFile = (file: File | undefined) => {
  if (!file) return;
  if (!file.type.startsWith("image/")) { setError("Escolha um arquivo de imagem (foto)."); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
   URL.revokeObjectURL(url);
   const size = 288;
   const canvas = document.createElement("canvas");
   canvas.width = size; canvas.height = size;
   const ctx = canvas.getContext("2d");
   if (!ctx) { setError("Não consegui ler essa foto. Tenta outra."); return; }
   const side = Math.min(img.width, img.height);
   ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 4, side, side, 0, 0, size, size);
   setError("");
   onUpload(canvas.toDataURL("image/jpeg", 0.82));
  };
  img.onerror = () => { URL.revokeObjectURL(url); setError("Não consegui ler essa foto. Tenta outra."); };
  img.src = url;
 };
 return (
  <div>
   <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Escolher a foto do personagem">
    {PORTRAITS.map((def) => {
     const selected = state.portraitId === def.id;
     return (
      <button key={def.id} type="button" aria-pressed={selected} aria-label={`Usar retrato ${def.name}${selected ? " (em uso)" : ""}`}
       onClick={() => onPick(def.id)}
       className={`relative aspect-[4/5] overflow-hidden border-2 bg-gradient-to-b from-[#33165e] to-[#0a0618] transition active:scale-95 ${selected ? "portrait-ring border-[#ffc93c]" : "border-[#4a3a8f]"}`}>
       {def.kind === "img"
        ? <img src={def.img} alt="" className="h-full w-full object-cover" style={{ objectPosition: def.pos }} draggable={false} />
        : <HeroFigure classId={def.classId ?? "deus"} skinId={def.skinId} foot zoom={1.02} />}
       <span className="absolute inset-x-0 bottom-0 bg-black/72 px-0.5 py-px text-center text-[8.5px] font-black leading-tight text-[#ffe9a8]">{def.name}</span>
       {selected && <span className="absolute right-0.5 top-0.5 rounded-full bg-[#ffc93c] px-1 text-[9px] font-black text-black" aria-hidden="true">✓</span>}
      </button>
     );
    })}
    <label className={`relative flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden border-2 border-dashed bg-black/55 px-1 text-center transition active:scale-95 ${state.portraitId === "custom" ? "portrait-ring border-[#ffc93c]" : "border-[#c9a227]"}`}
     aria-label="Enviar a sua foto para ser a foto do personagem">
     {state.portraitData
      ? <img src={state.portraitData} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      : <span className="text-2xl" aria-hidden="true">＋</span>}
     <span className="relative bg-black/72 px-1 py-px text-[9px] font-black leading-tight text-[#ffe9a8]">Sua foto</span>
     <input type="file" accept="image/*" className="sr-only" aria-label="Enviar a sua foto para ser a foto do personagem"
      onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
   </div>
   {error && <p className="pt-1.5 text-center text-xs font-black text-[#ff8a9a]" role="alert">{error}</p>}
   {state.portraitData && (
    <div className="flex justify-center gap-2 pt-2">
     <button type="button" onClick={() => onPick("custom")} aria-pressed={state.portraitId === "custom"}
      className="ornate-btn px-3 py-1.5 text-[11px] font-black uppercase tracking-wide">Usar minha foto</button>
     <button type="button" onClick={onRemoveCustom} className="border border-[#7a2a3a] bg-black/60 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-[#ff8a9a]">Remover minha foto</button>
    </div>
   )}
  </div>
 );
}

/* ---------------- Companheiros da sala de equipe ---------------- */

interface Companion { id: string; name: string; classId: ClassId; skinId: string; level: number; fc: number; role: string }
const COMPANIONS: Companion[] = [
 { id: "kael", name: "Kael Sombrio", classId: "assassino", skinId: "cacador", level: 8, fc: 2410, role: "Dano rápido" },
 { id: "luna", name: "Luna Arcana", classId: "mago", skinId: "arcano", level: 9, fc: 2680, role: "Magia em área" },
 { id: "ragnar", name: "Ragnar Negro", classId: "guerreiro", skinId: "cavaleiro", level: 10, fc: 2950, role: "Tanque" },
 { id: "yuna", name: "Yuna Celestial", classId: "arqueiro", skinId: "arcano", level: 9, fc: 2540, role: "Crítico" },
 { id: "dante", name: "Dante, o Caído", classId: "deus", skinId: "supremo", level: 12, fc: 3720, role: "Poder supremo" },
 { id: "mira", name: "Mira das Sombras", classId: "assassino", skinId: "street", level: 7, fc: 1980, role: "Esquiva" },
];
const companionOf = (id: string) => COMPANIONS.find((c) => c.id === id) ?? null;

interface FloatNum { id: number; side: "hero" | "enemy"; text: string; kind: "dmg" | "crit" | "heal" | "info"; }

export function App() {
 const queryClient = useQueryClient();
 const loaded = useQuery({ queryKey: ["game"], queryFn: () => api.getGame({}) });
 const [state, setState] = useState<GameState | null>(null);
 const [screen, setScreen] = useState<Screen>("classes");
 const [busy, setBusy] = useState(false);
 const [heroPose, setHeroPose] = useState<Pose>("idle");
 const [enemyPose, setEnemyPose] = useState<Pose>("idle");
 const [sylphPose, setSylphPose] = useState<Pose>("idle");
 const [troopPose, setTroopPose] = useState<Pose>("idle");
 const [walkKey, setWalkKey] = useState(0);
 const [floats, setFloats] = useState<FloatNum[]>([]);
 const [log, setLog] = useState("Escolha sua classe para começar a aventura!");
 const [confirmReset, setConfirmReset] = useState(false);
 const [invTab, setInvTab] = useState<"tudo" | "armas" | "equip" | "consumivel" | "astral">("tudo");
 const [shopSlot, setShopSlot] = useState<Slot>("weapon");
 const [mountCat, setMountCat] = useState<string>("todas");
 const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
 const [saved, setSaved] = useState(false);
  const [qte, setQte] = useState<{ seq: string[]; idx: number; special: boolean } | null>(null);
  const [campaignWalk, setCampaignWalk] = useState(0);
 const [autoBattle, setAutoBattle] = useState(false);
 const [combo, setCombo] = useState(0);
 const [npcDialog, setNpcDialog] = useState<string | null>(null);
 const [fx, setFx] = useState<{ id: number; element: string; kind: string; big: boolean; dir: 1 | -1 } | null>(null);
 const [impact, setImpact] = useState<{ id: number; element: string; big: boolean; onHero: boolean } | null>(null);
 const [aiming, setAiming] = useState(false);
 const [heroMove, setHeroMove] = useState("");
 const [enemyMove, setEnemyMove] = useState("");
 const [shaking, setShaking] = useState(false);
 const [bossIntro, setBossIntro] = useState<string | null>(null);
 const comboRef = useRef(0);
 const enragedRef = useRef(false);
 const qteResolveRef = useRef<((ok: boolean) => void) | null>(null);
 const [skillCooldowns, setSkillCooldowns] = useState<Record<string, number>>({});
 const [skillBanner, setSkillBanner] = useState<{ id: number; name: string; element: string } | null>(null);
 const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
 const [menuOpen, setMenuOpen] = useState(false);
 const [modOpen, setModOpen] = useState(false);
 const [autoHunt, setAutoHunt] = useState(false);
 const autoHuntRef = useRef(false);
 autoHuntRef.current = autoHunt;
 const huntChainRef = useRef(0);
 const [previewClass, setPreviewClass] = useState<ClassId | null>(null);
 const [teamReadyIds, setTeamReadyIds] = useState<string[]>([]);
 const [leaderReady, setLeaderReady] = useState(false);
 const [previewPose, setPreviewPose] = useState<Pose>("idle");
 const [previewFx, setPreviewFx] = useState<{ id: number; element: string } | null>(null);
 const floatId = useRef(0);
 const doAttackRef = useRef<((special: boolean) => Promise<void>) | null>(null);
 const stateRef = useRef<GameState | null>(null);
 stateRef.current = state;

 const save = useMutation({
  mutationFn: (s: GameState) => api.saveGame({ state: s }),
  onSuccess: () => setSaved(true),
  onError: () => setSaved(false),
 });
 const reset = useMutation({
  mutationFn: () => api.resetGame({}),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ["game"] }),
  onError: () => {},
 });

 useEffect(() => {
  if (loaded.data && state === null) {
   let s = loaded.data.state ?? defaultState();
   if (s.missionsDate !== todayKey()) {
    s = { ...s, missionsDate: todayKey(), missionProgress: {}, missionsClaimed: [] };
   }
   setState(s);
   if (!s.classId) setScreen("classes");
   else if (s.phase === "battle" && s.currentMobId) { setScreen("cidade"); setLog(`Bem-vindo ao Nero Online. Batalha em andamento contra ${mobOf(s.currentMobId).name} — toque em Batalha para continuar.`); }
   else setScreen("cidade");
  }
 }, [loaded.data, state]);

 useEffect(() => {
  if (!state) return;
  setSaved(false);
  const t = setTimeout(() => save.mutate(state), 450);
  return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [state]);


 useEffect(() => {
  if (!qte) return;
  const onKey = (e: KeyboardEvent) => {
   const map: Record<string, string> = { ArrowLeft: "←", ArrowUp: "↑", ArrowRight: "→", ArrowDown: "↓" };
   const k = map[e.key];
   if (k) { e.preventDefault(); pressQte(k); }
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [qte]);

 useEffect(() => {
  if (!autoBattle || screen !== "battle" || !state || state.phase !== "battle" || busy || qte) return;
  const t = setTimeout(() => { void doAttackRef.current?.(false); }, 650);
  return () => clearTimeout(t);
 }, [autoBattle, screen, state, busy, qte]);

 if (!state) {
  return (
   <OneScreen className="bg-[var(--bg)] text-white">
    <OneScreen.Fill className="flex items-center justify-center">
     <p className="text-xl font-bold">Carregando seu jogo… </p>
    </OneScreen.Fill>
   </OneScreen>
  );
 }

 const cls = classOf(state);
 const stats = statsOf(state);
 const mob = mobOf(state.currentMobId);
 const inBattle = screen === "battle" && state.phase === "battle";

 function addFloat(side: "hero" | "enemy", text: string, kind: FloatNum["kind"]) {
  if (side === "enemy" && (kind === "dmg" || kind === "crit")) { comboRef.current += 1; setCombo(comboRef.current); }
  if (side === "hero" && kind === "dmg") { comboRef.current = 0; setCombo(0); }
  const id = ++floatId.current;
  setFloats((f) => [...f, { id, side, text, kind }]);
  setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1200);
 }

 /* Tiro certo: projétil próprio por classe/skill, da arma até o peito do alvo */
 function shotKind(skill?: ClassSkill): string {
  if (skill) {
   if (["chuva-flechas", "tempestade-arcana", "chuva-meteoros", "trovao-divino", "juizo-divino", "zero-absoluto"].includes(skill.id)) return "sky";
   if (skill.id === "impacto-sismico") return "sky";
   if (cls.id === "arqueiro") return "arrow";
   if (cls.id === "assassino") return skill.id === "danca-adagas" ? "dagger" : "slash";
   if (cls.id === "mago" || cls.id === "deus") return "orb";
   return "slash";
  }
  return cls.id === "arqueiro" ? "arrow" : cls.id === "assassino" ? "dagger" : cls.id === "mago" || cls.id === "deus" ? "orb" : "slash";
 }
 function fireShot(element: string, kind: string, big: boolean, dir: 1 | -1 = 1) {
  const id = Date.now() + Math.random();
  setFx({ id, element, kind, big, dir });
  setTimeout(() => setFx((cur) => (cur && cur.id === id ? null : cur)), 460);
 }
 function fireImpact(element: string, big: boolean, onHero = false) {
  const id = Date.now() + Math.random();
  setImpact({ id, element, big, onHero });
  if (big) { setShaking(true); setTimeout(() => setShaking(false), 300); }
  setTimeout(() => setImpact((cur) => (cur && cur.id === id ? null : cur)), 520);
 }

 function chooseClass(classId: ClassId) {
  const keep = (slot: Slot) => {
   const it = itemOf(state!.equipment[slot]);
   return it && it.classId === classId ? it.id : slot === "weapon" ? `${classId}-arma-0` : slot === "armor" ? `${classId}-armadura-0` : null;
  };
  const equipment = { weapon: keep("weapon")!, armor: keep("armor")!, accessory: keep("accessory"), helmet: keep("helmet"), boots: keep("boots"), ring: keep("ring"), wings: keep("wings") };
  const owned = [...new Set([...state!.owned, equipment.weapon, equipment.armor])];
  const next: GameState = { ...state!, classId, equipment, owned, phase: "idle", currentMobId: null };
  next.hp = statsOf(next).maxHp;
  next.mana = statsOf(next).maxMana;
  setState(next);
  setScreen("mobs");
  setLog(`Você é um ${CLASSES.find((c) => c.id === classId)?.name}! Escolha um mob para lutar.`);
 }

 function beginBattle(base: GameState, patch: Partial<GameState>, enemyHp: number, message: string) {
  const hp = base.hp <= 0 ? statsOf(base).maxHp : base.hp;
  setState({
   ...base, ...patch, hp, enemyHp, enemyMaxHp: enemyHp, specialCooldown: 0, phase: "battle", lastReward: null,
   troopHp: troopStats(base).maxHp,
  });
  setScreen("battle");
  setWalkKey((k) => k + 1);
  setHeroPose("idle"); setEnemyPose("idle");
  comboRef.current = 0; setCombo(0); enragedRef.current = false;
  const bossMob = patch.currentMobId ? mobOf(patch.currentMobId) : null;
  if (patch.battleKind === "worldboss" || bossMob?.boss) {
   setBossIntro(patch.enemyName || bossMob?.name || "Chefão");
   setTimeout(() => setBossIntro(null), 1750);
  }
  setLog(message);
 }

 function startBattle(mobId: string, base: GameState = state!) {
  const m = mobOf(mobId);
  const ms = mobStats(m, base.mobWins[mobId] ?? 0);
  beginBattle(base, {
   battleKind: "mob", rivalId: null, currentMobId: mobId, enemyName: m.name,
   enemyDamage: ms.damage, enemyXp: ms.xp, enemyCoins: ms.coins,
   enemyGold: Math.round(ms.coins * 0.6), enemyDaru: Math.round(ms.xp * 0.8), enemyHonor: 0,
  }, ms.hp, `${m.boss ? " CHEFÃO! " : ""}${m.name} apareceu! Suas tropas e sua sylph lutam com você!`);
 }

 /* Caça dinâmica estilo Dungeon Hunter: mob/chefão encontrado andando no mapa */
 function startWorldBattle(mobId: string, isBoss: boolean, bossName: string, base: GameState = state!) {
  const m = mobOf(mobId);
  const region = regionOf(base.currentRegion);
  const scale = 1 + Math.max(0, region.unlockLevel - 1) * 0.22 + (base.mobWins[mobId] ?? 0) * 0.06;
  const hp = Math.round(m.hp * scale * (isBoss ? 3.2 : 1.15));
  beginBattle(base, {
   battleKind: "mob", rivalId: null, currentMobId: mobId,
   enemyName: isBoss ? bossName : region.mobName,
   enemyDamage: Math.round(m.damage * scale * (isBoss ? 1.6 : 1)),
   enemyXp: Math.round(m.xp * scale * (isBoss ? 3 : 1.2)),
   enemyCoins: Math.round(m.coins * scale * (isBoss ? 3.5 : 1.3)),
   enemyGold: Math.round(m.coins * scale * (isBoss ? 2.4 : 0.8)),
   enemyDaru: Math.round(m.xp * scale * (isBoss ? 2 : 0.9)),
   enemyHonor: isBoss ? 30 : 0,
  }, hp, isBoss
   ? `⚠ CHEFÃO DO MAPA: ${bossName} bloqueou seu caminho em ${region.name}! Drop garantido: lendário ou SSSS!`
   : `${region.mobName} te atacou no caminho em ${region.name}! Drop de item 100% ao vencer!`);
 }

 /* Drop 100%: todo mob/chefão dropa item da sua classe; chefão = lendário/SSSS.
    Se já tiver tudo da raridade sorteada, vira NP bônus. Auto-equipa se for melhor. */
 function rollDrop(s: GameState): { state: GameState; text: string } {
  const clsId = s.classId ?? "deus";
  const isBoss = mobOf(s.currentMobId).boss || s.battleKind === "worldboss" || s.battleKind === "dungeon"
   || s.enemyHonor >= 25 || s.enemyName.includes("Chefão") || s.enemyName.includes("Guardião");
  const roll = Math.random();
  const rarity: Rarity = isBoss
   ? roll < 0.35 ? "supremo" : roll < 0.85 ? "lendario" : "epico"
   : roll < 0.03 ? "supremo" : roll < 0.18 ? "lendario" : roll < 0.45 ? "epico" : roll < 0.78 ? "raro" : "comum";
  const pool = ITEMS.filter((i) => i.classId === clsId && i.rarity === rarity && !s.owned.includes(i.id));
  const fallback = ITEMS.filter((i) => i.classId === clsId && !s.owned.includes(i.id))
   .sort((a, b) => RARITY_TIER[b.rarity] - RARITY_TIER[a.rarity]);
  const item = pool.length ? pool[Math.floor(Math.random() * pool.length)]! : fallback[0];
  if (!item) {
   const bonus = isBoss ? 2500 : 400;
   return {
    state: { ...s, coins: Math.min(100000000, s.coins + bonus),
     lastDrop: { itemId: "np-bonus", name: `Sacola de ${bonus.toLocaleString("pt-BR")} NP (coleção completa!)`, rarity, equipped: false, bonusCoins: bonus } },
    text: `🎁 DROP 100%: coleção completa — virou +${bonus.toLocaleString("pt-BR")} NP!`,
   };
  }
  const current = itemOf(s.equipment[item.slot]);
  const equip = !current || itemScore(item) > itemScore(current);
  return {
   state: { ...s, owned: [...s.owned, item.id],
    equipment: equip ? { ...s.equipment, [item.slot]: item.id } : s.equipment,
    lastDrop: { itemId: item.id, name: item.name, rarity: item.rarity, equipped: equip, bonusCoins: 0 } },
   text: `🎁 DROP 100%: ${item.name} (${RARITY_LABEL[item.rarity]})${equip ? " — equipado automaticamente!" : " — foi pra mochila!"}`,
  };
 }

 function startWorldBoss(base: GameState = state!) {
  const wins = base.worldBossWins;
  const hp = Math.round(2600 * (1 + wins * 0.55));
  beginBattle(base, {
   battleKind: "worldboss", rivalId: null, currentMobId: "dragao", enemyName: `Dragão Ancião do Abismo${wins > 0 ? ` +${wins}` : ""}`,
   enemyDamage: Math.round(42 * (1 + wins * 0.18)), enemyXp: Math.round(800 * (1 + wins * 0.4)),
   enemyCoins: Math.round(600 * (1 + wins * 0.4)), enemyGold: Math.round(1800 * (1 + wins * 0.45)),
   enemyDaru: Math.round(700 * (1 + wins * 0.4)), enemyHonor: 40,
  }, hp, " WORLD BOSS! O Dragão Ancião do Abismo despertou! Recompensa gigante se vencer!");
 }

 function startArena(rival: Rival, base: GameState = state!) {
  const honor = Math.round(rival.honor * (1 + base.buildings.arena * 0.1));
  beginBattle(base, {
   battleKind: "arena", rivalId: rival.id, currentMobId: null, enemyName: rival.name,
   enemyDamage: rival.damage, enemyXp: 90 + rival.level * 12, enemyCoins: 70 + rival.level * 10,
   enemyGold: 60 + rival.level * 8, enemyDaru: 50, enemyHonor: honor,
  }, rival.hp, ` Arena PvP! ${rival.name} (Nv ${rival.level}) aceitou o duelo. Valendo ${honor} de honra!`);
 }

 function startDungeon(d: Dungeon, base: GameState = state!) {
  const m = mobOf(d.mobId);
  const ms = mobStats(m, base.mobWins[d.mobId] ?? 0);
  beginBattle(base, {
   battleKind: "dungeon", dungeonId: d.id, rivalId: null, currentMobId: d.mobId,
   enemyName: `${m.name} · ${d.name}`,
   enemyDamage: Math.round(ms.damage * d.dmgMult), enemyXp: d.xp, enemyCoins: Math.round(d.gold * 0.5),
   enemyGold: d.gold, enemyDaru: d.daru, enemyHonor: 25,
  }, Math.round(ms.hp * d.hpMult), ` DUNGEON: ${d.name} (${d.map})! Vença e ganhe a skin ${skinOf(d.skinRewardId).name}!`);
 }


 function startCatacombs(floor: number, base: GameState = state!) {
  const m = MOBS[Math.min(MOBS.length - 1, Math.floor((floor - 1) / 14))]!;
  const boss = floor % 10 === 0;
  const scale = 1 + floor * 0.16;
  beginBattle(base, { battleKind: "catacombs", rivalId: null, currentMobId: m.id,
   enemyName: `${boss ? "Guardião" : m.name} · Catacumbas ${floor}º andar`,
   enemyDamage: Math.round(m.damage * scale * (boss ? 1.5 : 1)), enemyXp: Math.round(60 * scale),
   enemyCoins: Math.round(50 * scale), enemyGold: Math.round(90 * scale), enemyDaru: Math.round(70 * scale),
   enemyHonor: boss ? 20 : 4, catacombsFloor: floor },
   Math.round(m.hp * scale * (boss ? 2.4 : 1.2)),
   `Catacumbas, ${floor}º andar de 100.${boss ? " Andar de guardião: recompensa maior." : ""}`);
 }
 function startCampaign(base: GameState = state!) {
  const node = campaignNode(base.campaignStage);
  const scale = 1 + base.campaignStage * 0.14;
  beginBattle(base, { battleKind: "campaign", rivalId: null, currentMobId: node.mob.id,
   enemyName: `${node.boss ? "Chefão" : node.mob.name} · ${node.region} ${node.step}/8`,
   enemyDamage: Math.round(node.mob.damage * scale * (node.boss ? 1.45 : 1)),
   enemyXp: Math.round(node.mob.xp * scale), enemyCoins: Math.round(node.mob.coins * scale),
   enemyGold: Math.round(80 * scale), enemyDaru: Math.round(60 * scale), enemyHonor: node.boss ? 25 : 5 },
   Math.round(node.mob.hp * scale * (node.boss ? 2.2 : 1.1)),
   `Instância: ${node.region}, etapa ${node.step} de 8.${node.boss ? " Chefão da região." : " Grupo de mobs no caminho."}`);
 }
 function startArena3(base: GameState = state!) {
  const hp = RIVALS.slice(-3).reduce((a, r) => a + r.hp, 0);
  beginBattle(base, { battleKind: "arena3", rivalId: "r5", currentMobId: null,
   enemyName: "Equipe Eclipse (3v3): Ragnar · Yuna · Dante", enemyDamage: 52,
   enemyXp: 420, enemyCoins: 380, enemyGold: 500, enemyDaru: 260, enemyHonor: 90 }, hp,
   "Arena 3v3: você, guardião e sylph contra a Equipe Eclipse. Prêmio: 90 de honra.");
 }
 async function enemyCounter(s: GameState): Promise<GameState> {
  await sleep(240);
  const enraged = (s.battleKind === "worldboss" || mob.boss) && s.enemyHp > 0 && s.enemyHp / s.enemyMaxHp <= 0.3;
  if (enraged && !enragedRef.current) {
   enragedRef.current = true;
   addFloat("enemy", "FÚRIA! +30% dano", "crit");
   setLog(`${s.enemyName || mob.name} entrou em FÚRIA! Dano +30% até o fim da luta!`);
   await sleep(420);
  }
  const dmgMult = enraged ? 1.3 : 1;
  setEnemyPose("attack");
  setEnemyMove("enemy-lunge");
  fireShot(mob.boss || s.battleKind === "worldboss" ? "fogo" : "sombra", mob.boss ? "orb" : "slash", !!mob.boss, -1);
  await sleep(340);
  setEnemyMove("");
  fireImpact(mob.boss ? "fogo" : "sombra", !!mob.boss, true);
  let next = s;
  const enemyLabel = s.enemyName || mob.name;
  const ts = troopStats(s);
  if (s.godMode) {
   addFloat("hero", "∞", "info");
   setLog(`${enemyLabel} atacou… mas você é um DEUS! Dano zero. `);
  } else if (s.formation === "front" && s.troopHp > 0 && s.troopCount > 0) {
   const raw = Math.round(s.enemyDamage * dmgMult) + Math.round(rand(-2, 2));
   const dmg = Math.max(1, raw - Math.round(stats.defense * 0.5));
   const troopHp = Math.max(0, s.troopHp - dmg);
   next = { ...s, troopHp };
   addFloat("hero", `Tropas -${dmg}`, "dmg");
   setLog(troopHp <= 0
    ? `Suas tropas caíram segurando o ataque do ${enemyLabel}! Agora é você na frente!`
    : `Suas tropas seguraram o ataque: -${dmg} (restam ${Math.ceil(troopHp)}/${ts.maxHp} de vida das tropas).`);
  } else if (Math.random() < stats.dodge) {
   addFloat("hero", "ESQUIVOU!", "info");
   setLog(`Você esquivou do ataque do ${enemyLabel}! Velocidade ${stats.speed}.`);
   next = { ...s, mana: Math.min(stats.maxMana, s.mana + 6) };
  } else {
   const raw = Math.round(s.enemyDamage * dmgMult) + Math.round(rand(-2, 2));
   const dmg = Math.max(1, raw - stats.defense);
   next = { ...s, hp: Math.max(0, s.hp - dmg) };
   setHeroPose("hurt");
   addFloat("hero", `-${dmg}`, "dmg");
   setLog(`${enemyLabel} revidou e tirou ${dmg} de vida!`);
  }
  setState(next);
  await sleep(300);
  setEnemyPose("idle"); setHeroPose("idle");
  if (next.hp <= 0 && !next.godMode) {
   let dead: GameState = { ...next, phase: "defeat" as const };
   if (dead.battleKind === "arena") {
    dead = { ...dead, arenaPoints: Math.max(0, dead.arenaPoints - 15), arenaLosses: dead.arenaLosses + 1 };
   }
   setState(dead);
   setHeroPose("die");
   setLog(dead.battleKind === "arena" ? "Você perdeu o duelo e caiu 15 pontos no ranking. Levanta e revida!" : "Você caiu… mas herói de verdade levanta de novo!");
   return dead;
  }
  return next;
 }

 async function finishVictory(afterHit: GameState) {
  const s = afterHit;
  setEnemyPose("die");
  setHeroPose("victory");
  const enemyLabel = s.enemyName || mob.name;
  setLog(`${enemyLabel} caiu! `);
  await sleep(950);
  const newLevel = s.level + 1;
  const newStats = statsOf(s, s.equipment, newLevel);
  const healed = Math.min(newStats.maxHp, s.hp + Math.round(newStats.maxHp * 0.3));
  let won: GameState = {
   ...s, level: newLevel, xp: s.xp + s.enemyXp, coins: s.coins + s.enemyCoins,
   gold: s.gold + s.enemyGold, daru: s.daru + s.enemyDaru, honor: s.honor + s.enemyHonor,
   wins: s.wins + 1, potions: s.potions + 1, hp: healed, mana: newStats.maxMana, phase: "victory",
   troopHp: troopStats(s).maxHp,
   lastReward: { xp: s.enemyXp, coins: s.enemyCoins, mobName: enemyLabel },
  };
  if (s.battleKind === "mob" && s.currentMobId) {
   won = { ...won, mobWins: { ...s.mobWins, [s.currentMobId]: (s.mobWins[s.currentMobId] ?? 0) + 1 } };
  }
  if (s.battleKind === "worldboss") won = { ...won, worldBossWins: s.worldBossWins + 1 };
  if (s.battleKind === "dungeon" && s.dungeonId) {
   const d = DUNGEONS.find((x) => x.id === s.dungeonId);
   won = { ...won, dungeonsDone: [...new Set([...s.dungeonsDone, s.dungeonId])] };
   if (d && !won.ownedSkins.includes(d.skinRewardId)) {
    won = { ...won, ownedSkins: [...won.ownedSkins, d.skinRewardId] };
   }
  }
  if (s.battleKind === "arena") {
   won = { ...won, arenaPoints: s.arenaPoints + 25, arenaWins: s.arenaWins + 1 };
   won = bumpMission(won, "arena");
  }
  if (s.battleKind === "arena3") won = { ...won, arena3Wins: s.arena3Wins + 1, arenaPoints: s.arenaPoints + 40 };
  if (s.battleKind === "catacombs") won = { ...won, catacombsBest: Math.max(s.catacombsBest, s.catacombsFloor), catacombsFloor: Math.min(100, s.catacombsFloor + 1), kyanite: s.kyanite + 25 + s.catacombsFloor * 2 };
  if (s.battleKind === "campaign") won = { ...won, campaignStage: s.campaignStage + 1, kyanite: s.kyanite + 30 };
  won = bumpMission(won, "vitorias");
  let dropText = "";
  if (s.battleKind !== "arena" && s.battleKind !== "arena3") {
   const drop = rollDrop(won);
   won = drop.state;
   dropText = ` ${drop.text}`;
   if (drop.state.lastDrop?.equipped) {
    const st = statsOf(won);
    won = { ...won, hp: Math.min(st.maxHp, won.hp + Math.round(st.maxHp * 0.15)) };
   }
  } else {
   won = { ...won, lastDrop: null };
  }
  setState(won);
  setLog(`Vitória! +${s.enemyXp} XP, +${s.enemyCoins} NP, +${s.enemyGold} ouro, +${s.enemyDaru} daru${s.enemyHonor ? `, +${s.enemyHonor} honra` : ""} e nível ${newLevel}!${dropText}`);
  /* Caça dinâmica: continua andando e lutando sem clicar em menu de dungeon */
  if (autoHuntRef.current && s.battleKind === "mob") {
   huntChainRef.current += 1;
   const region = regionOf(won.currentRegion);
   const bossTurn = huntChainRef.current % 5 === 0 && region.bossName !== "—";
   setTimeout(() => {
    const cur = stateRef.current;
    if (!cur || !autoHuntRef.current || cur.phase !== "victory") return;
    startWorldBattle(region.mobId, bossTurn, region.bossName, { ...cur, phase: "idle" });
   }, 1600);
  }
 }

 // Tropas + sylph atacam depois do herói. Retorna o estado com a vida do inimigo atualizada.
 async function allyTurn(s: GameState): Promise<GameState> {
  let cur = s;
  const ts = troopStats(cur);
  if (cur.troopCount > 0 && cur.troopHp > 0 && cur.enemyHp > 0) {
   const aliveFrac = ts.maxHp > 0 ? Math.max(0.25, cur.troopHp / ts.maxHp) : 0;
   const dmg = cur.godMode ? 999 : Math.max(1, Math.round(ts.damage * aliveFrac * rand(0.9, 1.1)));
   const enemyHp = Math.max(0, cur.enemyHp - dmg);
   setTroopPose("attack");
   fireShot("raio", cur.troopId === "arqueiros" ? "arrow" : cur.troopId === "magos" ? "orb" : "slash", false);
   await sleep(300);
   fireImpact("raio", false);
   setEnemyPose("hurt");
   addFloat("enemy", `Tropas -${dmg}`, "dmg");
   cur = { ...cur, enemyHp };
   setState(cur);
   setLog(` ${troopOf(cur.troopId).name} atacaram juntos: -${dmg}!`);
   await sleep(300);
   setEnemyPose("idle"); setTroopPose("idle");
  }
  if (cur.enemyHp > 0) {
   const g = guardianOf(cur.guardianId);
   const gdmg = cur.godMode ? 999 : Math.max(1, Math.round((g.damage + cur.level) * rand(0.9, 1.1)));
   setEnemyPose("hurt");
   addFloat("enemy", `Guardião -${gdmg}`, "info");
   cur = { ...cur, enemyHp: Math.max(0, cur.enemyHp - gdmg) };
   setState(cur);
   fireShot("luz", "slash", false);
   setLog(`${g.name} golpeou ao seu lado: -${gdmg}.`);
   await sleep(320);
   setEnemyPose("idle");
  }
  if (cur.enemyHp > 0) {
   const dmg = cur.godMode ? 999 : Math.max(1, Math.round(sylphDamage(cur) * rand(0.9, 1.15)));
   const enemyHp = Math.max(0, cur.enemyHp - dmg);
   const charge = Math.min(100, cur.sylphCharge + 34);
   setEnemyPose("hurt");
   addFloat("enemy", `${sylphOf(cur.sylphId).element} -${dmg}`, "info");
   cur = { ...cur, enemyHp, sylphCharge: charge };
   setSylphPose("cast");
   fireShot(sylphOf(cur.sylphId).fx, "orb", false);
   setState(cur);
   setLog(charge >= 100
    ? `✨ ${sylphOf(cur.sylphId).name} DESPERTOU! Use o ultimate ${sylphOf(cur.sylphId).ultName}!`
    : `✨ ${sylphOf(cur.sylphId).name} atacou: -${dmg}. Despertar em ${charge}%.`);
   await sleep(340);
   setEnemyPose("idle");
  }
  return cur;
 }

 async function doSylphUltimate() {
  if (busy || !inBattle) return;
  const s: GameState = stateRef.current ?? defaultState();
  if (s.sylphCharge < 100) { setLog("A sylph ainda não despertou! Ataque para encher a barra dela."); return; }
  setBusy(true);
  const sy = sylphOf(s.sylphId);
  let dmg = Math.round(sylphDamage(s) * sy.ultMult * rand(0.95, 1.1));
  if (sy.ultCrit) dmg = Math.round(dmg * 1.8);
  if (s.godMode) dmg = 9999;
  const enemyHp = Math.max(0, s.enemyHp - dmg);
  let next: GameState = { ...s, enemyHp, sylphCharge: 0 };
  if (sy.ultHeal && !s.godMode) {
   const heal = Math.round(stats.maxHp * sy.ultHeal);
   next = { ...next, hp: Math.min(stats.maxHp, s.hp + heal) };
   addFloat("hero", `+${heal} ❤`, "heal");
  }
  setSylphPose("cast");
  const ultElement = sy.fx;
  setSkillBanner({ id: Date.now(), name: sy.ultName, element: ultElement });
  setTimeout(() => setSkillBanner(null), 1400);
  fireShot(ultElement, "sky", true);
  await sleep(380);
  fireImpact(ultElement, true);
  setEnemyPose("hurt");
  addFloat("enemy", `${sy.ultName}! -${dmg}`, "crit");
  setLog(` ULTIMATE! ${sy.name} usou ${sy.ultName}: -${dmg}!`);
  setState(next);
  await sleep(520);
  setEnemyPose("idle"); setSylphPose("idle");
  if (enemyHp <= 0) await finishVictory(next);
  else await enemyCounter(next);
  setBusy(false);
 }

 function tickSkillCooldowns(usedId?: string, usedCd = 0) {
  setSkillCooldowns((cur) => {
   const next: Record<string, number> = {};
   for (const [id, cd] of Object.entries(cur)) if (cd > 1) next[id] = cd - 1;
   if (usedId && usedCd > 0) next[usedId] = usedCd;
   return next;
  });
 }

 async function doSkill(skill: ClassSkill) {
  if (busy || !inBattle) return;
  const s: GameState = stateRef.current ?? defaultState();
  if (s.level < skill.unlock) { setLog(`${skill.name} libera no nível ${skill.unlock}.`); return; }
  if ((skillCooldowns[skill.id] ?? 0) > 0) { setLog(`${skill.name} volta em ${skillCooldowns[skill.id]} turno(s).`); return; }
  if (!s.godMode && s.mana < skill.mana) { setLog(`Mana insuficiente! ${skill.name} custa ${skill.mana}. Ataque para recuperar mana.`); return; }
  tickSkillCooldowns(skill.id, skill.cooldown);
  setSkillBanner({ id: Date.now(), name: skill.name, element: skill.element });
  setTimeout(() => setSkillBanner(null), 1500);
  await doAttack(true, 1, skill);
 }

 async function doAttack(special: boolean, qteMult = 1, skill?: ClassSkill) {
  if (busy || !inBattle) return;
  setBusy(true);
  const s: GameState = stateRef.current ?? defaultState();
  const manaCost = skill ? skill.mana : SPECIAL_MANA;
  if (special && !s.godMode && s.mana < manaCost) { setLog(`Mana insuficiente! ${skill ? skill.name : "O especial"} custa ${manaCost}. Ataque para recuperar mana.`); setBusy(false); return; }
  if (!skill) tickSkillCooldowns();
  const doubleHit = !special && Math.random() < Math.min(0.35, stats.speed / 220);
  const hitMults = skill ? Array.from({ length: skill.hits }, () => skill.mult) : special ? Array.from({ length: cls.specialHits }, () => cls.specialMult) : doubleHit ? [1, 0.6] : [1];
  const hits = hitMults.length;
  const manaAfter = s.godMode ? s.mana : special ? s.mana - manaCost : Math.min(stats.maxMana, s.mana + 12 + (s.skillLevels["furia-rage"] ?? 0) * 4);
  let enemyHp = s.enemyHp;
  const element = skill ? skill.element : cls.id === "mago" ? (special ? "gelo" : "fogo") : cls.id === "guerreiro" ? "fogo" : cls.id === "arqueiro" ? "raio" : cls.id === "assassino" ? "sombra" : "luz";
  const kind = shotKind(skill);
  const ranged = kind === "arrow" || kind === "orb";
  setLog(skill ? `${skill.name}! ${skill.desc}` : special ? `${cls.specialName}!${qteMult > 1 ? ` QTE amplificou o dano em ${Math.round((qteMult - 1) * 100)}%.` : ""}` : doubleHit ? "Ataque duplo pela velocidade!" : "Você atacou!");
  for (let i = 0; i < hits; i++) {
   /* Mira: arqueiro/mago miram antes de soltar o tiro */
   if (ranged && i === 0) { setAiming(true); setHeroPose("attack"); await sleep(230); setAiming(false); }
   setHeroPose(skill ? skill.pose : special ? "cast" : "attack");
   setHeroMove(cls.id === "arqueiro" ? "weapon-recoil" : cls.id === "mago" || cls.id === "deus" ? "weapon-cast" : "weapon-lunge");
   fireShot(element, kind, special);
   await sleep(kind === "sky" ? 380 : 350);
   setHeroMove("");
   let dmg: number;
   let crit = false;
   if (s.godMode) {
    dmg = 9999; crit = special;
   } else {
    crit = special && cls.id === "assassino" && (!skill || skill.id === "ataque-furtivo") ? true : Math.random() < stats.crit;
    const skillMult = special ? 1 + (s.skillLevels["especial"] ?? 0) * 0.08 : 1 + (s.skillLevels["golpe"] ?? 0) * 0.06;
    const comboBonus = 1 + Math.min(comboRef.current, 25) * 0.02;
    dmg = Math.max(1, Math.round(stats.strength * (hitMults[i] ?? 1) * skillMult * qteMult * comboBonus * rand(0.9, 1.12) * (crit ? stats.critDmg : 1)));
   }
   enemyHp = Math.max(0, enemyHp - dmg);
   fireImpact(element, special || crit);
   setEnemyPose("hurt");
   addFloat("enemy", crit ? `CRÍTICO! -${dmg.toLocaleString("pt-BR")}` : `-${dmg.toLocaleString("pt-BR")}`, crit ? "crit" : "dmg");
   setState({ ...s, enemyHp, mana: manaAfter, specialCooldown: special ? SPECIAL_COOLDOWN : Math.max(0, s.specialCooldown - 1) });
   if (enemyHp <= 0) break;
   await sleep(210);
   setEnemyPose("idle");
  }
  await sleep(240);
  setHeroPose("idle"); setEnemyPose("idle");
  let afterHit: GameState = { ...s, enemyHp, mana: manaAfter, specialCooldown: special ? SPECIAL_COOLDOWN : Math.max(0, s.specialCooldown - 1) };
  /* QTE estilo Legend Online: skill pode abrir sequência p/ golpe bônus */
  if (special && afterHit.enemyHp > 0 && !autoBattle) {
   setLog("QTE! Repita a sequência para o golpe bônus!");
   const ok = await runQte();
   if (ok && afterHit.enemyHp > 0) {
    const bonus = 0.7 + (s.skillLevels["qte"] ?? 0) * 0.12;
    const dmg = s.godMode ? 9999 : Math.max(1, Math.round(stats.strength * cls.specialMult * bonus * (1 + Math.min(comboRef.current, 25) * 0.02)));
    setHeroPose("attack");
    setHeroMove(cls.id === "arqueiro" ? "weapon-recoil" : "weapon-lunge");
    fireShot(element, kind, true);
    await sleep(350);
    setHeroMove("");
    fireImpact(element, true);
    setEnemyPose("hurt");
    addFloat("enemy", `QTE PERFEITO! -${dmg.toLocaleString("pt-BR")}`, "crit");
    afterHit = { ...afterHit, enemyHp: Math.max(0, afterHit.enemyHp - dmg) };
    setState(afterHit);
    setLog(`QTE perfeito! Golpe bônus de ${dmg.toLocaleString("pt-BR")}!`);
    await sleep(380);
    setHeroPose("idle"); setEnemyPose("idle");
   } else if (!ok) {
    setLog("QTE falhou — sem golpe bônus dessa vez.");
   }
  }
  if (afterHit.enemyHp > 0) afterHit = await allyTurn(afterHit);
  if (afterHit.enemyHp <= 0) {
   await finishVictory(afterHit);
  } else {
   await enemyCounter(afterHit);
  }
  setBusy(false);
 }


 const QTE_KEYS = ["←", "↑", "→", "↓"];
 function runQte(): Promise<boolean> {
  return new Promise((resolve) => {
   const len = 4 + Math.floor(Math.random() * 2);
   const seq = Array.from({ length: len }, () => QTE_KEYS[Math.floor(Math.random() * 4)]!);
   qteResolveRef.current = resolve;
   setQte({ seq, idx: 0, special: true });
   window.setTimeout(() => {
    if (qteResolveRef.current === resolve) { qteResolveRef.current = null; setQte(null); resolve(false); }
   }, 4200);
  });
 }
 function finishQte(ok: boolean) {
  const resolve = qteResolveRef.current;
  qteResolveRef.current = null;
  setQte(null);
  resolve?.(ok);
 }
 function pressQte(key: string) {
  if (!qte) return;
  if (key !== qte.seq[qte.idx]) { finishQte(false); return; }
  const nextIdx = qte.idx + 1;
  if (nextIdx >= qte.seq.length) finishQte(true);
  else setQte({ ...qte, idx: nextIdx });
 }
 async function doPotion() {
  if (busy || !inBattle || (stateRef.current?.potions ?? 0) <= 0) return;
  setBusy(true);
  const s: GameState = stateRef.current ?? defaultState();
  const heal = Math.round(stats.maxHp * 0.45);
  const hp = Math.min(stats.maxHp, s.hp + heal);
  const next: GameState = { ...s, hp, mana: Math.min(stats.maxMana, s.mana + 25), potions: s.potions - 1, specialCooldown: Math.max(0, s.specialCooldown - 1) };
  setState(next);
  addFloat("hero", `+${hp - s.hp} ❤`, "heal");
  setLog(`Poção usada! +${hp - s.hp} de vida. `);
  await sleep(650);
  await enemyCounter(next);
  setBusy(false);
 }

 function buyOrEquip(item: Item) {
  const owned = state!.owned.includes(item.id);
  if (!owned && state!.coins < item.price) return;
  const equipment = { ...state!.equipment, [item.slot]: item.id };
  const before = statsOf(state!);
  const after = statsOf(state!, equipment);
  const hp = Math.max(1, Math.min(after.maxHp, state!.hp + (after.maxHp - before.maxHp)));
  setState({
   ...state!, equipment, hp,
   coins: owned ? state!.coins : state!.coins - item.price,
   owned: owned ? state!.owned : [...state!.owned, item.id],
  });
  setLog(owned ? `${item.name} equipado! Visual atualizado no personagem · FC ${after.battlePower.toLocaleString("pt-BR")}.` : `Você comprou e equipou ${item.name}! Visual atualizado · FC ${after.battlePower.toLocaleString("pt-BR")}.`);
 }

 function newGame() {
  reset.mutate();
  setState(defaultState());
  setScreen("classes");
  setConfirmReset(false);
  setHeroPose("idle"); setEnemyPose("idle");
  setLog("Jogo novo! Nero Online — escolha sua classe, Nayton!");
 }


 /* ----- Cidade / Wartune actions ----- */
 function collectResources() {
  const now = Date.now();
  const elapsedHours = state!.lastCollectAt === 0 ? 1 : Math.min(12, Math.max(0.05, (now - state!.lastCollectAt) / 3600000));
  const daruGain = Math.round(40 * state!.buildings.fazenda * elapsedHours);
  const goldGain = Math.round(35 * state!.buildings.refinaria * elapsedHours);
  setState(bumpMission({ ...state!, daru: state!.daru + daruGain, gold: state!.gold + goldGain, lastCollectAt: now }, "coletar"));
  setLog(` Cidade coletada: +${daruGain} de daru da Fazenda e +${goldGain} de ouro da Refinaria!`);
 }
 function upgradeBuilding(id: BuildingId) {
  const lvl = state!.buildings[id];
  if (id !== "prefeitura" && lvl >= state!.buildings.prefeitura) {
   setLog(`A Prefeitura limita: upe a Prefeitura para o nível ${lvl + 1} antes!`);
   return;
  }
  const cost = buildingCost(id, lvl);
  if (state!.gold < cost) { setLog(`Falta ouro! Upar custa ${cost} de ouro. Colete na cidade ou vença batalhas.`); return; }
  setState(bumpMission({ ...state!, gold: state!.gold - cost, buildings: { ...state!.buildings, [id]: lvl + 1 } }, "upar"));
  setLog(` ${BUILDINGS.find((b) => b.id === id)?.name} subiu para o nível ${lvl + 1}!`);
 }
 function upgradeTech(id: TechId) {
  const lvl = state!.tech[id];
  if (lvl >= state!.buildings.academia) { setLog("Upe a Academia para pesquisar mais essa tecnologia!"); return; }
  const cost = techCost(lvl);
  if (state!.gold < cost) { setLog(`Falta ouro! Pesquisar custa ${cost} de ouro.`); return; }
  setState(bumpMission({ ...state!, gold: state!.gold - cost, tech: { ...state!.tech, [id]: lvl + 1 } }, "upar"));
  setLog(` Tecnologia ${TECHS.find((t) => t.id === id)?.name} nível ${lvl + 1}! Bônus aplicado no herói.`);
 }
 function recruitTroops(amount: number) {
  const t = troopOf(state!.troopId);
  const max = 5 + state!.buildings.quartel * 5;
  const can = Math.min(amount, max - state!.troopCount, Math.floor(state!.daru / t.cost));
  if (can <= 0) { setLog(state!.troopCount >= max ? `Quartel cheio! Upe o Quartel para caber mais de ${max} soldados.` : `Falta daru! Cada ${t.name} custa ${t.cost} de daru.`); return; }
  setState(bumpMission({ ...state!, daru: state!.daru - can * t.cost, troopCount: state!.troopCount + can }, "recrutar"));
  setLog(` +${can} ${t.name} recrutados! Agora são ${state!.troopCount + can} soldados.`);
 }
 function evolveTroops() {
  const costDaru = Math.round(120 * Math.pow(1.6, state!.troopLevel - 1));
  const costGold = Math.round(60 * Math.pow(1.6, state!.troopLevel - 1));
  if (state!.daru < costDaru || state!.gold < costGold) { setLog(`Evoluir tropas custa ${costDaru} de daru e ${costGold} de ouro.`); return; }
  setState(bumpMission({ ...state!, daru: state!.daru - costDaru, gold: state!.gold - costGold, troopLevel: state!.troopLevel + 1 }, "recrutar"));
  setLog(` Tropas evoluíram para o nível ${state!.troopLevel + 1}! Mais vida e dano.`);
 }
 function captureAstral() {
  if (state!.coins < ASTRAL_CAPTURE_COST) { setLog(`Capturar astral custa ${ASTRAL_CAPTURE_COST} NP.`); return; }
  const roll = Math.random();
  const rarity: Exclude<Rarity, "supremo"> = roll < 0.05 ? "lendario" : roll < 0.2 ? "epico" : roll < 0.5 ? "raro" : "comum";
  const type = ASTRAL_TYPES[Math.floor(Math.random() * ASTRAL_TYPES.length)]!;
  const astral = { uid: `astral-${Date.now()}-${Math.floor(Math.random() * 100000)}`, type: type.id, rarity, level: 1 };
  setState(bumpMission({ ...state!, coins: state!.coins - ASTRAL_CAPTURE_COST, astrals: [...state!.astrals, astral] }, "astral"));
  setLog(`✦ Você capturou ${type.name} ${RARITY_LABEL[rarity]}! ${astralBonusText(astral)}. Equipe num slot!`);
 }
 function toggleAstralSlot(uid: string) {
  const slots = [...state!.astralSlots];
  while (slots.length < 6) slots.push(null);
  const idx = slots.indexOf(uid);
  if (idx >= 0) {
   slots[idx] = null;
   setState({ ...state!, astralSlots: slots });
   setLog("Astral removido do slot.");
   return;
  }
  const unlocked = astralSlotsUnlocked(state!.level);
  const free = slots.findIndex((x, i) => x === null && i < unlocked);
  if (free < 0) { setLog(`Sem slot livre! Você tem ${unlocked} slots (sobe de nível para abrir mais, até 6).`); return; }
  slots[free] = uid;
  const a = state!.astrals.find((x) => x.uid === uid);
  setState({ ...state!, astralSlots: slots });
  if (a) setLog(`✦ ${astralTypeOf(a.type).name} equipado: ${astralBonusText(a)}!`);
 }
 function fuseAstral(uid: string) {
  const target = state!.astrals.find((a) => a.uid === uid);
  if (!target) return;
  const fodder = state!.astrals.find((a) => a.uid !== uid && !state!.astralSlots.includes(a.uid));
  if (!fodder) { setLog("Para fundir, precisa de outro astral fora dos slots para sacrificar."); return; }
  setState({
   ...state!,
   astrals: state!.astrals.filter((a) => a.uid !== fodder.uid).map((a) => (a.uid === uid ? { ...a, level: a.level + 1 } : a)),
  });
  setLog(`✦ Fusão! ${astralTypeOf(target.type).name} subiu para o nível ${target.level + 1}: ${astralBonusText({ ...target, level: target.level + 1 })}.`);
 }
 function sellItem(item: ItemDef) {
  if (item.price === 0) { setLog("Item inicial não pode ser vendido."); return; }
  const refund = Math.round(item.price * 0.4);
  const equipment = { ...state!.equipment };
  if (equipment[item.slot] === item.id) {
   if (item.slot === "weapon") equipment.weapon = `${cls.id}-arma-0`;
   else if (item.slot === "armor") equipment.armor = `${cls.id}-armadura-0`;
   else equipment[item.slot] = null;
  }
  setState({ ...state!, equipment, coins: state!.coins + refund, owned: state!.owned.filter((id) => id !== item.id) });
  setSelectedItemId(null);
  setLog(`Você vendeu ${item.name} por ${refund} NP.`);
 }
 function claimMission(m: Mission) {
  if ((state!.missionProgress[m.id] ?? 0) < m.goal || state!.missionsClaimed.includes(m.id)) return;
  setState({
   ...state!, gold: state!.gold + m.gold, daru: state!.daru + m.daru,
   coins: state!.coins + m.coins, honor: state!.honor + m.honor,
   missionsClaimed: [...state!.missionsClaimed, m.id],
  });
  setLog(` Missão completa! Recompensa: ${m.rewardText}.`);
 }


 /* Tabuleiro: recompensa entra no progresso principal */
 function applyBoardReward(win: boolean, coins: number, xp: number) {
  const cur = stateRef.current;
  if (!cur) return;
  setState({
   ...cur, coins: cur.coins + coins, xp: cur.xp + xp,
   boardWins: cur.boardWins + (win ? 1 : 0),
   boardLosses: cur.boardLosses + (win ? 0 : 1),
  });
  setLog(win
   ? `🏆 Tabuleiro vencido! +${coins} NP e +${xp} XP no seu progresso.`
   : `Tabuleiro: derrota, mas +${coins} NP e +${xp} XP de consolo.`);
 }

 /* Castelo de Magia: casa escolhida, pontos da Copa e recompensas no progresso */
 function chooseHouse(houseId: string) {
  const cur = stateRef.current;
  const house = houseOf(houseId);
  if (!cur || !house) return;
  setState({ ...cur, houseId });
  setLog(`${house.animal} ${house.name.toUpperCase()}! Você entrou para a casa ${house.name} — bônus ativo: ${house.bonusText}.`);
 }
 function applyCastleAward(award: CastleAward) {
  const cur = stateRef.current;
  if (!cur) return;
  const housePoints = { ...cur.housePoints };
  if (cur.houseId && award.points > 0) {
   housePoints[cur.houseId] = (housePoints[cur.houseId] ?? 0) + award.points;
   // As outras casas também pontuam nas atividades delas: a Copa continua viva.
   for (const other of ["grifinoria", "sonserina", "corvinal", "lufa-lufa"]) {
    if (other !== cur.houseId) housePoints[other] = (housePoints[other] ?? 0) + Math.floor(Math.random() * Math.max(2, award.points * 0.45));
   }
  }
  setState({
   ...cur,
   coins: cur.coins + award.coins,
   xp: cur.xp + award.xp,
   housePoints,
   learnedSpells: award.spellId && !cur.learnedSpells.includes(award.spellId) ? [...cur.learnedSpells, award.spellId] : cur.learnedSpells,
   spellCasts: cur.spellCasts + (award.spellId ? 1 : 0),
   quidditchWins: cur.quidditchWins + (award.quidditch === "win" ? 1 : 0),
   quidditchLosses: cur.quidditchLosses + (award.quidditch === "loss" ? 1 : 0),
   houseMilestones: award.milestoneId && !cur.houseMilestones.includes(award.milestoneId) ? [...cur.houseMilestones, award.milestoneId] : cur.houseMilestones,
  });
  setLog(award.label);
 }
 function castleRest() {
  const cur = stateRef.current;
  if (!cur) return;
  setState({ ...cur, hp: statsOf(cur).maxHp, mana: statsOf(cur).maxMana });
  setLog("🔥 Você descansou na lareira da sala comunal: vida e mana cheias!");
 }

 /* ===== Painel MOD (só do Nayton): libera tudo sem apagar o progresso ===== */
 function modApply(patch: Partial<GameState>, msg: string) {
  const cur = stateRef.current;
  if (!cur) return;
  const next = { ...cur, ...patch };
  const st = statsOf(next);
  setState({ ...next, hp: st.maxHp, mana: st.maxMana });
  setLog(msg);
 }
 function modItems() {
  const cur = stateRef.current; if (!cur) return;
  const clsId = cur.classId ?? "deus";
  const owned = [...new Set([...cur.owned, ...ITEMS.filter((i) => i.rarity === "lendario" || i.rarity === "supremo").map((i) => i.id)])];
  const equipment = { ...cur.equipment };
  (Object.keys(SUPREME_STATS) as Slot[]).forEach((slot) => { equipment[slot] = `${clsId}-ssss-${slot}`; });
  modApply({ owned, equipment, titleId: "ssss-supremo" },
   "👑 MOD: todos os itens lendários e SSSS Supremo liberados — set SSSS completo equipado!");
 }
 function modCollections() {
  modApply({
   modUnlocked: true,
   ownedSkins: SKINS.map((x) => x.id),
   ownedMounts: MOUNTS.map((x) => x.id),
   ownedSylphs: SYLPHS.map((x) => x.id),
   ownedGuardians: GUARDIANS.map((x) => x.id),
   ownedRunes: RUNES.map((x) => x.id),
   equippedRunes: RUNES.map((x) => x.id),
   titleId: "ssss-supremo",
  }, "👑 MOD: todas as skins, montarias, sylphs, guardiões, runas e títulos liberados!");
 }
 function modRich() {
  modApply({ coins: 99999999, gold: 99999999, daru: 99999999, honor: 9999999, kyanite: 99999999, potions: 9999 },
   "👑 MOD: NP infinito (99.999.999) + ouro, daru, honra, cianita e poções no talo!");
 }
 function modMaxLevel() {
  modApply({ level: 100, godMode: true },
   "👑 MOD: nível máximo 100, vida/mana cheias e Modo Deus ligado!");
 }
 function modAll() {
  const cur = stateRef.current; if (!cur) return;
  const clsId = cur.classId ?? "deus";
  const equipment = { ...cur.equipment };
  (Object.keys(SUPREME_STATS) as Slot[]).forEach((slot) => { equipment[slot] = `${clsId}-ssss-${slot}`; });
  modApply({
   modUnlocked: true, level: 100, godMode: true,
   coins: 99999999, gold: 99999999, daru: 99999999, honor: 9999999, kyanite: 99999999, potions: 9999,
   owned: ITEMS.map((i) => i.id), equipment,
   ownedSkins: SKINS.map((x) => x.id), ownedMounts: MOUNTS.map((x) => x.id),
   ownedSylphs: SYLPHS.map((x) => x.id), ownedGuardians: GUARDIANS.map((x) => x.id),
   ownedRunes: RUNES.map((x) => x.id), equippedRunes: RUNES.map((x) => x.id),
   titleId: "ssss-supremo",
   unlockedRegions: REGIONS.map((r) => r.id),
   dungeonsDone: DUNGEONS.map((d) => d.id),
   learnedSpells: SPELLS.map((x) => x.id),
   buildings: { prefeitura: 30, quartel: 30, academia: 30, fazenda: 30, refinaria: 30, arena: 30 },
   tech: { ataque: 30, defesa: 30, vida: 30, critico: 30 },
  }, "👑 MOD: TUDO desbloqueado — SSSS, skins, montarias, títulos, regiões, feitiços, NP infinito e nível 100!");
 }

 /* Mundo expandido: viajar entre regiões pelos portais ou pela barra */
 function travelRegion(regionId: string) {
  const cur = stateRef.current;
  if (!cur) return;
  const region = regionOf(regionId);
  if (cur.level < region.unlockLevel) {
   setLog(`🔒 ${region.name} libera no nível ${region.unlockLevel}. Você está no nível ${cur.level} — vença batalhas para subir!`);
   return;
  }
  const isNew = !cur.unlockedRegions.includes(region.id);
  setState({
   ...cur, currentRegion: region.id,
   unlockedRegions: isNew ? [...cur.unlockedRegions, region.id] : cur.unlockedRegions,
  });
  setNpcDialog(null);
  setLog(isNew
   ? `✦ Nova região desbloqueada: ${region.name}! ${region.desc}`
   : `${region.icon} Você chegou a ${region.name}. ${region.desc}`);
 }

 doAttackRef.current = doAttack;

 return (
  <OneScreen maxWidth="42rem" className="bg-[var(--bg)] text-white">
   {/* Barra do herói */}
   <header className="px-2 pt-2">
    <div className="ornate-frame relative px-2 pb-2 pt-1.5">
     <div className="flex items-center gap-2">
      <button type="button" onClick={() => { setScreen("equipment"); setLog("Escolha a foto do seu personagem aqui embaixo — ou envie a sua foto."); }}
       aria-label="Foto do personagem. Toque para escolher outra foto ou enviar a sua"
       className="relative h-[64px] w-[54px] shrink-0 overflow-hidden border-2 border-[#c9a227] bg-gradient-to-b from-[#33165e] to-[#0a0618] shadow-[inset_0_0_18px_rgba(0,0,0,0.8),0_0_14px_rgba(201,162,39,0.45)] transition active:scale-95 sm:h-[72px] sm:w-[60px]">
       <PortraitView state={state} classId={cls.id} />
       <span className="absolute bottom-0 left-0 bg-[#c9a227] px-1.5 text-[11px] font-black text-black">Nv {state.level}</span>
       <span className="absolute right-0 top-0 bg-black/75 px-1 text-[10px] font-black text-[#ffe9a8]" aria-hidden="true">✎</span>
      </button>
      <div className="min-w-0 flex-1">
       {titleOf(state.titleId) && <p className="truncate text-[10px] font-black uppercase tracking-wider" style={{ color: RARITY_COLOR[titleOf(state.titleId)!.rarity], textShadow: `0 0 8px ${RARITY_COLOR[titleOf(state.titleId)!.rarity]}` }}>✦ {titleOf(state.titleId)!.name} ✦</p>}
       <p className="truncate text-sm font-black leading-tight">{cls.id === "deus" ? "Nero · Nayton" : "Nayton"} {state.classId ? `· ${cls.name}` : ""}</p>
       <p className="text-[11px] font-black uppercase tracking-wide text-[#e8c96a]">FC · Força de Combate <span className="fame-glow text-base text-[#ffc93c]">{stats.battlePower.toLocaleString("pt-BR")}</span>{state.godMode ? <span className="text-[#ffe9a8]"> · Modo Deus</span> : null}</p>
       <div className="mt-0.5 flex items-center gap-1.5">
        <span className="w-8 text-[9px] font-black text-[#7be2a8]">VIDA</span>
        <div className="h-3 flex-1 overflow-hidden border border-black bg-black/80" role="progressbar" aria-valuenow={state.godMode ? 100 : Math.round((state.hp / stats.maxHp) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Barra de vida do herói">
         <div className="h-full bg-gradient-to-r from-[#14532d] via-[#22a355] to-[#7be2a8] transition-all duration-500" style={{ width: `${state.godMode ? 100 : Math.max(0, (state.hp / stats.maxHp) * 100)}%` }} />
        </div>
        <span className="text-[10px] font-bold">{state.godMode ? "∞" : `${Math.ceil(state.hp)}/${stats.maxHp}`}</span>
       </div>
       <div className="mt-0.5 flex items-center gap-1.5">
        <span className="w-8 text-[9px] font-black text-[#7dd3fc]">MANA</span>
        <div className="h-2.5 flex-1 overflow-hidden border border-black bg-black/80" role="progressbar" aria-valuenow={Math.round((state.mana / stats.maxMana) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Barra de mana">
         <div className="h-full bg-gradient-to-r from-[#1e3a8f] via-[#2563eb] to-[#38e1ff] transition-all duration-500" style={{ width: `${Math.min(100, (state.mana / stats.maxMana) * 100)}%` }} />
        </div>
        <span className="text-[10px] font-bold">{Math.floor(state.mana)}/{stats.maxMana}</span>
       </div>
       <p className="mt-0.5 truncate text-[10px] font-black text-[var(--dim)]">
        <span className="text-[#e8c96a]">{state.coins.toLocaleString("pt-BR")} NP</span> · <span className="text-[#ffd76a]">{state.gold.toLocaleString("pt-BR")} ouro</span> · <span className="text-[#c084fc]">{state.daru.toLocaleString("pt-BR")} daru</span> · <span className="text-[#7dd3fc]">{state.kyanite.toLocaleString("pt-BR")} cianita</span> · <span className="text-[#7be2a8]">{state.honor.toLocaleString("pt-BR")} honra</span>
       </p>
      </div>
     </div>
    </div>
    <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen}
     className="premium-btn mt-1.5 w-full py-2 text-sm font-black uppercase tracking-[0.2em]">☰ Menu</button>
   </header>

   {menuOpen && (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/72 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Menu de opções do Nero Online"
     onClick={() => setMenuOpen(false)}>
     <div className="premium-panel menu-in max-h-[92dvh] w-full max-w-md overflow-y-auto p-4 pb-safe" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-3 pb-2">
       <span className="relative h-16 w-14 shrink-0 overflow-hidden border-2 border-[#c9a227] bg-[#0a0618]">
        <PortraitView state={state} classId={cls.id} />
       </span>
       <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-black text-[#ffe9a8]">{cls.id === "deus" ? "Nero · Nayton" : "Nayton"} · {cls.name} · Nv {state.level}</span>
        <span className="block text-xs font-black uppercase tracking-wide text-[#e8c96a]">FC {stats.battlePower.toLocaleString("pt-BR")} · {state.coins.toLocaleString("pt-BR")} Neropod (NP) · {state.gold.toLocaleString("pt-BR")} ouro</span>
       </span>
       <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fechar o menu de opções"
        className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#c9a227] bg-black/70 text-lg font-black text-[#ffe9a8]">✕</button>
      </div>
      <p className="pb-1 pt-1 text-[10px] font-black uppercase tracking-[0.22em] text-[#e8c96a]">Jogar agora</p>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Jogar agora">
       {([
        ["cidade", "♜", "Mundo / Capital", "8 regiões exploráveis"],
        ["castelo", "🏰", "Castelo de Magia", houseOf(state.houseId) ? `${houseOf(state.houseId)!.animal} ${houseOf(state.houseId)!.name} · casas, feitiços e quadribol` : "Harry Potter: casas, feitiços e quadribol"],
        ["tabuleiro", "🎲", "Tabuleiro", "Ludo insano valendo NP"],
        ["battle", "⚔", "Caçar no Mapa", state.phase === "battle" ? "continuar a luta" : "andar, lutar e dropar 100%"],
       ] as [Screen, string, string, string][]).map(([target, icon, label, sub]) => (
        <button key={target} type="button" aria-current={screen === target ? "page" : undefined}
         aria-label={`${label}: ${sub}`}
         onClick={() => {
          setMenuOpen(false);
          if (target === "battle" && state.phase !== "battle") {
           setScreen("cidade");
           setLog("⚔ Caça dinâmica: ande pelo mapa e encoste nos mobs e no chefão — drop de item 100% a cada vitória, sem menu de dungeon!");
          } else setScreen(target);
         }}
         className={`flex min-h-[72px] flex-col items-center justify-center gap-0.5 border-2 px-2 py-2 text-center transition active:scale-95 ${screen === target ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_14px_rgba(255,201,60,0.45)]" : target === "castelo" ? "border-[#c9a227] bg-gradient-to-b from-[#2a1656] to-black/70 text-[#ffe9a8]" : "border-[#4a3a8f] bg-black/55 text-[#e9d5ff]"}`}>
         <span className="text-2xl leading-none" aria-hidden="true">{icon}</span>
         <span className="text-[12px] font-black uppercase leading-tight tracking-wide">{label}</span>
         <span className="text-[10px] font-bold leading-tight text-[var(--dim)]">{sub}</span>
        </button>
       ))}
      </div>
      {([
       ["Aventuras", [["equipe", "⚑", "Sala de Equipe"], ["arena", "♞", "Ranking"], ["missoes", "☰", "Missões"]]],
       ["Personagem", [["equipment", "♟", "Personagem"], ["classes", "✦", "Classe"], ["skins", "✿", "Roupas / Skins"], ["titulos", "♛", "Títulos"], ["habilidades", "✧", "Habilidades"], ["ferreiro", "♨", "Ferreiro"]]],
       ["Companheiros", [["sylph", "❀", "Sylph"], ["guardioes", "魂", "Guardiões (Pet)"], ["montarias", "◆", "Montarias"], ["astrals", "★", "Astrals"]]],
      ] as [string, [Screen, string, string][]][]).map(([section, items]) => (
       <div key={section}>
        <p className="pb-1 pt-2 text-[10px] font-black uppercase tracking-[0.22em] text-[#e8c96a]">{section}</p>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={section}>
        {items.map(([target, icon, label]) => (
        <button key={target} type="button" aria-current={screen === target ? "page" : undefined}
         onClick={() => { setMenuOpen(false); setScreen(target); }}
         className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 border px-1 py-1.5 text-center transition active:scale-95 ${screen === target ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_14px_rgba(255,201,60,0.45)]" : "border-[#4a3a8f] bg-black/55 text-[#e9d5ff]"}`}>
         <span className="text-lg leading-none" aria-hidden="true">{icon}</span>
         <span className="text-[10.5px] font-black uppercase leading-tight tracking-wide">{label}</span>
        </button>
        ))}
        </div>
       </div>
      ))}
      <div className="grid grid-cols-2 gap-1.5 pt-2" role="group" aria-label="Opções de jogo">
       <button type="button" aria-pressed={state.godMode} aria-label={`Modo Deus: ${state.godMode ? "ativo" : "desligado"}. Toque para ${state.godMode ? "desligar" : "ligar"}`}
        onClick={() => { setState({ ...state, godMode: !state.godMode }); setLog(state.godMode ? "Modo Deus desligado. Agora é na raça." : "MODO DEUS ATIVO. Vida infinita e dano 9999."); }}
        className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 border px-1 py-2 text-center transition active:scale-95 ${state.godMode ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8]" : "border-[#4a3a8f] bg-black/55 text-[#e9d5ff]"}`}>
        <span className="text-xl leading-none" aria-hidden="true">✦</span>
        <span className="text-[10.5px] font-black uppercase leading-tight tracking-wide">Modo Deus {state.godMode ? "ativo" : "desligado"}</span>
       </button>
       <button type="button" aria-pressed={autoBattle} onClick={() => setAutoBattle(!autoBattle)}
        className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 border px-1 py-2 text-center transition active:scale-95 ${autoBattle ? "border-[#4ade80] bg-[#12291a] text-[#a7f3c4]" : "border-[#4a3a8f] bg-black/55 text-[#e9d5ff]"}`}>
        <span className="text-xl leading-none" aria-hidden="true">▶</span>
        <span className="text-[10.5px] font-black uppercase leading-tight tracking-wide">Auto-batalha {autoBattle ? "ligada" : "desligada"}</span>
       </button>
      </div>
      <p className="pb-1 pt-3 text-[10px] font-black uppercase tracking-[0.22em] text-[#ff2ea6]">👑 Painel MOD · só Nayton</p>
      <button type="button" aria-expanded={modOpen} aria-label={modOpen ? "Fechar o Painel MOD" : "Abrir o Painel MOD: desbloquear tudo, itens SSSS, NP infinito, nível máximo"}
       onClick={() => setModOpen(!modOpen)}
       className="w-full border-2 border-[#ff2ea6] bg-gradient-to-b from-[#4a0a33] to-black/80 py-2.5 text-sm font-black uppercase tracking-widest text-[#ffb3e2] shadow-[0_0_18px_rgba(255,46,166,0.45)]">
       {modOpen ? "✕ Fechar Painel MOD" : "👑 Painel MOD — liberar tudo"}
      </button>
      {modOpen && (
       <div className="grid grid-cols-2 gap-1.5 pt-1.5" role="group" aria-label="Painel MOD do Nayton">
        {([
         ["🔓 Desbloquear TUDO", modAll, "SSSS, skins, montarias, títulos, regiões, feitiços, NP infinito e nível 100"],
         ["👑 Lendários + SSSS", modItems, "Todos os itens lendários e o set SSSS Supremo equipado"],
         ["💎 NP infinito", modRich, "99.999.999 NP e todos os recursos no talo"],
         ["⬆ Nível máximo", modMaxLevel, "Nível 100, vida/mana cheias e Modo Deus"],
         ["✿ Skins/Montarias/Títulos", modCollections, "Todas as skins, montarias, sylphs, guardiões, runas e títulos"],
         ["✚ Vida e mana cheias", () => modApply({}, "👑 MOD: vida e mana restauradas!"), "Restaura vida e mana na hora"],
        ] as [string, () => void, string][]).map(([label, fn, sub]) => (
         <button key={label} type="button" onClick={fn} aria-label={`MOD: ${label}. ${sub}`}
          className="border border-[#ff2ea6]/70 bg-black/65 px-2 py-2.5 text-center transition active:scale-95">
          <span className="block text-[12px] font-black uppercase leading-tight text-[#ffb3e2]">{label}</span>
          <span className="block pt-0.5 text-[10px] font-bold leading-tight text-[var(--dim)]">{sub}</span>
         </button>
        ))}
        <p className="col-span-2 text-center text-[10px] font-bold text-[var(--dim)]">O MOD só adiciona — seu progresso nunca é apagado.</p>
       </div>
      )}
      <button type="button" onClick={() => { setMenuOpen(false); setConfirmReset(true); }}
       className="mt-2 w-full border border-[#7a2a3a] bg-black/60 py-2 text-[11px] font-black uppercase tracking-wide text-[#ff8a9a]">Novo jogo (apagar progresso)</button>
     </div>
    </div>
   )}

   <OneScreen.Fill scroll={screen !== "battle"} className="px-3 pb-2">
    {screen === "castelo" && (
     <Castelo
      heroName={cls.id === "deus" ? "Nero · Nayton" : "Nayton"}
      heroImg={state.portraitData ?? neroDragao}
      houseId={state.houseId}
      housePoints={state.housePoints}
      learnedSpells={state.learnedSpells}
      spellCasts={state.spellCasts}
      quidditchWins={state.quidditchWins}
      quidditchLosses={state.quidditchLosses}
      houseMilestones={state.houseMilestones}
      onChooseHouse={chooseHouse}
      onAward={applyCastleAward}
      onRest={castleRest}
      onExit={() => setScreen("cidade")}
     />
    )}

    {screen === "tabuleiro" && (
     <Tabuleiro
      heroName={cls.id === "deus" ? "Nero · Nayton" : "Nayton"}
      heroImg={state.portraitData ?? neroDragao}
      wins={state.boardWins}
      losses={state.boardLosses}
      onReward={applyBoardReward}
      onExit={() => setScreen("cidade")}
     />
    )}

    {screen === "classes" && (() => {
     const preview = CLASSES.find((c) => c.id === (previewClass ?? state.classId ?? "deus")) ?? CLASSES[4]!;
     const statRows: [string, number, number, string][] = [
      ["Vida", preview.hp, 210, "#ff5d7a"], ["Força", preview.strength, 25, "#ff8a3c"],
      ["Defesa", preview.defense, 10, "#38b6ff"], ["Crítico", Math.round(preview.crit * 100), 40, "#ffc93c"],
      ["Velocidade", preview.speed, 32, "#4ade80"],
     ];
     return (
     <section aria-label="Escolher classe" className="screen-in pb-4">
      <h1 className="premium-title pt-2 text-center text-[26px] font-black uppercase leading-tight">Escolha sua Classe</h1>
      <p className="pb-2 text-center text-xs font-bold text-[var(--dim)]">Toque num personagem para ver os detalhes. Trocar depois não perde o progresso.</p>

      {/* Fileira de heróis alinhados, estilo Legend Online: clicou, selecionou */}
      <div className="ornate-frame relative overflow-hidden" role="radiogroup" aria-label="Classes disponíveis">
       <CapitalScene />
       <div className="relative grid grid-cols-5 items-end gap-1 px-1.5 pt-3 sm:gap-2 sm:px-3">
        {CLASSES.map((c) => {
         const selected = preview.id === c.id;
         const current = state.classId === c.id;
         return (
          <button key={c.id} type="button" role="radio" aria-checked={selected}
           aria-label={`Selecionar classe ${c.name}${current ? ", sua classe atual" : ""}`}
           onClick={() => setPreviewClass(c.id)}
           className={`relative flex flex-col items-center rounded-t-[40px] border-2 px-0.5 pb-1.5 pt-1 transition-all duration-200 ${selected ? "z-[2] -translate-y-1.5 border-[#ffc93c] bg-black/45 shadow-[0_0_22px_rgba(255,201,60,0.55)]" : "border-white/15 bg-black/30 opacity-75"}`}>
           {current && <span className="absolute -top-2 left-1/2 z-[3] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#14532d] px-1.5 py-px text-[8px] font-black uppercase text-[#a7f3c4]">Atual</span>}
           <span className={`block w-full ${selected ? "h-[128px] sm:h-[190px]" : "h-[114px] sm:h-[168px]"} transition-all duration-200`}>
            <HeroFigure classId={c.id} godGlow={c.id === "deus"} skinId={selected ? state.skinId : c.id === "guerreiro" ? "cavaleiro" : c.id === "mago" ? "arcano" : c.id === "arqueiro" ? "cacador" : c.id === "assassino" ? "supremo" : "street"} foot zoom={1.4} />
           </span>
           <span className={`mt-0.5 w-full whitespace-nowrap rounded px-0 py-0.5 text-center text-[8.5px] font-black uppercase leading-tight tracking-tight sm:text-xs ${selected ? "bg-[#ffc93c] text-[#2a1c00]" : "bg-black/70 text-[#e9d5ff]"}`}>
            {c.name}
           </span>
          </button>
         );
        })}
       </div>
       <div className="arena-ground relative h-6 w-full" aria-hidden="true" />
      </div>

      {/* Detalhes padronizados da classe selecionada */}
      <div className="premium-panel mt-2.5 p-3" aria-label={`Detalhes da classe ${preview.name}`}>
       <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl font-black" style={{ color: preview.color }}>Nero · {preview.name}</h2>
        <span className="shrink-0 text-[11px] font-black uppercase tracking-wide text-[#e8c96a]">Especial: {preview.specialName}</span>
       </div>
       <p className="text-sm text-[var(--dim)]">{preview.desc} {preview.specialDesc}</p>
       <div className="grid grid-cols-1 gap-1.5 py-2.5 min-[420px]:grid-cols-2">
        {statRows.map(([label, value, max, color]) => (
         <div key={label} className="flex items-center gap-2" aria-label={`${label}: ${value}`}>
          <span className="w-[88px] shrink-0 whitespace-nowrap text-[10.5px] font-black uppercase tracking-wide text-[#c4b5fd]">{label}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/70">
           <span className="block h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
          </span>
          <span className="w-8 shrink-0 text-right text-xs font-black text-white">{label === "Crítico" ? `${value}%` : value}</span>
         </div>
        ))}
       </div>
       <div className="flex flex-wrap gap-1.5 pb-2.5" aria-label={`Skills de ${preview.name}`}>
        {CLASS_SKILLS[preview.id].map((sk) => (
         <span key={sk.id} className="rounded-full border px-2 py-0.5 text-[10.5px] font-black text-white"
          style={{ borderColor: ELEMENT_COLOR[sk.element], background: `${ELEMENT_COLOR[sk.element]}33` }}>
          {sk.icon} {sk.name}
         </span>
        ))}
       </div>
       <button type="button" onClick={() => chooseClass(preview.id)}
        className="premium-btn block w-full py-3.5 text-base font-black uppercase tracking-wide">
        {state.classId === preview.id ? `Continuar como ${preview.name}` : `Confirmar ${preview.name} e entrar`}
       </button>
      </div>

      <details className="premium-panel mt-2.5 p-3">
       <summary className="cursor-pointer text-center text-sm font-black uppercase tracking-wide text-[#e8c96a]">Foto do personagem</summary>
       <p className="py-2 text-center text-xs font-bold text-[var(--dim)]">Escolha um retrato ou envie a sua foto — ela aparece no topo do jogo e no pódio.</p>
       <PortraitPicker state={state}
        onPick={(id) => { setState({ ...state, portraitId: id }); setLog("Foto do personagem atualizada!"); }}
        onUpload={(dataUrl) => { setState({ ...state, portraitId: "custom", portraitData: dataUrl }); setLog("Sua foto virou a foto do personagem!"); }}
        onRemoveCustom={() => { setState({ ...state, portraitId: "nero-anime", portraitData: null }); setLog("Foto enviada removida. Retrato Nero Anime em uso."); }} />
      </details>

      <div className="ornate-frame mt-2.5 p-3" aria-label="Evolução de classe por estágios até Deus">
       <p className="pb-2 text-center text-xs font-black uppercase tracking-wider text-[#e8c96a]">Evolução — caminho até Deus · Fama {fameScore(state).toLocaleString("pt-BR")} pts · Rank #{fameRank(state)}</p>
       <div className="grid grid-cols-5 gap-1 text-center">
        {([["Aprendiz", 1], ["Caçador", 5], ["Mestre", 10], ["Lenda", 15], ["DEUS", 20]] as [string, number][]).map(([stage, lvl], i) => {
         const reached = cls.id === "deus" || state.level >= lvl;
         const current = cls.id === "deus" ? i === 4 : state.level >= lvl && (i === 4 || state.level < [1, 5, 10, 15, 20][i + 1]!);
         return (
          <div key={stage} className={`border px-0.5 py-1.5 ${current ? "border-[#ffc93c] bg-[#3a2700] shadow-[0_0_14px_rgba(255,201,60,0.55)]" : reached ? "border-[#7c3aed] bg-[#241145]" : "border-[#4a3a8f] bg-black/50 opacity-60"}`}>
           <p className={`truncate text-[10px] font-black uppercase ${i === 4 ? "text-[#ffc93c]" : "text-white"}`}>{stage}</p>
           <p className="text-[9px] font-bold text-[var(--dim)]">Nv {lvl}+</p>
          </div>
         );
        })}
       </div>
      </div>
     </section>
     ); })()}

    {screen === "mobs" && (
     <section aria-label="Templo dos Heróis: escolha de mapa" className="screen-in">
      {/* Sala do templo: sua party grande na frente, portais ao redor — clicou, lutou */}
      <div className="ornate-frame relative overflow-hidden" aria-label="Sala do Templo dos Heróis com seu herói, sylph e guardião">
       <CapitalScene />
       <div className="relative px-3 pt-3 text-center">
        <h1 className="premium-title text-2xl font-black uppercase tracking-wide sm:text-3xl">Templo dos Heróis</h1>
        <p className="text-xs font-bold text-[#e9d5ff]" style={{ textShadow: "0 2px 6px #000" }}>
         Nível <b className="text-[#ffc93c]">{state.level}</b> · FC <b className="text-[#ffc93c]">{stats.battlePower.toLocaleString("pt-BR")}</b> — toque num portal para entrar e lutar
        </p>
       </div>
       <div className="relative mx-auto flex h-[240px] max-w-xl items-end justify-center sm:h-[290px]">
        <div className="relative z-[2] -mr-6 h-[72%] w-[34%] max-w-[170px]">
         <SylphFigure sylphId={state.sylphId} awakened={state.sylphCharge >= 100} />
         <span className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-2 py-px text-[10px] font-black text-[#a5f3fc]">{sylphOf(state.sylphId).name.split(",")[0]}</span>
        </div>
        <div className="relative z-[3] h-full w-[52%] max-w-[280px]">
         <HeroFigure classId={cls.id} godGlow={state.godMode} skinId={state.skinId} foot gearState={state} />
         <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#ffc93c] bg-black/80 px-2.5 py-px text-[11px] font-black text-[#ffe9a8]">
          {cls.id === "deus" ? "Nero · Nayton" : "Nayton"} · {cls.name} Nv {state.level}
         </span>
        </div>
        <div className="relative z-[2] -ml-6 h-[78%] w-[34%] max-w-[170px]">
         <GuardianFigure guardianId={state.guardianId} />
         <span className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-2 py-px text-[10px] font-black text-[#e9d5ff]">{guardianOf(state.guardianId).name.split(",")[0]}</span>
        </div>
       </div>
       <div className="arena-ground relative h-7 w-full" aria-hidden="true" />
      </div>

      <h2 className="pb-1 pt-4 text-xl font-black">Portais de Dungeon</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Chefão turbinado no fim. Completar libera skin de recompensa. Toque no portal para entrar.</p>
      <div className="mb-4 grid grid-cols-2 gap-2.5">
       {DUNGEONS.map((d) => {
        const done = state.dungeonsDone.includes(d.id);
        const locked = state.level < d.unlockLevel;
        const reward = skinOf(d.skinRewardId);
        return (
         <button key={d.id} type="button" disabled={locked || !state.classId}
          onClick={() => startDungeon(d)}
          aria-label={`Entrar na dungeon ${d.name}${locked ? `, libera no nível ${d.unlockLevel}` : ""}`}
          className={`relative overflow-hidden rounded-t-[64px] border-2 text-center transition active:scale-[0.97] disabled:opacity-60 ${done ? "border-[#4ade80]" : "border-[#c05cff]"}`}
          style={{ background: "linear-gradient(180deg,#2e1065 0%,#150d2b 58%,#07040f 100%)", boxShadow: done ? "0 0 18px rgba(74,222,128,.35)" : "0 0 18px rgba(192,92,255,.4)" }}>
          <span className="mx-auto block h-32 w-full max-w-[150px] pt-2 sm:h-40">
           <MobFigure mobId={d.mobId} />
          </span>
          <span className="block px-2 pb-2.5">
           <span className="block text-sm font-black leading-tight text-white">{done ? "✅ " : ""}{d.name}</span>
           <span className="block text-[11px] font-bold text-[#38e1ff]">{d.map} · Nv {d.unlockLevel}+</span>
           <span className="block text-[11px] font-bold text-[#ffe9a8]">{locked ? `🔒 Nível ${d.unlockLevel}` : `Skin ${reward.name} · +${d.gold} ouro`}</span>
          </span>
         </button>
        );
       })}
      </div>

      <h2 className="pb-1 text-xl font-black">Portais dos Mapas</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Mob derrotado volta mais forte e paga mais. Chefões gigantes nos portais vermelhos.</p>
      <div className="grid grid-cols-2 gap-2.5 pb-4">
       {MOBS.map((m, idx) => {
        const defeats = state.mobWins[m.id] ?? 0;
        const ms = mobStats(m, defeats);
        const locked = state.level < m.unlockLevel;
        const zone = idx === 0 ? "Floresta Sombria" : idx === 3 ? "Ruínas Amaldiçoadas" : idx === 5 ? "Covil dos Chefões" : null;
        return (
         <>
         {zone && <h3 key={`zone-${zone}`} className="col-span-full pt-2 text-base font-black uppercase tracking-wide text-[#c084fc]">{zone}</h3>}
         <button key={m.id} type="button" disabled={locked || !state.classId}
          onClick={() => startBattle(m.id)}
          aria-label={`Lutar contra ${m.name}${m.boss ? ", chefão" : ""}${locked ? `, libera no nível ${m.unlockLevel}` : ""}`}
          className={`relative overflow-hidden rounded-t-[64px] border-2 text-center transition active:scale-[0.97] disabled:opacity-60 ${m.boss ? "border-[#ff4757]" : "border-[#4a3a8f]"}`}
          style={{ background: m.boss ? "linear-gradient(180deg,#4a0e1e 0%,#1c0a20 58%,#07040f 100%)" : "linear-gradient(180deg,#241a4d 0%,#12082a 58%,#07040f 100%)", boxShadow: m.boss ? "0 0 20px rgba(255,71,87,.45)" : "0 0 14px rgba(124,58,237,.3)" }}>
          {m.boss && <span className="absolute left-1/2 top-1.5 z-[2] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#7a0a1e] px-2 py-px text-[10px] font-black uppercase tracking-wider text-[#ffd7dd]">⚠ Chefão</span>}
          <span className={`mx-auto block w-full pt-2 ${m.boss ? "h-40 max-w-[190px] sm:h-48" : "h-32 max-w-[150px] sm:h-40"} ${locked ? "grayscale" : ""}`}>
           <MobFigure mobId={m.id} />
          </span>
          <span className="block px-2 pb-2.5">
           <span className="block text-sm font-black leading-tight text-white">{m.name}</span>
           <span className="block text-[11px] font-bold text-[var(--dim)]">Vida {ms.hp.toLocaleString("pt-BR")} · Dano {ms.damage}{defeats > 0 ? ` · derrotado ${defeats}x` : ""}</span>
           <span className="block text-[11px] font-black text-[#38e1ff]">{locked ? `🔒 Nível ${m.unlockLevel}` : `+${ms.xp} XP · +${ms.coins} NP`}</span>
          </span>
         </button>
         </>
        );
       })}
      </div>
      {!state.classId && <p className="py-3 text-center font-bold text-[var(--accent)]">Primeiro escolha sua classe na aba Classe!</p>}
     </section>
    )}

    {screen === "equipment" && (
     <section aria-label="Personagem, equipamentos e inventário">
      <h1 className="py-2 text-center text-2xl font-black">Personagem</h1>
      <p className="pb-2 text-center text-sm font-bold" role="status">{log}</p>
      <div className="mx-auto mb-3 grid w-full max-w-xl grid-cols-4 gap-1.5" aria-label="Personalizar o personagem">
       {([["skins", "♟ Skins"], ["montarias", "♞ Montarias"], ["sylph", "✦ Sylph"], ["equipment", "✦ Asas"]] as [Screen, string][]).map(([target, label]) => (
        <button key={label} type="button"
         onClick={() => { if (label.includes("Asas")) { setShopSlot("wings"); setLog("Escolha suas asas na loja aqui embaixo — elas aparecem nas costas do personagem!"); } else setScreen(target); }}
         aria-label={label.includes("Asas") ? "Ver asas equipáveis na loja" : `Abrir ${label}`}
         className="ornate-btn px-1 py-2.5 text-[12px] font-black">{label}</button>
       ))}
      </div>
      {/* Personagem no centro com slots ao redor, estilo MMORPG clássico */}
      <div className="mb-3 rounded-md border-2 border-[var(--border)] bg-gradient-to-b from-[#241145] via-[var(--surface)] to-[#12082a] p-3">
       <div className="text-center">
        {(() => { const ht = heroTitleOf(state); return (
         <p className="title-plate mx-auto inline-block rounded-full border px-3 py-0.5 text-[12px] font-black uppercase tracking-wide"
          style={{ color: ht.color, borderColor: ht.color, background: "rgba(5,2,16,0.8)", textShadow: `0 0 10px ${ht.color}`, boxShadow: `0 0 14px ${ht.color}55` }}
          aria-label={ht.equipped ? `Título equipado: ${ht.text}` : `Epíteto da classe: ${ht.text}. Equipe um título para trocar`}>
          ✦ {ht.text} ✦
         </p> ); })()}
        <p className="pt-1 text-base font-black">
         {cls.id === "deus" ? "Nero · Nayton" : "Nayton"} · {cls.name} · Nv {state.level}
        </p>
        <button type="button" onClick={() => setScreen("titulos")} className="ornate-btn mt-1 px-3 py-1 text-[11px] font-black uppercase tracking-wide"
         aria-label={state.titleId ? "Trocar o título equipado" : "Equipar um título para aparecer acima do personagem"}>
         {state.titleId ? "Trocar título" : "Equipar título"}
        </button>
       </div>
       <div className="mx-auto mt-2 grid w-full max-w-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div className="grid gap-2">
         {(["helmet", "weapon", "ring"] as Slot[]).map((slot) => {
          const it = itemOf(state.equipment[slot]);
          return (
           <button key={slot} type="button" onClick={() => it && setSelectedItemId(it.id)} aria-label={it ? `${SLOT_LABEL[slot]}: ${it.name}. Toque para ver detalhes` : `${SLOT_LABEL[slot]}: vazio`} className="border-2 p-2 text-center" style={{ borderColor: it ? RARITY_COLOR[it.rarity] : "var(--border)", background: it ? `radial-gradient(circle at 50% 30%, ${RARITY_COLOR[it.rarity]}44, rgba(0,0,0,0.72) 80%)` : "rgba(0,0,0,0.45)", boxShadow: it ? `inset 0 0 12px ${RARITY_COLOR[it.rarity]}66` : undefined }}>
            <span className="flex justify-center" aria-hidden="true">{it ? <ItemIcon item={it} size={46} /> : <span className="flex h-[46px] items-center text-2xl opacity-50">{SLOT_ICON[slot]}</span>}</span>
            <span className="block whitespace-nowrap text-[9px] font-black uppercase tracking-tight text-[var(--dim)]">{SLOT_LABEL[slot]}</span>
            <span className="block text-[11px] font-black leading-tight" style={{ color: it ? RARITY_COLOR[it.rarity] : undefined }}>{it ? it.name : "Vazio"}</span>
           </button>
          );
         })}
        </div>
        <div className="relative aspect-[4/5] w-[44vw] max-w-72 shrink-0 overflow-hidden border border-[#8a6a10] bg-black/60 sm:w-72"><CapitalScene />
         <div className="absolute inset-0"><HeroFigure classId={cls.id} godGlow={state.godMode} skinId={state.skinId} foot gearState={state} /></div>
        </div>
        <div className="grid gap-2">
         {(["armor", "accessory", "boots"] as Slot[]).map((slot) => {
          const it = itemOf(state.equipment[slot]);
          return (
           <button key={slot} type="button" onClick={() => it && setSelectedItemId(it.id)} aria-label={it ? `${SLOT_LABEL[slot]}: ${it.name}. Toque para ver detalhes` : `${SLOT_LABEL[slot]}: vazio`} className="border-2 p-2 text-center" style={{ borderColor: it ? RARITY_COLOR[it.rarity] : "var(--border)", background: it ? `radial-gradient(circle at 50% 30%, ${RARITY_COLOR[it.rarity]}44, rgba(0,0,0,0.72) 80%)` : "rgba(0,0,0,0.45)", boxShadow: it ? `inset 0 0 12px ${RARITY_COLOR[it.rarity]}66` : undefined }}>
            <span className="flex justify-center" aria-hidden="true">{it ? <ItemIcon item={it} size={46} /> : <span className="flex h-[46px] items-center text-2xl opacity-50">{SLOT_ICON[slot]}</span>}</span>
            <span className="block whitespace-nowrap text-[9px] font-black uppercase tracking-tight text-[var(--dim)]">{SLOT_LABEL[slot]}</span>
            <span className="block text-[11px] font-black leading-tight" style={{ color: it ? RARITY_COLOR[it.rarity] : undefined }}>{it ? it.name : "Vazio"}</span>
           </button>
          );
         })}
        </div>
       </div>
       <button type="button" onClick={() => { const it = itemOf(state.equipment.wings); if (it) setSelectedItemId(it.id); else { setShopSlot("wings"); setLog("Sem asas ainda! Escolha um par na loja aqui embaixo."); } }} aria-label={itemOf(state.equipment.wings) ? `Asas: ${itemOf(state.equipment.wings)?.name}. Toque para ver detalhes` : "Asas: vazio. Toque para escolher asas na loja"} className="mx-auto mt-2 block w-full max-w-xs rounded border-2 bg-black/45 p-2 text-center" style={{ borderColor: itemOf(state.equipment.wings) ? RARITY_COLOR[itemOf(state.equipment.wings)!.rarity] : "var(--border)" }}>
        <span className="inline-flex align-middle" aria-hidden="true">{itemOf(state.equipment.wings) ? <ItemIcon item={itemOf(state.equipment.wings)!} size={34} /> : <span className="text-xl opacity-50">✦</span>}</span>
        <span className="px-2 text-[10px] font-black uppercase text-[var(--dim)]">Asas</span>
        <span className="text-[11px] font-black" style={{ color: itemOf(state.equipment.wings) ? RARITY_COLOR[itemOf(state.equipment.wings)!.rarity] : undefined }}>{itemOf(state.equipment.wings)?.name ?? "Vazio"}</span>
       </button>
       <p className="pt-2 text-center text-xs text-[var(--dim)]">Visual do equipamento: <span className="font-black text-white">{itemOf(state.equipment.weapon)?.name}</span> + <span className="font-black text-white">{itemOf(state.equipment.armor)?.name}</span>{itemOf(state.equipment.helmet) ? <> + <span className="font-black text-white">{itemOf(state.equipment.helmet)?.name}</span></> : null}{itemOf(state.equipment.wings) ? <> + <span className="font-black text-white">{itemOf(state.equipment.wings)?.name}</span></> : null} · Roupa: {skinOf(state.skinId).name} · Sylph: {sylphOf(state.sylphId).name}</p>
       {stats.setInfo && (() => { const info = stats.setInfo; const bonus = setBonusOf(info); return (
        <div className="mx-auto mt-2 w-full max-w-xl border-2 bg-black/60 p-2.5 text-center" style={{ borderColor: RARITY_COLOR[info.rarity] }}
         aria-label={`${info.name}, ${info.pieces} de 6 peças equipadas`}>
         <p className="text-sm font-black" style={{ color: RARITY_COLOR[info.rarity], textShadow: `0 0 10px ${RARITY_COLOR[info.rarity]}` }}>
          {info.name} · {info.pieces}/6 peças
         </p>
         <div className="mx-auto mt-1 flex max-w-xs justify-center gap-1" aria-hidden="true">
          {SET_SLOTS.map((slot) => {
           const it = itemOf(state.equipment[slot]);
           const on = !!it && it.classId === info.classId && RARITY_TIER[it.rarity] === info.tier;
           return <span key={slot} className="h-2.5 flex-1 border" style={{ borderColor: RARITY_COLOR[info.rarity], background: on ? RARITY_COLOR[info.rarity] : "rgba(0,0,0,0.6)" }} />;
          })}
         </div>
         <p className="pt-1 text-xs font-bold text-[#e9d5ff]">
          Bônus do set ativo: +{bonus.damage} ataque · +{bonus.hp} vida{bonus.defense ? ` · +${bonus.defense} defesa` : ""}{bonus.crit ? ` · +${Math.round(bonus.crit * 100)}% crítico` : ""}
          {info.pieces < 6 ? <span className="text-[var(--dim)]"> — complete {info.pieces < 4 ? "4" : "6"} peças para o próximo bônus</span> : <span className="text-[#ffc93c]"> — SET COMPLETO!</span>}
         </p>
        </div> ); })()}
       <div className="mx-auto mt-3 grid w-full max-w-xl grid-cols-3 gap-1.5" aria-label="Atributos principais">
        {[
         ["Ataque", state.godMode ? "9.999" : stats.strength.toLocaleString("pt-BR")],
         ["Defesa", stats.defense.toLocaleString("pt-BR")],
         ["Vida", state.godMode ? "∞" : stats.maxHp.toLocaleString("pt-BR")],
         ["Crítico", `${Math.round(stats.crit * 100)}%`],
         ["Velocidade", stats.speed.toLocaleString("pt-BR")],
         ["Fama", fameScore(state).toLocaleString("pt-BR")],
        ].map(([label, value]) => (
         <div key={label} className="border border-[#8a6a10]/60 bg-black/55 px-2 py-1.5 text-center">
          <p className="text-[10px] font-black uppercase tracking-wide text-[#b9aede]">{label}</p>
          <p className="text-lg font-black leading-tight text-[#7be2a8]" style={{ textShadow: "0 1px 4px #000" }}>{value}</p>
         </div>
        ))}
       </div>
       <div className="mx-auto mt-2 w-full max-w-xl border border-[#c9a227] bg-gradient-to-b from-[#2a1a05] to-black px-3 py-2" aria-label={`FC, Força de Combate: ${stats.battlePower.toLocaleString("pt-BR")}`}>
        <p className="text-center">
         <span className="text-xs font-black uppercase tracking-[0.2em] text-[#e8c96a]">FC · Força de Combate </span>
         <span className="text-3xl font-black text-[#ffc93c] sm:text-4xl" style={{ textShadow: "0 0 16px rgba(255,201,60,0.75), 0 2px 0 #7a5200" }}>{stats.battlePower.toLocaleString("pt-BR")}</span>
        </p>
        <p className="pb-1 text-center text-[11px] font-bold text-[var(--dim)]">
         Conta aberta: ataque ×{FC_WEIGHTS.ataque} · defesa ×{FC_WEIGHTS.defesa} · vida ×{FC_WEIGHTS.vida} · crítico ×{FC_WEIGHTS.criticoPct}/% · velocidade ×{FC_WEIGHTS.velocidade} · esquiva ×{FC_WEIGHTS.esquivaPct}/% · mana ×{FC_WEIGHTS.mana}
        </p>
        <ul className="divide-y divide-[#4a3a8f]/50">
         {stats.fcParts.map((part) => (
          <li key={part.label} className="flex items-baseline justify-between gap-2 py-1 text-[12px] font-bold">
           <span className="min-w-0 text-[#e9d5ff]">{part.label}</span>
           <span className="shrink-0 font-black text-[#7be2a8]">+{part.value.toLocaleString("pt-BR")} FC</span>
          </li>
         ))}
        </ul>
        {state.godMode && <p className="pt-1 text-center text-[11px] font-bold text-[#ffe9a8]">Modo Deus é separado: o FC acima é o seu poder real, sem inflar.</p>}
       </div>
      </div>

      <div className="premium-panel mb-3 p-3" aria-label="Escolher a foto do personagem">
       <h2 className="pb-1 text-center text-base font-black uppercase tracking-wide text-[#e8c96a]">Foto do personagem</h2>
       <p className="pb-2 text-center text-xs font-bold text-[var(--dim)]">Toque num retrato para usar, ou envie a sua foto. Ela fica no topo do jogo, do seu jeito.</p>
       <div className="mx-auto mb-2 h-24 w-20 overflow-hidden border-2 border-[#c9a227] bg-[#0a0618] shadow-[0_0_18px_rgba(201,162,39,0.45)]">
        <PortraitView state={state} classId={cls.id} />
       </div>
       <PortraitPicker state={state}
        onPick={(id) => { setState({ ...state, portraitId: id }); setLog("Foto do personagem atualizada!"); }}
        onUpload={(dataUrl) => { setState({ ...state, portraitId: "custom", portraitData: dataUrl }); setLog("Sua foto virou a foto do personagem!"); }}
        onRemoveCustom={() => { setState({ ...state, portraitId: "nero-anime", portraitData: null }); setLog("Foto enviada removida. Retrato Nero Anime em uso."); }} />
      </div>

      {/* Item tocado: comparação simples com o equipado + Equipar */}
      {selectedItemId && itemOf(selectedItemId) && (() => {
       const item = itemOf(selectedItemId)!;
       const owned = state.owned.includes(item.id);
       const equipped = state.equipment[item.slot] === item.id;
       const current = itemOf(state.equipment[item.slot]);
       const rows = ([
        ["Ataque", item.damage, current?.damage ?? 0],
        ["Vida", item.hp, current?.hp ?? 0],
        ["Defesa", item.defense, current?.defense ?? 0],
        ["Crítico", Math.round(item.crit * 100), Math.round((current?.crit ?? 0) * 100)],
       ] as [string, number, number][]).filter(([, v, c]) => v > 0 || c > 0);
       return (
        <div className="mx-auto mb-4 w-full max-w-xl rounded-md border-2 bg-black/70 p-3" style={{ borderColor: RARITY_COLOR[item.rarity] }} role="dialog" aria-label={`Detalhes de ${item.name}`}>
         <div className="flex justify-center" aria-hidden="true"><ItemIcon item={item} size={84} /></div>
         <p className="text-center text-lg font-black">{item.name}</p>
         <p className="text-center text-xs font-black" style={{ color: RARITY_COLOR[item.rarity] }}>{RARITY_LABEL[item.rarity]} · {SLOT_LABEL[item.slot]}{equipped ? " · equipado" : current ? ` · comparado com ${current.name}` : " · slot vazio"}</p>
         {SET_SLOTS.includes(item.slot) && <p className="text-center text-xs font-bold text-[var(--dim)]">Peça do {GEAR_LOOK[item.classId].sets[RARITY_TIER[item.rarity]]} — junte 2, 4 e 6 peças do mesmo set para bônus e visual completo.</p>}
         <div className="mx-auto mt-2 grid max-w-sm grid-cols-2 gap-1.5">
          {rows.map(([label, v, c]) => {
           const diff = v - c;
           return (
            <p key={label} className="flex items-baseline justify-between border border-[#4a3a8f]/60 bg-black/50 px-2 py-1 text-sm font-bold">
             <span className="text-[11px] font-black uppercase text-[#b9aede]">{label}</span>
             <span>{label === "Crítico" ? `${v}%` : v}{!equipped && diff !== 0 && (
              <span className={diff > 0 ? "text-[#4ade80]" : "text-[#ff8a8a]"}> {diff > 0 ? `▲+${diff}` : `▼${diff}`}</span>
             )}</span>
            </p>
           );
          })}
         </div>
         <div className="mx-auto mt-3 grid max-w-sm grid-cols-[1fr_auto_auto] gap-2">
          <button type="button" disabled={equipped || (!owned && state.coins < item.price)} onClick={() => buyOrEquip(item)} aria-label={equipped ? `${item.name} já equipado` : owned ? `Equipar ${item.name}` : `Comprar e equipar ${item.name} por ${item.price} NP`} className="rounded bg-gradient-to-b from-[#ffc93c] to-[#e09a00] py-3 text-base font-black uppercase text-[var(--on-accent)] shadow disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]">
           {equipped ? "Equipado ✓" : owned ? "Equipar" : state.coins >= item.price ? `Comprar · ${item.price}` : `Faltam NP (${item.price})`}
          </button>
          <button type="button" disabled={!owned || item.price === 0} onClick={() => sellItem(item)} className="rounded bg-[#e05252] px-3 py-3 font-black disabled:opacity-50">Vender</button>
          <button type="button" onClick={() => setSelectedItemId(null)} className="rounded bg-[var(--surface2)] px-3 py-3 font-black">Fechar</button>
         </div>
        </div>
       );
      })()}

      <h2 className="pb-1 text-center text-lg font-black">Mochila</h2>
      <p className="pb-2 text-center text-xs font-bold text-[var(--dim)]">Suas armas e equipamentos com desenho, raridade e atributos. Toque para comparar e equipar — o visual muda no personagem na hora.</p>
      <div className="mx-auto mb-2 grid w-full max-w-xl grid-cols-4 gap-1" role="tablist" aria-label="Filtro da mochila">
       {([["tudo", "Tudo"], ["armas", "Armas"], ["equip", "Equipamentos"], ["consumivel", "Consumíveis"]] as const).map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={invTab === id} onClick={() => setInvTab(id)} className={`rounded-xl py-2 text-[11px] font-black ${invTab === id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>{label}</button>
       ))}
      </div>
      {(() => {
       const equippedIds = [state.equipment.weapon, state.equipment.armor, state.equipment.accessory, state.equipment.helmet, state.equipment.boots, state.equipment.ring, state.equipment.wings].filter((x): x is string => !!x);
       const bagItems = ITEMS.filter((i) => state.owned.includes(i.id) || equippedIds.includes(i.id))
        .sort((a, b) => (a.slot === "weapon" ? 0 : 1) - (b.slot === "weapon" ? 0 : 1) || RARITY_TIER[b.rarity] - RARITY_TIER[a.rarity]);
       const weapons = bagItems.filter((i) => i.slot === "weapon");
       const shown = invTab === "armas" ? weapons : invTab === "equip" ? bagItems : invTab === "tudo" ? bagItems : [];
       return (
       <div className="mb-4">
        {(invTab === "tudo" || invTab === "armas") && (
         <p className="pb-2 text-center text-sm font-black text-[#ffe9a8]" role="status">
          Armas na mochila: {weapons.length} · equipada: {itemOf(state.equipment.weapon)?.name ?? "nenhuma"}
         </p>
        )}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" aria-label="Grade do inventário">
         {(invTab === "tudo" || invTab === "consumivel") && (
          <button type="button" disabled={state.potions <= 0 || state.hp >= stats.maxHp} onClick={() => { const heal = Math.round(stats.maxHp * 0.45); setState({ ...state, potions: state.potions - 1, hp: Math.min(stats.maxHp, state.hp + heal) }); setLog(` Poção usada! Vida restaurada.`); }} aria-label={`Usar poção de vida, você tem ${state.potions}`} className="flex min-h-[104px] flex-col items-center justify-center border-2 border-[#2e9e5b] bg-[var(--surface)] p-1.5 text-center disabled:opacity-60">
           <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><path d="M27 6 L37 6 L37 18 Q48 26 48 40 Q48 56 32 56 Q16 56 16 40 Q16 26 27 18 Z" fill="#14532d" stroke="#4ade80" strokeWidth="2.6" /><path d="M19 40 Q32 32 45 40 Q44 53 32 53 Q20 53 19 40" fill="#22c55e" /><rect x="25" y="2" width="14" height="7" rx="2" fill="#c9a227" /><circle cx="27" cy="44" r="3" fill="#bbf7d0" /></svg>
           <span className="text-[11px] font-black">Poção x{state.potions}</span>
           <span className="text-[10px] font-bold text-[var(--dim)]">toque p/ usar</span>
          </button>
         )}
         {(invTab === "tudo" || invTab === "consumivel") && (
          <div className="flex min-h-[104px] flex-col items-center justify-center border-2 border-[var(--accent)] bg-[var(--surface)] p-1.5 text-center">
           <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><circle cx="26" cy="38" r="17" fill="#ffc93c" stroke="#7a5200" strokeWidth="3" /><circle cx="40" cy="26" r="15" fill="#ffd76a" stroke="#7a5200" strokeWidth="3" /><text x="40" y="32" textAnchor="middle" fontSize="17" fontWeight="900" fill="#7a5200">$</text></svg>
           <span className="text-[11px] font-black">{state.coins} NP</span>
           <span className="text-[10px] font-bold text-[var(--dim)]">{state.gold} ouro · {state.daru} daru</span>
          </div>
         )}
         {shown.map((item) => {
          const equipped = state.equipment[item.slot] === item.id;
          return (
           <button key={item.id} type="button" onClick={() => setSelectedItemId(item.id)}
            aria-label={`${item.name}, ${SLOT_LABEL[item.slot]} ${RARITY_LABEL[item.rarity]}${equipped ? ", equipado" : ""}. Toque para ver atributos e equipar`}
            className="relative flex min-h-[104px] flex-col items-center justify-center border-2 p-1.5 text-center"
            style={{ borderColor: RARITY_COLOR[item.rarity], background: `radial-gradient(circle at 50% 32%, ${RARITY_COLOR[item.rarity]}55, #0a0618 80%)`, boxShadow: equipped ? `inset 0 0 0 2px #ffc93c, 0 0 12px ${RARITY_COLOR[item.rarity]}` : undefined }}>
            <ItemIcon item={item} size={52} />
            <span className="w-full text-[10.5px] font-black leading-tight" style={{ color: RARITY_COLOR[item.rarity] }}>{item.name}</span>
            <span className="text-[9.5px] font-bold text-[var(--dim)]">{RARITY_LABEL[item.rarity]}{item.damage ? ` · Ataque +${item.damage}` : item.defense ? ` · Defesa +${item.defense}` : ""}</span>
            {equipped && <span className="absolute right-0.5 top-0.5 bg-[#ffc93c] px-1 text-[9px] font-black text-black">EQUIPADO</span>}
           </button>
          );
         })}
         {invTab === "armas" && weapons.length === 0 && (
          <p className="col-span-3 py-3 text-center text-sm font-bold text-[var(--dim)]">Nenhuma arma na mochila ainda — compre na loja abaixo e ela aparece aqui.</p>
         )}
         {(invTab === "tudo" || invTab === "astral") && state.astrals.map((a) => (
          <button key={a.uid} type="button" onClick={() => setScreen("astrals")} aria-label={`${astralTypeOf(a.type).name} nível ${a.level}, ${astralBonusText(a)}. Toque para abrir Astrals`} className="flex min-h-[104px] flex-col items-center justify-center border-2 bg-[var(--surface)] p-1.5 text-center" style={{ borderColor: RARITY_COLOR[a.rarity] }}>
           <span className="text-3xl" aria-hidden="true">✦</span>
           <span className="text-[11px] font-black leading-tight">{astralTypeOf(a.type).name}</span>
           <span className="text-[10px] font-bold text-[var(--dim)]">Nv {a.level} · {astralBonusText(a)}</span>
          </button>
         ))}
        </div>
       </div> );
      })()}

      <h2 className="pb-1 text-lg font-black">Loja do {cls.name}</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Armas, armaduras e asas com visual próprio no personagem. Toque num item para comparar, comprar e equipar.</p>
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Tipo de equipamento da loja">
       {(["weapon", "armor", "wings", "helmet", "boots", "ring", "accessory"] as Slot[]).map((slot) => (
        <button key={slot} type="button" role="tab" aria-selected={shopSlot === slot} onClick={() => setShopSlot(slot)}
         aria-label={`Mostrar ${SLOT_LABEL[slot]} na loja`}
         className={`rounded-full px-3 py-2 text-[12px] font-black ${shopSlot === slot ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)] border border-[#4a3a8f]"}`}>
         {SLOT_ICON[slot]} {SLOT_LABEL[slot]}
        </button>
       ))}
      </div>
      <button
       type="button" disabled={state.coins < POTION_PRICE}
       onClick={() => { setState({ ...state, coins: state.coins - POTION_PRICE, potions: state.potions + 1 }); setLog("Você comprou 1 poção! "); }}
       className="mb-4 w-full rounded bg-[#2e9e5b] py-3 text-base font-black disabled:opacity-50"
      >
       Comprar poção por {POTION_PRICE} NP (você tem {state.potions})
      </button>
      {([shopSlot] as Slot[]).map((slot) => (
       <div key={slot} className="mb-4">
        <h3 className="pb-2 text-base font-black">{SLOT_ICON[slot]} {SLOT_LABEL[slot]}</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
         {ITEMS.filter((i) => i.slot === slot && i.classId === cls.id).map((item) => {
          const owned = state.owned.includes(item.id);
          const equipped = state.equipment[slot] === item.id;
          return (
           <button key={item.id} type="button" onClick={() => setSelectedItemId(item.id)} aria-label={`${item.name}, ${RARITY_LABEL[item.rarity]}${equipped ? ", equipado" : owned ? ", na mochila" : `, ${item.price} NP`}. Toque para detalhes`} className="rounded border-2 bg-[var(--surface)] p-2 text-center" style={{ borderColor: RARITY_COLOR[item.rarity] }}>
            <span className="flex justify-center" aria-hidden="true"><ItemIcon item={item} size={56} /></span>
            <span className="block text-[12px] font-black leading-tight">{item.name}</span>
            <span className="block text-[11px] font-black" style={{ color: RARITY_COLOR[item.rarity] }}>{RARITY_LABEL[item.rarity]}</span>
            <span className="block text-[11px] font-bold text-[var(--dim)]">{equipped ? "Equipado ✓" : owned ? "Na mochila" : `${item.price} NP`}</span>
           </button>
          );
         })}
        </div>
       </div>
      ))}
     </section>
    )}

    {screen === "skins" && (
     <section aria-label="Guarda-roupa de skins">
      <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Guarda-Roupa — Roupas e Asas</h1>
      <p className="pb-3 text-center text-sm text-[var(--dim)]">{SKINS.length} skins com acessório próprio: bandana ninja, chapéu pirata, coroa, chifres, visor mecha e mais. {itemOf(state.equipment.wings) ? `Suas ${itemOf(state.equipment.wings)!.name} aparecem na prévia!` : "Equipe asas no Personagem para ver na prévia."}</p>
      <div className="grid grid-cols-2 gap-2.5 pb-4">
       {SKINS.map((skin) => {
        const owned = state.ownedSkins.includes(skin.id);
        const active = state.skinId === skin.id;
        const locked = !skinUnlocked(state, skin);
        const bonus = [
         skin.bonus.damage ? `Ataque +${skin.bonus.damage}` : "",
         skin.bonus.hp ? `Vida +${skin.bonus.hp}` : "",
         skin.bonus.defense ? `Defesa +${skin.bonus.defense}` : "",
         skin.bonus.crit ? `Crítico +${Math.round(skin.bonus.crit * 100)}%` : "",
         skin.bonus.speed ? `Velocidade +${skin.bonus.speed}` : "",
         skin.bonus.dodge ? `Esquiva +${Math.round(skin.bonus.dodge * 100)}%` : "",
         skin.bonus.mana ? `Mana +${skin.bonus.mana}` : "",
        ].filter(Boolean).join(" · ") || "Visual clássico, sem bônus";
        return (
         <article key={skin.id} className={`flex flex-col rounded-md border-2 p-2 ${active ? "bg-[var(--surface2)]" : "bg-[var(--surface)]"}`} style={{ borderColor: active ? skin.accent : "var(--border)", boxShadow: active ? `0 0 16px ${skin.accent}55` : undefined }}>
          <div className="relative h-36 w-full overflow-hidden rounded bg-gradient-to-b from-[#241145] to-[#0d0620] sm:h-44">
           <HeroFigure classId={cls.id} godGlow={active && state.godMode} skinId={skin.id} foot gear={itemOf(state.equipment.wings) ? { ...gearVisualOf(state), previewWingsOnly: true, weaponStyle: undefined } : undefined} />
           <span className="absolute right-1 top-1 border border-[#ffc93c] bg-black/70 px-1.5 py-px text-[10px] font-black text-[#ffe9a8]">Grau {skinGrade(skin)}</span>
           {active && <span className="absolute left-1 top-1 rounded-full bg-[#14532d] px-1.5 py-px text-[9px] font-black uppercase text-[#a7f3c4]">Em uso</span>}
          </div>
          <h2 className="truncate pt-1.5 text-sm font-black leading-tight" style={{ color: skin.accent }}>{skin.name}</h2>
          <p className="line-clamp-2 min-h-[32px] text-[11px] leading-snug text-[var(--dim)]">{skin.desc}</p>
          <p className="min-h-[28px] text-[11px] font-bold leading-snug">{bonus}</p>
          <p className="pb-1 text-[10.5px] font-bold text-[var(--dim)]">{skin.price === 0 ? "Grátis" : `${skin.price} NP`} · {skin.unlockText ?? `nível ${skin.unlockLevel}`}</p>
          <button
           type="button" disabled={active || locked || (!owned && state.coins < skin.price)}
           onClick={() => {
            const before = statsOf(state);
            const next: GameState = { ...state, skinId: skin.id, coins: owned ? state.coins : state.coins - skin.price, ownedSkins: owned ? state.ownedSkins : [...state.ownedSkins, skin.id] };
            const after = statsOf(next);
            next.hp = Math.max(1, Math.min(after.maxHp, state.hp + (after.maxHp - before.maxHp)));
            next.mana = Math.min(after.maxMana, state.mana + Math.max(0, after.maxMana - before.maxMana));
            setState(next);
            setLog(`Skin ${skin.name} equipada! FC agora: ${after.battlePower.toLocaleString("pt-BR")}.`);
           }}
           aria-label={active ? `Skin ${skin.name} em uso` : owned ? `Usar skin ${skin.name}` : `Comprar skin ${skin.name} por ${skin.price} NP`}
           className="mt-auto w-full rounded bg-[var(--accent)] px-1 py-2.5 text-[13px] font-black leading-tight text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {active ? "Em uso" : locked ? skinLockReason(state, skin) : owned ? "Usar esta skin" : state.coins >= skin.price ? `Comprar por ${skin.price} NP` : `Faltam NP (${skin.price})`}
          </button>
         </article>
        );
       })}
      </div>
     </section>
    )}

    {screen === "cidade" && (() => {
     const region = regionOf(state.currentRegion);
     const regionIdx = REGIONS.findIndex((r) => r.id === region.id);
     const explored = REGIONS.filter((r) => state.unlockedRegions.includes(r.id)).length;
     return (
     <section aria-label="Mundo do Nero: regiões exploráveis" className="screen-in shrink-0">
     <h1 className="premium-title pt-1 text-center text-[24px] font-black uppercase leading-tight">Mundo do Nero</h1>
     <p className="pb-1.5 text-center text-xs font-bold text-[var(--dim)]">
      Exploração: {explored}/{REGIONS.length} regiões · ande pelos mapas, encoste nos mobs e no chefão pra lutar — <b className="text-[#ffe9a8]">drop de item 100%</b>, sem menu de dungeon
     </p>
     <button type="button" aria-pressed={autoHunt}
      aria-label={autoHunt ? "Desligar a caça dinâmica automática" : "Ligar a caça dinâmica: vencer e já emendar na próxima luta do mapa, chefão a cada 5 vitórias"}
      onClick={() => { setAutoHunt(!autoHunt); huntChainRef.current = 0; setLog(!autoHunt ? "⚔ Caça dinâmica LIGADA: venceu, já emenda no próximo mob do mapa (chefão a cada 5 vitórias). Drop 100% sempre!" : "Caça dinâmica desligada. Você comanda o ritmo."); }}
      className={`mb-2 w-full border-2 py-2.5 text-sm font-black uppercase tracking-wide transition active:scale-[0.98] ${autoHunt ? "border-[#4ade80] bg-[#12291a] text-[#a7f3c4] shadow-[0_0_16px_rgba(74,222,128,0.4)]" : "border-[#4a3a8f] bg-black/55 text-[#e9d5ff]"}`}>
      ⚔ Caça dinâmica {autoHunt ? "LIGADA — lutando sem parar" : "desligada — toque pra caçar sem menus"}
     </button>
     <div className="mb-2 grid grid-cols-4 gap-1.5" role="group" aria-label="Regiões do mundo">
      {REGIONS.map((r) => {
       const locked = state.level < r.unlockLevel;
       const active = region.id === r.id;
       const known = state.unlockedRegions.includes(r.id);
       return (
        <button key={r.id} type="button" aria-current={active ? "page" : undefined}
         onClick={() => travelRegion(r.id)}
         aria-label={locked ? `${r.name}, bloqueada até o nível ${r.unlockLevel}` : `Viajar para ${r.name}${known ? "" : ", nova região"}`}
         className={`border px-1 py-2 text-center transition active:scale-95 ${active ? "border-[#ffc93c] bg-[#3a2700] shadow-[0_0_14px_rgba(255,201,60,0.45)]" : locked ? "border-[#33265e] bg-black/40 opacity-60" : "border-[#4a3a8f] bg-black/55"}`}>
         <span className="block text-lg leading-none" aria-hidden="true">{locked ? "🔒" : r.icon}</span>
         <span className={`block text-[10px] font-black uppercase leading-tight tracking-wide ${active ? "text-[#ffe9a8]" : "text-[#e9d5ff]"}`}>
          {r.name.replace(" Sombria", "").replace(" de Cinzas", "").replace(" de Gelo Eterno", " de Gelo").replace(" do Dragão", "").replace(" Carmesim", "")}
         </span>
         <span className="block text-[9px] font-bold text-[var(--dim)]">{locked ? `Nv ${r.unlockLevel}` : active ? "Você está aqui" : known ? "Desbloqueada" : "Nova!"}</span>
        </button>
       );
      })}
     </div>
     <button type="button" onClick={() => setScreen("castelo")}
      aria-label={houseOf(state.houseId) ? `Entrar no Castelo de Magia, sua casa é a ${houseOf(state.houseId)!.name}` : "Entrar no Castelo de Magia: escolha sua casa, aprenda feitiços e jogue quadribol"}
      className="mb-2 flex w-full items-center gap-3 border-2 border-[#c9a227] bg-gradient-to-r from-[#2a1656] via-black/70 to-[#3a2700] px-3 py-2.5 text-left shadow-[0_0_18px_rgba(201,162,39,0.35)] transition active:scale-[0.98]">
      <span className="text-3xl leading-none" aria-hidden="true">🏰</span>
      <span className="min-w-0 flex-1">
       <span className="block text-sm font-black uppercase tracking-wide text-[#ffe9a8]">Castelo de Magia · expansão Harry Potter</span>
       <span className="block text-[11px] font-bold text-[#e9d5ff]">
        {houseOf(state.houseId)
         ? `${houseOf(state.houseId)!.animal} ${houseOf(state.houseId)!.name} · salão, sala comunal, feitiços, quadribol e Copa das Casas`
         : "Chapéu Seletor, 4 casas, feitiços, quadribol e Copa das Casas — toque para entrar!"}
       </span>
      </span>
      <span className="text-xl font-black text-[#ffc93c]" aria-hidden="true">→</span>
     </button>
     {region.id !== "capital" ? (
    <div className="ornate-frame relative mb-3 shrink-0 overflow-hidden" aria-label={`${region.name} explorável`}>
     <div className="relative h-[64dvh] min-h-[540px] sm:h-[70dvh] sm:min-h-[620px]">
      <RegionMap
       key={region.id}
       region={region}
       prevName={regionIdx > 0 ? REGIONS[regionIdx - 1]!.name : null}
       nextName={regionIdx < REGIONS.length - 1 ? REGIONS[regionIdx + 1]!.name : null}
       heroName={cls.id === "deus" ? "Nero · Nayton" : "Nayton"}
       dialogOpen={false}
       renderHero={(pose, facing) => (
        <FigureCanvas kind="hero" variant={cls.id} pose={pose} facing={facing}
         palette={gearPaletteOf(state, skinOf(state.skinId))} godGlow={state.godMode}
         gear={gearVisualOf(state)} mount={state.mountId ?? undefined}
         label={`Nero ${cls.name} montado, explorando ${region.name}`} />
       )}
       renderSylph={(pose, facing) => <SylphFigure sylphId={state.sylphId} awakened={state.sylphCharge >= 100} pose={pose} facing={facing} />}
       renderMob={(mobId, pose, facing) => <MobFigure mobId={mobId} pose={pose} facing={facing} />}
       renderNpc={(pose, facing) => (
        <FigureCanvas kind="guardian" variant="coliseu" pose={pose} facing={facing}
         palette={{ cloth: "#46357a", clothDark: "#1c1238", hair: "#241640", accent: region.accent, aura: region.accent }}
         label={`${region.npc.name}, ${region.npc.func} de ${region.name}`} />
       )}
       onBattle={(mobId, isBoss, bossName) => startWorldBattle(mobId, isBoss, bossName)}
       onBless={() => {
        setState({ ...state, hp: stats.maxHp, mana: stats.maxMana });
        setLog(`✦ ${region.npc.name} abençoou você: vida e mana cheias!`);
       }}
       onPortal={(dir) => {
        const target = REGIONS[regionIdx + (dir === "next" ? 1 : -1)];
        if (target) travelRegion(target.id);
       }}
      />
     </div>
    </div>
     ) : (
    <div className="ornate-frame relative mb-3 shrink-0 overflow-hidden" aria-label="Capital Sombria explorável: ande pela cidade montado, converse com os NPCs">
     <div className="relative h-[64dvh] min-h-[540px] sm:h-[70dvh] sm:min-h-[620px]">
      <CityMap
       dialogOpen={!!npcDialog}
       onTalk={(id) => setNpcDialog(id)}
       heroName={cls.id === "deus" ? "Nero · Nayton" : "Nayton"}
       heroTitle={heroTitleOf(state)}
       heroLevel={state.level}
       heroFame={fameScore(state)}
       heroFc={stats.battlePower}
       heroImg={state.portraitData ?? neroDragao}
       renderHero={(pose, facing) => (
        <FigureCanvas kind="hero" variant={cls.id} pose={pose} facing={facing}
         palette={gearPaletteOf(state, skinOf(state.skinId))} godGlow={state.godMode}
         gear={gearVisualOf(state)}
         mount={state.mountId ?? undefined}
         label={`Nero ${cls.name} montado em ${mountOf(state.mountId)?.name ?? "Dragão Divino"}, andando pela Capital Sombria`} />
       )}
       renderSylph={(pose, facing) => <SylphFigure sylphId={state.sylphId} awakened={state.sylphCharge >= 100} pose={pose} facing={facing} />}
       renderNpc={(id, pose, facing) => {
        if (id === "sylph") return <SylphFigure sylphId={state.sylphId} pose={pose} facing={facing} />;
        if (id === "montaria") return <MountFigure mountId={state.mountId ?? "dragao-divino"} pose={pose} classId={cls.id} skinId={state.skinId} gearState={state} />;
        if (id === "campanha") return (
         <FigureCanvas kind="heroFoot" variant="guerreiro" pose={pose} facing={facing}
          palette={skinPalette(skinOf("cavaleiro"))} label="Capitão da Campanha andando pela cidade" />
        );
        if (id === "cidadao2" || id === "cidadao4" || id === "cidadao10") return <TroopFigure troopId={state.troopId} pose={pose} facing={facing} />;
        if (id === "cidadao5" || id === "cidadao8") return (
         <FigureCanvas kind="heroFoot" variant={id === "cidadao5" ? "mago" : "arqueiro"} pose={pose} facing={facing}
          palette={skinPalette(skinOf(id === "cidadao5" ? "arcano" : "cacador"))} label="Cidadã andando pela Capital Sombria" />
        );
        if (id === "cidadao6" || id === "cidadao7" || id === "cidadao9") return (
         <FigureCanvas kind="heroFoot" variant={id === "cidadao9" ? "deus" : "assassino"} pose={pose} facing={facing}
          palette={skinPalette(skinOf(id === "cidadao6" ? "supremo" : id === "cidadao7" ? "cavaleiro" : "street"))} label="Cidadão andando pela Capital Sombria" />
        );
        return (
         <FigureCanvas kind="guardian" variant={id} pose={pose} facing={facing}
          palette={{ cloth: id === "coliseu" ? "#5e2438" : id === "ferreiro" ? "#5e4020" : "#46357a", clothDark: "#1c1238", hair: "#241640", accent: id === "coliseu" ? "#ff5d7a" : id === "ferreiro" ? "#ffb020" : "#a78bfa", aura: id === "coliseu" ? "#e11d48" : id === "ferreiro" ? "#ffb020" : "#7c3aed" }}
          label="NPC andando pela Capital Sombria" />
        );
       }}
      />
      {npcDialog && (() => {
       const npc = ({
        campanha: { name: "Capitão da Caça", text: "Nero! Esquece menu de dungeon: anda pelos mapas, encosta nos mobs e no chefão do fim da região e luta no caminho. Todo mob e chefão dropa item — 100% garantido, chefão dropa lendário ou SSSS!", options: [["Caçar no mapa", "cidade"], ["Missões diárias", "missoes"]] },
        coliseu: { name: "Mestre do Coliseu", text: "Honra e glória, campeão: duelos na arena — e pra farmar item, caça dinâmica nos mapas, drop 100%!", options: [["Arena 1v1 — duelos PvP", "arena"], ["Arena 3v3 — time completo", "arena"], ["World Boss — chefão mundial", "arena"], ["Caçar no mapa (drop 100%)", "cidade"]] },
        sylph: { name: "Sacerdotisa Sylph", text: "Sua sylph sente sua presença, Nero. Cuide dela, evolua e desperte o ultimate em batalha.", options: [["Cuidar da sylph", "sylph"], ["Astrals", "astrals"]] },
        pet: { name: "Guardião Ancestral", text: "Os guardiões juraram proteger você. Escolha quem lutará ao seu lado.", options: [["Ver guardiões (pet)", "guardioes"]] },
        montaria: { name: "Domador de Dragões", text: "Dragões, fênix, mechas e feras divinas aguardam no estábulo. Qual vai montar hoje?", options: [["Abrir o estábulo", "montarias"]] },
        ferreiro: { name: "Ferreiro Real", text: "Encante, refine e crave gemas nos seus equipamentos. Poder de verdade se forja aqui.", options: [["Abrir a forja", "ferreiro"], ["Personagem e mochila", "equipment"]] },
       } as Record<string, { name: string; text: string; options: [string, Screen][] }>)[npcDialog];
       if (!npc) return null;
       return (
        <div className="absolute bottom-12 left-2 right-2 z-[40] border-2 border-[#c9a227] bg-black/88 p-3 shadow-[0_0_24px_rgba(0,0,0,0.85)]" role="dialog" aria-label={`Diálogo com ${npc.name}`}>
         <p className="text-sm font-black text-[#ffe9a8]">{npc.name}</p>
         <p className="py-1 text-sm text-[#e9d5ff]">{npc.text}</p>
         <div className="flex flex-wrap gap-1.5 pt-1">
          {npc.options.map(([label, target]) => (
           <button key={label} type="button" onClick={() => { setNpcDialog(null); setScreen(target); setLog(`${npc.name}: ${label}.`); }}
            className="ornate-btn px-3 py-2 text-xs font-black uppercase tracking-wide">{label}</button>
          ))}
          <button type="button" onClick={() => setNpcDialog(null)} className="border border-[#4a3a8f] bg-black/60 px-3 py-2 text-xs font-black uppercase text-[var(--dim)]">Agora não</button>
         </div>
        </div>
       );
      })()}
     </div>
    </div>
     )}
      <p className="pb-2 pt-1 text-center text-sm font-bold" role="status">{log}</p>
      {region.id === "capital" && (<>
      <button type="button" onClick={collectResources} className="mb-4 w-full rounded-md bg-gradient-to-b from-[#ffc93c] to-[#e09a00] py-4 text-lg font-black text-[var(--on-accent)] shadow-lg">
       Coletar recursos da cidade
       <span className="block text-xs font-bold">Fazenda: {40 * state.buildings.fazenda} daru/hora · Refinaria: {35 * state.buildings.refinaria} ouro/hora (acumula até 12h)</span>
      </button>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
       {BUILDINGS.map((b) => {
        const lvl = state.buildings[b.id];
        const cost = buildingCost(b.id, lvl);
        const blockedByHall = b.id !== "prefeitura" && lvl >= state.buildings.prefeitura;
        return (
         <article key={b.id} id={`predio-${b.id}`} className="scroll-mt-2 rounded-md border-2 border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center gap-3">
           <span className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-[#8a6a10] bg-gradient-to-b from-[#33165e] to-[#12082a] text-4xl text-[#e8c96a]" aria-hidden="true">{b.icon}</span>
           <div className="min-w-0">
            <h2 className="text-lg font-black">{b.name} <span className="text-[var(--accent)]">Nv {lvl}</span></h2>
            <p className="text-xs text-[var(--dim)]">{b.desc}</p>
            <p className="text-sm font-bold text-[var(--cyan)]">{b.effect(lvl)}</p>
           </div>
          </div>
          <button
           type="button" disabled={blockedByHall || state.gold < cost}
           onClick={() => upgradeBuilding(b.id)}
           aria-label={`Upar ${b.name} para o nível ${lvl + 1} por ${cost} de ouro`}
           className="mt-2 w-full rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {blockedByHall ? `Upe a Prefeitura antes (Nv ${state.buildings.prefeitura})` : state.gold >= cost ? `Upar para Nv ${lvl + 1} · ${cost} ouro` : `Falta ouro (${cost})`}
          </button>
         </article>
        );
       })}
      </div>

      <h2 className="pb-1 pt-5 text-xl font-black"> Quartel — Suas Tropas</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">As tropas lutam junto com você na arena. Na <b>frente</b>, elas seguram o dano do inimigo. <b>Atrás</b>, você segura o dano e elas batem 30% mais forte.</p>
      <div className="mb-3 rounded-md border-2 border-[var(--border)] bg-[var(--surface)] p-3">
       <div className="flex items-center gap-3">
        <div className="flex shrink-0 -space-x-6">
         {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 w-[68px]"><TroopFigure troopId={state.troopId} /></div>
         ))}
        </div>
        <div className="min-w-0 text-sm">
         <p className="text-base font-black">{troopOf(state.troopId).name} · Nv {state.troopLevel}</p>
         <p className="font-bold">Soldados: {state.troopCount} / {5 + state.buildings.quartel * 5}</p>
         <p className="font-bold">Vida do esquadrão: {troopStats(state).maxHp} · Dano por turno: {troopStats(state).damage}</p>
         <p className="text-xs text-[var(--dim)]">Formação atual: {state.formation === "front" ? "FRENTE (tropas tankam)" : "ATRÁS (tropas +30% dano)"}</p>
        </div>
       </div>
       <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={state.formation === "front"} onClick={() => { setState({ ...state, formation: "front" }); setLog("Formação FRENTE: suas tropas seguram o dano na arena."); }} className={`rounded py-3 font-black ${state.formation === "front" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>Formação: Frente</button>
        <button type="button" aria-pressed={state.formation === "back"} onClick={() => { setState({ ...state, formation: "back" }); setLog("Formação ATRÁS: você tanka e as tropas batem 30% mais forte."); }} className={`rounded py-3 font-black ${state.formation === "back" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>Formação: Atrás</button>
        <button type="button" onClick={() => recruitTroops(1)} className="rounded bg-[#2e9e5b] py-3 font-black">Recrutar 1 · {troopOf(state.troopId).cost} daru</button>
        <button type="button" onClick={() => recruitTroops(5)} className="rounded bg-[#2e9e5b] py-3 font-black">Recrutar 5 · {troopOf(state.troopId).cost * 5} daru</button>
       </div>
       <button type="button" onClick={evolveTroops} className="mt-2 w-full rounded bg-gradient-to-b from-[#7a5cff] to-[#3b1d8f] py-3 font-black">
        Evoluir tropas para Nv {state.troopLevel + 1} · {Math.round(120 * Math.pow(1.6, state.troopLevel - 1))} daru + {Math.round(60 * Math.pow(1.6, state.troopLevel - 1))} ouro
       </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
       {TROOPS.map((t) => {
        const locked = state.buildings.quartel < t.quartel;
        const active = state.troopId === t.id;
        return (
         <article key={t.id} className={`rounded border-2 p-3 ${active ? "bg-[var(--surface2)]" : "bg-[var(--surface)]"}`} style={{ borderColor: active ? t.color : "var(--border)" }}>
          <div className="flex items-center gap-3">
           <div className="h-20 w-14 shrink-0"><TroopFigure troopId={t.id} /></div>
           <div className="min-w-0 text-sm">
            <h3 className="font-black">{t.name}</h3>
            <p className="text-xs text-[var(--dim)]">{t.desc}</p>
            <p className="font-bold">Vida {t.hp} · Dano {t.damage} · {t.cost} daru cada</p>
            <p className="text-xs font-bold text-[var(--dim)]">Quartel Nv {t.quartel}+</p>
           </div>
          </div>
          <button
           type="button" disabled={locked || active}
           onClick={() => { setState({ ...state, troopId: t.id }); setLog(` Agora suas tropas são ${t.name}! Recrute no Quartel.`); }}
           aria-label={active ? `${t.name} em uso` : `Usar tropas ${t.name}`}
           className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {active ? "Em uso" : locked ? `Bloqueado — Quartel Nv ${t.quartel}` : "Usar estas tropas"}
          </button>
         </article>
        );
       })}
      </div>

      <h2 className="pb-1 pt-5 text-xl font-black"> Academia — Tecnologias</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Academia Nv {state.buildings.academia}: cada tecnologia pode subir até esse nível. Bônus vale na hora no herói.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
       {TECHS.map((t) => {
        const lvl = state.tech[t.id];
        const cost = techCost(lvl);
        const capped = lvl >= state.buildings.academia;
        return (
         <article key={t.id} className="rounded border-2 border-[var(--border)] bg-[var(--surface)] p-3">
          <h3 className="font-black">{t.name} <span className="text-[var(--accent)]">Nv {lvl}</span></h3>
          <p className="text-sm font-bold text-[var(--cyan)]">{t.desc}</p>
          <button
           type="button" disabled={capped || state.gold < cost}
           onClick={() => upgradeTech(t.id)}
           aria-label={`Pesquisar ${t.name} nível ${lvl + 1} por ${cost} de ouro`}
           className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {capped ? "Upe a Academia para pesquisar mais" : state.gold >= cost ? `Pesquisar Nv ${lvl + 1} · ${cost} ouro` : `Falta ouro (${cost})`}
          </button>
         </article>
        );
       })}
      </div>
      </>)}
     </section>
     );
    })()}

    {screen === "astrals" && (
     <section aria-label="Astrals">
      <h1 className="py-2 text-center text-2xl font-black">✦ Astrals</h1>
      <p className="pb-2 text-center text-sm text-[var(--dim)]">Estrelas mágicas equipáveis. Capture com Neropod (NP), equipe nos slots e funda astrals para evoluir. Slots abertos: <b className="text-[var(--accent)]">{astralSlotsUnlocked(state.level)}/6</b> (abre mais subindo de nível).</p>
      <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      <div className="mb-4 grid grid-cols-6 gap-2" aria-label="Slots de astral">
       {[0, 1, 2, 3, 4, 5].map((i) => {
        const uid = state.astralSlots[i];
        const a = state.astrals.find((x) => x.uid === uid);
        const unlocked = i < astralSlotsUnlocked(state.level);
        return (
         <div key={i} className="flex aspect-square flex-col items-center justify-center rounded border-2 bg-[var(--surface)] p-1 text-center" style={{ borderColor: a ? RARITY_COLOR[a.rarity] : "var(--border)", opacity: unlocked ? 1 : 0.45 }}>
          <span className="text-2xl" aria-hidden="true">{a ? "✦" : unlocked ? "" : ""}</span>
          <span className="text-[10px] font-black leading-tight">{a ? `${astralTypeOf(a.type).label} Nv ${a.level}` : unlocked ? "vazio" : `Nv ${1 + (i - 1) * 3}`}</span>
         </div>
        );
       })}
      </div>
      <button type="button" disabled={state.coins < ASTRAL_CAPTURE_COST} onClick={captureAstral} className="mb-4 w-full rounded-md bg-gradient-to-b from-[#7a5cff] to-[#3b1d8f] py-4 text-lg font-black shadow-lg disabled:opacity-50">
       Capturar astral · {ASTRAL_CAPTURE_COST} NP
       <span className="block text-xs font-bold">Pode vir comum, raro, épico ou LENDÁRIO!</span>
      </button>
      {state.astrals.length === 0 && <p className="py-4 text-center font-bold text-[var(--dim)]">Você ainda não tem astrals. Capture o primeiro aí em cima! ✦</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
       {state.astrals.map((a) => {
        const t = astralTypeOf(a.type);
        const equipped = state.astralSlots.includes(a.uid);
        const canFuse = state.astrals.some((x) => x.uid !== a.uid && !state.astralSlots.includes(x.uid));
        return (
         <article key={a.uid} className="rounded border-2 bg-[var(--surface)] p-3" style={{ borderColor: RARITY_COLOR[a.rarity] }}>
          <p className="font-black"><span aria-hidden="true">✦</span> {t.name} <span className="text-[var(--accent)]">Nv {a.level}</span></p>
          <p className="text-xs font-black" style={{ color: RARITY_COLOR[a.rarity] }}>{RARITY_LABEL[a.rarity]}{equipped ? " · EQUIPADO" : ""}</p>
          <p className="text-sm font-bold">{astralBonusText(a)}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
           <button type="button" onClick={() => toggleAstralSlot(a.uid)} aria-label={equipped ? `Remover ${t.name} do slot` : `Equipar ${t.name}`} className="rounded-xl bg-[var(--accent)] py-2.5 font-black text-[var(--on-accent)]">
            {equipped ? "Remover" : "Equipar"}
           </button>
           <button type="button" disabled={!canFuse} onClick={() => fuseAstral(a.uid)} aria-label={`Fundir outro astral neste ${t.name} para subir de nível`} className="rounded-xl bg-[var(--surface2)] py-2.5 font-black disabled:opacity-50">
            Fundir (+1 Nv)
           </button>
          </div>
         </article>
        );
       })}
      </div>
     </section>
    )}

    {screen === "sylph" && (
     <section aria-label="Sylph companheira">
      <h1 className="py-2 text-center text-2xl font-black">Sylph</h1>
      <p className="pb-2 text-center text-sm text-[var(--dim)]">{SYLPHS.length} sylphs para escolher, cada uma com asa, cabelo e ultimate próprios. A barra de despertar enche atacando — cheia, ela solta o ultimate!</p>
      <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      <div className="mb-4 rounded-md border-2 bg-[var(--surface)] p-3" style={{ borderColor: sylphOf(state.sylphId).aura }}>
       <div className="flex items-center gap-3">
        <div className="h-36 w-32 shrink-0"><SylphFigure sylphId={state.sylphId} /></div>
        <div className="min-w-0 flex-1 text-sm">
         <p className="text-base font-black">{sylphOf(state.sylphId).name}</p>
         <p className="font-bold text-[var(--cyan)]">Elemento {sylphOf(state.sylphId).element} · Nv {state.sylphLevel}</p>
         <p className="font-bold">Dano por turno: {sylphDamage(state)}</p>
         <p className="font-bold">Ultimate: {sylphOf(state.sylphId).ultName}</p>
         <p className="text-xs text-[var(--dim)]">{sylphOf(state.sylphId).ultDesc}</p>
         <div className="mt-2">
          <p className="text-[11px] font-black text-[var(--dim)]">DESPERTAR {Math.round(state.sylphCharge)}%</p>
          <div className="h-3.5 overflow-hidden rounded-full bg-black/70" role="progressbar" aria-valuenow={Math.round(state.sylphCharge)} aria-valuemin={0} aria-valuemax={100} aria-label="Barra de despertar da sylph">
           <div className="h-full rounded-full transition-all duration-500" style={{ width: `${state.sylphCharge}%`, background: sylphOf(state.sylphId).aura }} />
          </div>
         </div>
        </div>
       </div>
       <button
        type="button"
        disabled={state.daru < Math.round(100 * Math.pow(1.55, state.sylphLevel - 1))}
        onClick={() => {
         const cost = Math.round(100 * Math.pow(1.55, state.sylphLevel - 1));
         setState({ ...state, daru: state.daru - cost, sylphLevel: state.sylphLevel + 1 });
         setLog(` ${sylphOf(state.sylphId).name} subiu para o nível ${state.sylphLevel + 1}!`);
        }}
        className="mt-3 w-full rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
       >
        Evoluir sylph para Nv {state.sylphLevel + 1} · {Math.round(100 * Math.pow(1.55, state.sylphLevel - 1))} daru
       </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 pb-4 lg:grid-cols-3">
       {SYLPHS.map((sy) => {
        const owned = state.ownedSylphs.includes(sy.id);
        const active = state.sylphId === sy.id;
        const afford = sy.currency === "gold" ? state.gold >= sy.price : state.honor >= sy.price;
        return (
         <article key={sy.id} className={`rounded-md border-2 p-3 ${active ? "bg-[var(--surface2)]" : "bg-[var(--surface)]"}`} style={{ borderColor: active ? sy.aura : "var(--border)" }}>
          <div className="mx-auto h-36 w-full max-w-36"><SylphFigure sylphId={sy.id} /></div>
          <h2 className="text-center font-black" style={{ color: sy.aura }}>{sy.name}</h2>
          <p className="text-center text-xs text-[var(--dim)]">{sy.desc}</p>
          <p className="text-center text-sm font-bold">Elemento {sy.element} · Dano base {sy.damage}</p>
          <p className="text-center text-xs font-bold text-[var(--dim)]">Ultimate: {sy.ultName}</p>
          <button
           type="button" disabled={active || (!owned && !afford)}
           onClick={() => {
            setState({
             ...state, sylphId: sy.id, sylphCharge: 0,
             gold: owned || sy.currency !== "gold" ? state.gold : state.gold - sy.price,
             honor: owned || sy.currency !== "honor" ? state.honor : state.honor - sy.price,
             ownedSylphs: owned ? state.ownedSylphs : [...state.ownedSylphs, sy.id],
            });
            setLog(` ${sy.name} agora luta ao seu lado!`);
           }}
           aria-label={active ? `${sy.name} em uso` : owned ? `Usar sylph ${sy.name}` : `Comprar sylph ${sy.name} por ${sy.price} de ${sy.currency === "gold" ? "ouro" : "honra"}`}
           className="mt-2 w-full rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {active ? "Ao seu lado" : owned ? "Usar esta sylph" : afford ? `Comprar · ${sy.price} ${sy.currency === "gold" ? "ouro" : "honra"}` : `Falta ${sy.currency === "gold" ? "ouro" : "honra"} (${sy.price})`}
          </button>
         </article>
        );
       })}
      </div>
     </section>
    )}

    {screen === "arena" && (
     <section aria-label="World Boss e Arena PvP">
      <h1 className="py-2 text-center text-2xl font-black">Ranking / Hall da Fama</h1>
            <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      <article className="mb-4 rounded-md border-2 border-[#ff4757] bg-[#2a0f24] p-3">
       <div className="flex items-center gap-3">
        <div className="h-32 w-32 shrink-0"><MobFigure mobId="dragao" /></div>
        <div className="min-w-0 text-sm">
         <h2 className="text-lg font-black text-[#ff8a8a]"> WORLD BOSS: Dragão Ancião do Abismo{state.worldBossWins > 0 ? ` +${state.worldBossWins}` : ""}</h2>
         <p className="text-xs text-[var(--dim)]">Chefão gigante com vida enorme. Leve tropas e sylph despertada! Volta mais forte a cada vitória.</p>
         <p className="font-bold">Vida {Math.round(2600 * (1 + state.worldBossWins * 0.55)).toLocaleString("pt-BR")} · Dano {Math.round(42 * (1 + state.worldBossWins * 0.18))}</p>
         <p className="font-black text-[var(--accent)]">Recompensa: {Math.round(1800 * (1 + state.worldBossWins * 0.45))} ouro · {Math.round(800 * (1 + state.worldBossWins * 0.4))} XP · {Math.round(700 * (1 + state.worldBossWins * 0.4))} daru · 40 honra</p>
         <p className="text-xs font-bold text-[var(--dim)]">Vitórias contra ele: {state.worldBossWins}</p>
        </div>
       </div>
       <button type="button" disabled={!state.classId} onClick={() => startWorldBoss()} className="mt-2 w-full rounded bg-gradient-to-b from-[#ff4757] to-[#8f1f30] py-4 text-lg font-black shadow-lg disabled:opacity-50">
        Desafiar o World Boss
       </button>
      </article>

      <article className="ornate-frame mb-4 p-3">
              <h2 className="text-lg font-black text-[#e8c96a]">Arena 3v3 — Equipe Eclipse</h2>
              <p className="text-sm text-[var(--dim)]">Você, seu guardião e sua sylph contra Ragnar, Yuna e Dante. Vitórias 3v3: {state.arena3Wins} · prêmio 90 de honra e +40 pontos.</p>
              <button type="button" disabled={!state.classId} onClick={() => startArena3()} className="mt-2 w-full border border-[#ffc93c] bg-gradient-to-b from-[#8a6a10] to-[#3a2700] py-3 font-black uppercase tracking-wide text-[#ffe9a8] disabled:opacity-50">Entrar na Arena 3v3</button>
             </article>
             <h2 className="pb-1 text-xl font-black">Ranking da Arena PvP (1v1)</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Seus pontos: <b className="text-[var(--accent)]">{state.arenaPoints}</b> · Vitórias {state.arenaWins} · Derrotas {state.arenaLosses} · Honra {state.honor}. Vencer dá +25 pontos e honra; perder tira 15.</p>
      <div className="mb-3 overflow-hidden rounded-md border-2 border-[var(--border)]">
       {[...RIVALS.map((r) => ({ name: r.name, points: r.points, me: false })), { name: `Nayton (você) · ${cls.name} Nv ${state.level}`, points: state.arenaPoints, me: true }]
        .sort((a, b) => b.points - a.points)
        .map((row, i) => (
         <div key={row.name} className={`flex items-center justify-between px-3 py-2 text-sm font-bold ${row.me ? "bg-[var(--accent)] text-[var(--on-accent)]" : i % 2 ? "bg-[var(--surface)]" : "bg-black/30"}`}>
          <span>{i + 1}º {row.name}</span>
          <span>{row.points} pts</span>
         </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
       {RIVALS.map((r) => (
        <article key={r.id} className="rounded border-2 border-[var(--border)] bg-[var(--surface)] p-3">
         <div className="flex items-center gap-3">
          <div className="h-24 w-20 shrink-0 overflow-hidden rounded bg-gradient-to-b from-[#33165e] to-[#12082a]">
           <HeroFigure classId={r.classId} skinId={r.skinId} foot />
          </div>
          <div className="min-w-0 text-sm">
           <h3 className="font-black">{r.name}</h3>
           <p className="text-xs text-[var(--dim)]">{CLASSES.find((c) => c.id === r.classId)?.name} · Nv {r.level} · {r.points} pts</p>
           <p className="font-bold">Vida {r.hp} · Dano {r.damage}</p>
           <p className="font-bold text-[#7be2a8]">Prêmio: {Math.round(r.honor * (1 + state.buildings.arena * 0.1))} honra</p>
          </div>
         </div>
         <button type="button" disabled={!state.classId} onClick={() => startArena(r)} aria-label={`Desafiar ${r.name} na Arena PvP`} className="mt-2 w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-black text-[var(--on-accent)] disabled:opacity-50">
          Desafiar
         </button>
        </article>
       ))}
      </div>
     </section>
    )}

    {screen === "missoes" && (
     <section aria-label="Missões diárias">
      <h1 className="py-2 text-center text-2xl font-black"> Missões Diárias</h1>
      <p className="pb-3 text-center text-sm text-[var(--dim)]">Missões novas todo dia! Complete e toque em Resgatar para pegar a recompensa.</p>
      <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      <div className="grid grid-cols-1 gap-2">
       {MISSIONS.map((m) => {
        const progress = Math.min(m.goal, state.missionProgress[m.id] ?? 0);
        const done = progress >= m.goal;
        const claimed = state.missionsClaimed.includes(m.id);
        return (
         <article key={m.id} className={`rounded border-2 p-3 ${claimed ? "border-[var(--border)] bg-black/30 opacity-70" : done ? "border-[var(--accent)] bg-[var(--surface2)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
          <div className="flex items-center justify-between gap-2">
           <div className="min-w-0">
            <h2 className="font-black">{claimed ? "✅" : done ? "" : ""} {m.name}</h2>
            <p className="text-sm font-bold text-[var(--cyan)]">Recompensa: {m.rewardText}</p>
            <div className="mt-1 h-3 w-44 max-w-full overflow-hidden rounded-full bg-black/70" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={m.goal} aria-label={`Progresso: ${m.name}`}>
             <div className="h-full rounded-full bg-gradient-to-r from-[#7c3aed] to-[#c084fc]" style={{ width: `${(progress / m.goal) * 100}%` }} />
            </div>
            <p className="text-xs font-bold text-[var(--dim)]">{progress}/{m.goal}</p>
           </div>
           <button
            type="button" disabled={!done || claimed}
            onClick={() => claimMission(m)}
            aria-label={claimed ? `Recompensa de ${m.name} já resgatada` : `Resgatar recompensa: ${m.rewardText}`}
            className="shrink-0 rounded bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
           >
            {claimed ? "Resgatado" : done ? "Resgatar" : "Em andamento"}
           </button>
          </div>
         </article>
        );
       })}
      </div>
     </section>
    )}

    {screen === "titulos" && (
     <section aria-label="Títulos e Hall da Fama">
      <h1 className="py-2 text-center text-2xl font-black">✦ Títulos</h1>
      <p className="pb-2 text-center text-sm text-[var(--dim)]">Título equipado aparece acima do seu nome na HUD, na arena e no personagem — e dá bônus de atributos!</p>
      <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      <h2 className="pb-1 text-xl font-black"> Hall da Fama</h2>
      <p className="pb-2 text-sm text-[var(--dim)]">Sua fama: <b className="text-[var(--accent)]">{fameScore(state).toLocaleString("pt-BR")}</b> (arena + vitórias + nível + world boss + dungeons). Você está em <b className="text-[var(--accent)]">{fameRank(state)}º lugar</b>{fameRank(state) === 1 ? " — TOP 1! " : " — continue subindo até o Top 1!"}</p>
      <div className="mb-4 overflow-hidden rounded-md border-2 border-[var(--border)]">
       {[...FAME_RIVALS.map((r) => ({ name: r.name, score: r.score, me: false })), { name: `Nayton (você) · ${cls.name} Nv ${state.level}`, score: fameScore(state), me: true }]
        .sort((a, b) => b.score - a.score)
        .map((row, i) => (
         <div key={row.name} className={`flex items-center justify-between px-3 py-2 text-sm font-bold ${row.me ? "bg-[var(--accent)] text-[var(--on-accent)]" : i % 2 ? "bg-[var(--surface)]" : "bg-black/30"}`}>
          <span>{i === 0 ? "" : `${i + 1}º`} {row.name}</span>
          <span>{row.score.toLocaleString("pt-BR")} fama</span>
         </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
       {TITLES.map((t) => {
        const unlocked = titleUnlocked(state, t);
        const active = state.titleId === t.id;
        const bonus = [
         t.bonus.damage ? `Ataque +${t.bonus.damage}` : "",
         t.bonus.hp ? `Vida +${t.bonus.hp}` : "",
         t.bonus.defense ? `Defesa +${t.bonus.defense}` : "",
         t.bonus.crit ? `Crítico +${Math.round(t.bonus.crit * 100)}%` : "",
        ].filter(Boolean).join(" · ");
        return (
         <article key={t.id} className={`rounded border-2 p-3 ${active ? "bg-[var(--surface2)]" : "bg-[var(--surface)]"} ${unlocked ? "" : "opacity-70"}`} style={{ borderColor: RARITY_COLOR[t.rarity] }}>
          <p className="text-lg font-black" style={{ color: RARITY_COLOR[t.rarity], textShadow: `0 0 10px ${RARITY_COLOR[t.rarity]}` }}>✦ {t.name} ✦</p>
          <p className="text-xs font-black" style={{ color: RARITY_COLOR[t.rarity] }}>{RARITY_LABEL[t.rarity]}</p>
          <p className="text-sm font-bold">{bonus}</p>
          <p className="text-xs font-bold text-[var(--dim)]">{unlocked ? "Desbloqueado!" : `Para desbloquear: ${t.desc}`}</p>
          <button
           type="button" disabled={!unlocked || active}
           onClick={() => { setState({ ...state, titleId: t.id }); setLog(`✦ Título "${t.name}" equipado! Ele aparece acima do seu nome.`); }}
           aria-label={active ? `Título ${t.name} equipado` : unlocked ? `Equipar título ${t.name}` : `Título ${t.name} bloqueado: ${t.desc}`}
           className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {active ? "Equipado ✓" : unlocked ? "Equipar título" : "Bloqueado"}
          </button>
         </article>
        );
       })}
      </div>
      {state.titleId && (
       <button type="button" onClick={() => { setState({ ...state, titleId: null }); setLog("Título removido."); }} className="mt-3 w-full rounded bg-[var(--surface2)] py-3 font-black">Remover título equipado</button>
      )}
     </section>
    )}

    {screen === "montarias" && (
     <section aria-label="Montarias divinas">
      <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Estábulo — Montarias Divinas</h1>
      <p className="pb-2 text-center text-sm text-[var(--dim)]">{MOUNTS.length} montarias: sapo invocado, raposa de nove caudas, dragões, carros, T-rex, foguete… A equipada aparece com você na arena e na cidade!</p>
      <div className="mb-3 flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Categoria de montaria">
       {[{ id: "todas", name: "Todas" }, ...MOUNT_CATEGORIES].map((cat) => (
        <button key={cat.id} type="button" role="tab" aria-selected={mountCat === cat.id} onClick={() => setMountCat(cat.id)}
         aria-label={`Mostrar montarias: ${cat.name}`}
         className={`rounded-full px-3 py-2 text-[12px] font-black ${mountCat === cat.id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)] border border-[#4a3a8f]"}`}>{cat.name}</button>
       ))}
      </div>
      <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
      {mountOf(state.mountId) && (
       <div className="mb-4 rounded-md border-2 bg-[var(--surface)] p-3 text-center" style={{ borderColor: mountOf(state.mountId)!.color }}>
        <div className="mx-auto h-56 w-72 max-w-full"><MountFigure mountId={state.mountId!} classId={cls.id} skinId={state.skinId} gearState={state} /></div>
        <p className="font-black" style={{ color: mountOf(state.mountId)!.color }}>{mountOf(state.mountId)!.name} — sua montaria atual</p>
        <button type="button" onClick={() => { setState({ ...state, mountId: null }); setLog("Montaria guardada no estábulo."); }} className="mt-2 rounded-xl bg-[var(--surface2)] px-4 py-2 font-black">Guardar montaria</button>
       </div>
      )}
      <div className="grid grid-cols-1 gap-3 pb-4 sm:grid-cols-2">
       {MOUNTS.filter((m) => mountCat === "todas" || (MOUNT_CATEGORIES.find((c) => c.id === mountCat)?.ids.includes(m.id) ?? false)).map((m) => {
        const owned = state.ownedMounts.includes(m.id);
        const active = state.mountId === m.id;
        const dungeonLocked = m.reqDungeonId ? !state.dungeonsDone.includes(m.reqDungeonId) : false;
        const levelLocked = state.level < m.unlockLevel;
        const balance = m.currency === "coins" ? state.coins : m.currency === "gold" ? state.gold : state.honor;
        const afford = balance >= m.price;
        const currencyLabel = m.currency === "coins" ? "moedas" : m.currency === "gold" ? "ouro" : "honra";
        const bonus = [
         m.bonus.damage ? `Ataque +${m.bonus.damage}` : "",
         m.bonus.hp ? `Vida +${m.bonus.hp}` : "",
         m.bonus.defense ? `Defesa +${m.bonus.defense}` : "",
         m.bonus.crit ? `Crítico +${Math.round(m.bonus.crit * 100)}%` : "",
         m.bonus.speed ? `Velocidade +${m.bonus.speed}` : "",
        ].filter(Boolean).join(" · ");
        return (
         <article key={m.id} className={`rounded-md border-2 p-3 ${active ? "bg-[var(--surface2)]" : "bg-[var(--surface)]"}`} style={{ borderColor: active ? m.color : RARITY_COLOR[m.rarity] }}>
          <div className="flex items-center gap-3">
           <span className="block h-28 w-40 shrink-0 overflow-hidden border border-[#4a3a8f] bg-gradient-to-b from-[#33165e] to-[#12082a]"><MountFigure mountId={m.id} classId={cls.id} skinId={state.skinId} gearState={state} /></span>
           <div className="min-w-0 text-sm">
            <h2 className="font-black" style={{ color: m.color }}>{m.name}</h2>
            <p className="text-xs font-black" style={{ color: RARITY_COLOR[m.rarity] }}>{RARITY_LABEL[m.rarity]} · {MOUNT_CATEGORIES.find((c) => c.ids.includes(m.id))?.name ?? "Mágica"}</p>
            <p className="text-xs text-[var(--dim)]">{m.desc}</p>
            <p className="font-bold">{bonus}</p>
            <p className="text-xs font-bold text-[var(--dim)]">
             {m.reqDungeonId ? `Recompensa da dungeon: ${DUNGEONS.find((d) => d.id === m.reqDungeonId)?.name}` : `${m.price.toLocaleString("pt-BR")} ${currencyLabel}`} · nível {m.unlockLevel}+
            </p>
           </div>
          </div>
          <button
           type="button" disabled={active || dungeonLocked || levelLocked || (!owned && !afford)}
           onClick={() => {
            setState({
             ...state, mountId: m.id,
             coins: owned || m.currency !== "coins" ? state.coins : state.coins - m.price,
             gold: owned || m.currency !== "gold" ? state.gold : state.gold - m.price,
             honor: owned || m.currency !== "honor" ? state.honor : state.honor - m.price,
             ownedMounts: owned ? state.ownedMounts : [...state.ownedMounts, m.id],
            });
            setLog(`${m.icon} ${m.name} agora é sua montaria! BP subiu!`);
           }}
           aria-label={active ? `${m.name} equipada` : owned ? `Equipar montaria ${m.name}` : `Comprar montaria ${m.name} por ${m.price} ${currencyLabel}`}
           className="mt-2 w-full rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)] disabled:bg-[var(--surface2)] disabled:text-[var(--dim)]"
          >
           {active ? "Montaria equipada ✓" : dungeonLocked ? "Complete a dungeon para liberar" : levelLocked ? `Bloqueada — nível ${m.unlockLevel}` : owned ? "Equipar montaria" : afford ? `Comprar · ${m.price.toLocaleString("pt-BR")} ${currencyLabel}` : `Falta ${currencyLabel} (${m.price.toLocaleString("pt-BR")})`}
          </button>
         </article>
        );
       })}
      </div>
     </section>
    )}

            {screen === "campanha" && (() => {
         const node = campaignNode(state.campaignStage);
         const pct = Math.round(((node.step - 1) / 8) * 100);
         const heroLeft = `${2 + pct * 0.34 + campaignWalk * 4}%`;
         return (
          <section aria-label="Modo instância: campanha">
           <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Instância — {node.region}</h1>
           <p className="pb-2 text-center text-sm text-[var(--dim)]">Etapa {state.campaignStage} · progresso da instância {pct}% · chefão na etapa 8/8. Avance montado, enfrente os grupos de mobs, colete o loot e continue até o chefão. Mapas em sequência liberam roupas, títulos e montarias.</p>
           <p className="pb-2 text-center text-sm font-bold" role="status">{log}</p>
           <div className="ornate-frame relative mb-3 overflow-hidden">
            <div className="relative h-[420px] sm:h-[480px]">
             <div className="parallax-layer absolute inset-y-0 left-0 flex w-[200%]" aria-hidden="true">
              <div className="relative h-full w-1/2"><CapitalScene /></div>
              <div className="relative h-full w-1/2"><CapitalScene /></div>
             </div>
             {/* caminho da instância com nós */}
             <svg className="absolute bottom-[16%] left-0 h-24 w-full" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M20 78 Q200 30 400 62 Q600 92 780 34" stroke="#c9a227" strokeWidth="4" fill="none" strokeDasharray="10 8" opacity="0.85" />
             </svg>
             {[1,2,3,4,5,6,7,8].map((step) => (
              <span key={step} className={`absolute z-[3] flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border-2 text-xs font-black ${step < node.step ? "border-[#4ade80] bg-[#14532d] text-white" : step === node.step ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_14px_rgba(255,201,60,0.8)]" : "border-[#4a3a8f] bg-black/70 text-[var(--dim)]"}`}
               style={{ left: `${6 + (step - 1) * 12.5}%`, bottom: `${20 + Math.sin(step * 1.4) * 5}%` }} aria-label={step === 8 ? "Chefão da instância" : `Grupo de mobs ${step}`}>
               {step === 8 ? "♜" : step}
              </span>
             ))}
             {/* grupo de mobs à frente */}
             <div className="absolute bottom-[10%] right-[1%] z-[4] h-[62%] w-[38%] max-w-[260px]">
              <MobFigure mobId={node.mob.id} facing={-1} />
              <p className="text-center text-[11px] font-black text-[#ff8a8a]" style={{ textShadow: "0 2px 6px #000" }}>{node.boss ? `Chefão: ${node.mob.name}` : `Grupo: ${node.mob.name} e servos`}</p>
             </div>
             {/* herói montado andando */}
             <div className="instance-track absolute bottom-[4%] z-[5] h-[72%] w-[64%] max-w-[460px]" style={{ left: heroLeft }}>
              <span className="dust" style={{ left: "6%", bottom: "2%", width: 40, height: 20 }} aria-hidden="true" />
              <span className="dust" style={{ left: "30%", bottom: "0%", width: 30, height: 16, animationDelay: "0.35s" }} aria-hidden="true" />
              <div className="relative h-full">
               <HeroFigure classId={cls.id} godGlow={state.godMode} skinId={state.skinId} pose="walk" mountId={state.mountId} />
              </div>
              <div className="char-shadow anim-shadow mx-auto h-4 w-3/4 rounded-full" aria-hidden="true" />
             </div>
             <div className="absolute bottom-[44%] z-[6] h-[44%] w-[24%] max-w-[170px] transition-all duration-[1600ms]" style={{ left: `calc(${heroLeft} + 40%)` }}>
              <SylphFigure sylphId={state.sylphId} silver awakened={state.sylphCharge >= 100} />
             </div>
             <div className="absolute left-2 right-2 top-2 z-[7]">
              <div className="flex items-center gap-2 border border-[#8a6a10] bg-black/75 px-2 py-1.5">
               <span className="text-[10px] font-black uppercase tracking-wider text-[#e8c96a]">Instância</span>
               <div className="h-3 flex-1 overflow-hidden border border-black bg-black/80" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da instância">
                <div className="h-full bg-gradient-to-r from-[#7c3aed] via-[#a855f7] to-[#ffc93c] transition-all duration-700" style={{ width: `${pct}%` }} />
               </div>
               <span className="text-xs font-black text-[#ffe9a8]">{pct}% · {node.step}/8</span>
              </div>
             </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#4a3a8f] bg-black/70 p-2">
             <button type="button" disabled={!state.classId} onClick={() => { setCampaignWalk(1); setLog(`Avançando montado pela ${node.region}…`); window.setTimeout(() => { setCampaignWalk(0); startCampaign(); }, 1650); }}
              className="border border-[#ffc93c] bg-gradient-to-b from-[#8a6a10] to-[#3a2700] py-3 font-black uppercase tracking-wide text-[#ffe9a8] disabled:opacity-50">
              {node.boss ? "Avançar até o chefão" : "Avançar e lutar"}
             </button>
             <button type="button" onClick={() => setScreen("mobs")} className="ornate-btn py-3 font-black uppercase tracking-wide">Dungeons nomeadas</button>
            </div>
           </div>
           <div className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
            {CAMPAIGN_REGIONS.map((r, i) => (
             <div key={r} className={`ornate-frame p-2 ${node.region === r ? "text-[#ffe9a8]" : "text-[var(--dim)]"}`}>
              <p className="font-black">{i + 1}. {r}</p>
              <p className="text-xs">{i === 0 ? "Roupa Caçador Noturno" : i === 1 ? "Cavaleiro Dourado · Fênix" : i === 2 ? "Samurai Cyberpunk · Mecha" : "Anjo Caído · Título Lenda"}</p>
             </div>
            ))}
           </div>
          </section>
         );
        })()}

        {screen === "catacumbas" && (
         <section aria-label="Catacumbas de 100 andares">
          <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Catacumbas</h1>
          <p className="pb-2 text-center text-sm text-[var(--dim)]">100 andares de mortos-vivos. A cada 10 andares, um guardião. Recorde: {state.catacombsBest}º andar · cianita ao vencer.</p>
          <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
          <button type="button" disabled={!state.classId} onClick={() => startCatacombs(state.catacombsFloor)} className="mb-3 w-full border border-[#ffc93c] bg-gradient-to-b from-[#8a6a10] to-[#3a2700] py-4 text-lg font-black uppercase tracking-wide text-[#ffe9a8] disabled:opacity-50">
           Descer ao {state.catacombsFloor}º andar{state.catacombsFloor % 10 === 0 ? " — guardião" : ""}
          </button>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" aria-label="Andares das catacumbas">
           {Array.from({ length: 100 }, (_, i) => i + 1).map((floor) => {
            const cleared = floor <= state.catacombsBest;
            const current = floor === state.catacombsFloor;
            const locked = floor > state.catacombsBest + 1;
            return (
             <button key={floor} type="button" disabled={locked || !state.classId} onClick={() => startCatacombs(floor)}
              aria-label={`${floor}º andar${floor % 10 === 0 ? ", guardião" : ""}${cleared ? ", concluído" : locked ? ", bloqueado" : ""}`}
              className={`border py-2 text-xs font-black ${current ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_10px_rgba(255,201,60,0.6)]" : cleared ? "border-[#2e9e5b] bg-[#0f2a1a] text-[#7be2a8]" : "border-[#4a3a8f] bg-black/50 text-[var(--dim)]"} disabled:opacity-45`}>
              {floor % 10 === 0 ? `♜${floor}` : floor}
             </button>
            );
           })}
          </div>
         </section>
        )}

        {screen === "ferreiro" && (
         <section aria-label="Ferreiro: encantar, sintetizar, refinar e gemas">
          <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Ferreiro</h1>
          <p className="pb-2 text-center text-sm text-[var(--dim)]">Encante com ouro, refine com cianita, sintetize a próxima raridade e encaixe gemas nos soquetes. Tudo sobe o FC na hora.</p>
          <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
          <div className="grid grid-cols-1 gap-3">
           {(["weapon", "helmet", "armor", "boots", "ring", "accessory", "wings"] as Slot[]).map((slot) => {
            const item = itemOf(state.equipment[slot]);
            if (!item) return (
             <article key={slot} className="ornate-frame p-3 text-sm"><p className="font-black">{SLOT_LABEL[slot]}: vazio</p><p className="text-[var(--dim)]">Equipe um item na Mochila para trabalhar nele aqui.</p></article>
            );
            const ench = state.enchants[item.id] ?? 0;
            const refine = state.refines[item.id] ?? 0;
            const sockets = state.gems[item.id] ?? [];
            const enchCost = Math.round(80 * Math.pow(1.45, ench));
            const refineCost = Math.round(40 * Math.pow(1.5, refine));
            const nextTier = ITEMS.find((i) => i.classId === item.classId && i.slot === slot && i.price > item.price && !state.owned.includes(i.id));
            const synthCost = nextTier ? Math.round(nextTier.price * 0.6) : 0;
            return (
             <article key={slot} className="ornate-frame p-3">
              <div className="flex items-center gap-3">
               <span className="flex h-14 w-14 shrink-0 items-center justify-center border-2 bg-black/60" style={{ borderColor: RARITY_COLOR[item.rarity] }} aria-hidden="true"><ItemIcon item={item} size={50} /></span>
               <div className="min-w-0 text-sm">
                <h2 className="font-black" style={{ color: RARITY_COLOR[item.rarity] }}>{item.name} {ench > 0 ? `+${ench}` : ""}</h2>
                <p className="text-xs font-bold text-[var(--dim)]">{SLOT_LABEL[slot]} · {RARITY_LABEL[item.rarity]} · refino {refine} · soquetes {sockets.length}/4</p>
                <p className="font-bold">Ataque +{item.damage + ench * 2 + refine} · Vida +{item.hp + ench * 6} · Defesa +{item.defense + Math.round(ench * 0.7)}</p>
                <p className="flex gap-1 pt-1" aria-label={`Gemas encaixadas: ${sockets.map((g) => gemOf(g).name).join(", ") || "nenhuma"}`}>
                 {[0,1,2,3].map((i) => { const g = sockets[i] ? gemOf(sockets[i]!) : null; return <span key={i} className="flex h-6 w-6 items-center justify-center border bg-black/70 text-sm" style={{ borderColor: g?.color ?? "#4a3a8f", color: g?.color ?? "#4a3a8f" }} aria-hidden="true">◆</span>; })}
                </p>
               </div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
               <button type="button" disabled={state.gold < enchCost} onClick={() => { setState({ ...state, gold: state.gold - enchCost, enchants: { ...state.enchants, [item.id]: ench + 1 } }); setLog(`${item.name} encantado para +${ench + 1}. FC subiu.`); }}
                aria-label={`Encantar ${item.name} para +${ench + 1} por ${enchCost} de ouro`} className="ornate-btn py-2.5 text-xs font-black uppercase disabled:opacity-50">Encantar +{ench + 1}<span className="block normal-case">{enchCost} ouro</span></button>
               <button type="button" disabled={state.kyanite < refineCost} onClick={() => { setState({ ...state, kyanite: state.kyanite - refineCost, refines: { ...state.refines, [item.id]: refine + 1 } }); setLog(`${item.name} refinado (nível ${refine + 1}): +1 de ataque permanente.`); }}
                aria-label={`Refinar ${item.name} por ${refineCost} de cianita`} className="ornate-btn py-2.5 text-xs font-black uppercase disabled:opacity-50">Refinar<span className="block normal-case">{refineCost} cianita</span></button>
               <button type="button" disabled={!nextTier || state.coins < synthCost} onClick={() => { if (!nextTier) return; setState({ ...state, coins: state.coins - synthCost, owned: [...state.owned, nextTier.id], equipment: { ...state.equipment, [slot]: nextTier.id } }); setLog(`Síntese concluída: ${item.name} virou ${nextTier.name} (${RARITY_LABEL[nextTier.rarity]}).`); }}
                aria-label={nextTier ? `Sintetizar ${nextTier.name} por ${synthCost} NP` : "Sem síntese disponível"} className="ornate-btn py-2.5 text-xs font-black uppercase disabled:opacity-50">Sintetizar<span className="block normal-case">{nextTier ? `${nextTier.name} · ${synthCost}` : "raridade máxima"}</span></button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
               {GEMS.map((g) => (
                <button key={g.id} type="button" disabled={sockets.length >= 4 || state.coins < g.price}
                 onClick={() => { setState({ ...state, coins: state.coins - g.price, gems: { ...state.gems, [item.id]: [...sockets, g.id] } }); setLog(`${g.name} encaixada em ${item.name}: +${g.stat === "crit" ? `${Math.round(g.value * 100)}% de crítico` : `${g.value} de ${g.stat === "damage" ? "ataque" : g.stat === "defense" ? "defesa" : "vida"}`}.`); }}
                 aria-label={`Encaixar ${g.name} em ${item.name} por ${g.price} NP`} className="border bg-black/60 px-2 py-1.5 text-[11px] font-black disabled:opacity-45" style={{ borderColor: g.color, color: g.color }}>
                 ◆ {g.name} · {g.price}
                </button>
               ))}
               {sockets.length > 0 && <button type="button" onClick={() => { setState({ ...state, gems: { ...state.gems, [item.id]: [] } }); setLog(`Gemas removidas de ${item.name}.`); }} className="ornate-btn px-2 py-1.5 text-[11px] font-black">Remover gemas</button>}
              </div>
             </article>
            );
           })}
          </div>
         </section>
        )}

        {screen === "habilidades" && (() => {
         const spentTalents = Object.values(state.talents).reduce((a, b) => a + b, 0);
         const spentSkills = Object.values(state.skillLevels).reduce((a, b) => a + b, 0);
         const points = Math.max(0, state.level + 4 - spentTalents - spentSkills);
         return (
          <section aria-label="Árvore de habilidades, talentos e runas">
           <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Habilidades e Talentos</h1>
           <p className="pb-2 text-center text-sm text-[var(--dim)]">Pontos disponíveis: <b className="text-[#ffe9a8]">{points}</b> (ganha 1 por nível). Habilidade especial: <b>{cls.specialName}</b> — clique dispara na hora; o QTE durante o golpe amplifica o próximo impacto.</p>
           <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
           {/* Menu de skills da classe: toque numa skill, veja detalhes e teste a animação */}
           {(() => {
            const skills = CLASS_SKILLS[cls.id];
            const sel = skills.find((sk) => sk.id === selectedSkillId) ?? skills[0]!;
            const selColor = ELEMENT_COLOR[sel.element];
            return (
             <div className="ornate-frame mb-4 overflow-hidden p-3" aria-label={`Skills de ${cls.name}`}>
              <div className="relative mx-auto h-52 max-w-md overflow-hidden rounded-lg border border-[#4a3a8f] bg-gradient-to-b from-[#33165e] via-[#1c1038] to-[#0d0620]">
               <div className="arena-ground absolute bottom-0 left-0 h-[20%] w-full" aria-hidden="true" />
               <div className="absolute bottom-[3%] left-1/2 h-[92%] w-[62%] -translate-x-1/2">
                <HeroFigure classId={cls.id} godGlow={state.godMode} skinId={state.skinId} pose={previewPose} mountId={state.mountId} />
               </div>
               {previewFx && (
                <div key={previewFx.id} className="pointer-events-none absolute inset-0" aria-hidden="true">
                 <span className={`fx-projectile fx-${previewFx.element} fx-big`} />
                 {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <span key={i} className={`fx-shard fx-${previewFx.element}`} style={{ ["--a" as string]: `${i * 45}deg`, animationDelay: "0.42s" }} />
                 ))}
                 <span className={`fx-ring fx-${previewFx.element}`} style={{ animationDelay: "0.42s" }} />
                </div>
               )}
               <p className="absolute inset-x-0 top-2 text-center text-xl font-black uppercase italic text-white" style={{ textShadow: `0 0 18px ${selColor}, 0 3px 8px #000` }}>{sel.name}</p>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-3" role="tablist" aria-label="Escolher skill para ver detalhes">
               {skills.map((skill) => {
                const active = skill.id === sel.id;
                const locked = state.level < skill.unlock;
                const color = ELEMENT_COLOR[skill.element];
                return (
                 <button key={skill.id} type="button" role="tab" aria-selected={active}
                  onClick={() => setSelectedSkillId(skill.id)}
                  aria-label={`Ver skill ${skill.name}${locked ? `, libera no nível ${skill.unlock}` : ""}`}
                  className="relative rounded-xl border-2 px-1 py-2 text-center transition active:scale-95"
                  style={{ borderColor: active ? color : "#4a3a8f", background: active ? `linear-gradient(180deg, ${color}66, #12082a 78%)` : "#0d0620", boxShadow: active ? `0 0 16px ${color}99` : undefined, opacity: locked ? 0.62 : 1 }}>
                  <span className="block text-2xl leading-none" style={{ color, textShadow: `0 0 12px ${color}` }} aria-hidden="true">{skill.icon}</span>
                  <span className="mt-1 block text-[10px] font-black leading-tight text-white">{skill.name}</span>
                  <span className="block text-[9px] font-bold" style={{ color }}>{locked ? `🔒 Nível ${skill.unlock}` : ELEMENT_LABEL[skill.element]}</span>
                 </button>
                );
               })}
              </div>
              <div className="pt-3 text-center" role="tabpanel" aria-label={`Detalhes de ${sel.name}`}>
               <p className="text-sm text-[#e9d5ff]">{sel.desc}</p>
               <p className="pt-1 text-xs font-black" style={{ color: selColor }}>
                Dano {sel.mult}x{sel.hits > 1 ? ` em ${sel.hits} golpes` : ""} · {sel.mana} de mana · cooldown {sel.cooldown} turno(s) · elemento {ELEMENT_LABEL[sel.element]}
                {state.level < sel.unlock ? ` · libera no nível ${sel.unlock}` : " · liberada ✓"}
               </p>
               <button type="button"
                onClick={() => {
                 setPreviewPose(sel.pose);
                 setPreviewFx({ id: Date.now(), element: sel.element });
                 window.setTimeout(() => { setPreviewPose("idle"); setPreviewFx(null); }, 1150);
                }}
                aria-label={`Testar animação da skill ${sel.name}`}
                className="ornate-btn mt-2 px-5 py-2.5 text-sm font-black uppercase tracking-wide">
                ▶ Testar animação
               </button>
               <p className="pt-2 text-[11px] text-[var(--dim)]">Na batalha, toque na skill na barra inferior para usar. Cada classe tem suas 4 skills próprias.</p>
              </div>
             </div>
            );
           })()}
           <h2 className="pb-2 text-lg font-black text-[#e8c96a]">Árvore de habilidades</h2>
           <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SKILL_TREE.map((sk) => {
             const lvl = state.skillLevels[sk.id] ?? 0;
             return (
              <article key={sk.id} className="ornate-frame p-3">
               <h3 className="font-black">{sk.name} <span className="text-[#ffc93c]">{lvl}/{sk.max}</span></h3>
               <p className="text-sm text-[var(--dim)]">{sk.desc}</p>
               <div className="my-2 flex gap-1" aria-hidden="true">{Array.from({ length: sk.max }, (_, i) => <span key={i} className={`h-2.5 flex-1 border border-black ${i < lvl ? "bg-gradient-to-r from-[#7c3aed] to-[#ffc93c]" : "bg-black/70"}`} />)}</div>
               <button type="button" disabled={points <= 0 || lvl >= sk.max} onClick={() => { setState({ ...state, skillLevels: { ...state.skillLevels, [sk.id]: lvl + 1 } }); setLog(`${sk.name} nível ${lvl + 1}.`); }}
                aria-label={`Subir ${sk.name} para o nível ${lvl + 1}`} className="ornate-btn w-full py-2.5 text-xs font-black uppercase disabled:opacity-50">{lvl >= sk.max ? "Máximo" : points > 0 ? "Investir 1 ponto" : "Sem pontos — suba de nível"}</button>
              </article>
             );
            })}
           </div>
           <h2 className="pb-2 text-lg font-black text-[#e8c96a]">Talentos</h2>
           <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TALENTS.map((t) => {
             const lvl = state.talents[t.id] ?? 0;
             return (
              <article key={t.id} className="ornate-frame p-3">
               <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#c084fc]">{t.branch}</p>
               <h3 className="font-black">{t.name} <span className="text-[#ffc93c]">{lvl}/{t.max}</span></h3>
               <p className="text-sm text-[var(--dim)]">{t.desc}</p>
               <button type="button" disabled={points <= 0 || lvl >= t.max} onClick={() => { setState({ ...state, talents: { ...state.talents, [t.id]: lvl + 1 } }); setLog(`Talento ${t.name} nível ${lvl + 1}. FC atualizado.`); }}
                aria-label={`Investir em ${t.name}, nível ${lvl + 1}`} className="ornate-btn mt-2 w-full py-2.5 text-xs font-black uppercase disabled:opacity-50">{lvl >= t.max ? "Máximo" : points > 0 ? "Investir 1 ponto" : "Sem pontos"}</button>
              </article>
             );
            })}
           </div>
           {(spentTalents + spentSkills) > 0 && (
            <button type="button" onClick={() => { setState({ ...state, talents: {}, skillLevels: {} }); setLog("Habilidades e talentos resetados. Pontos devolvidos."); }} className="ornate-btn mb-4 w-full py-3 font-black uppercase">Resetar árvore (grátis)</button>
           )}
           <h2 className="pb-2 text-lg font-black text-[#e8c96a]">Runas</h2>
           <p className="pb-2 text-sm text-[var(--dim)]">Até 4 runas equipadas. Compradas com Neropod (NP).</p>
           <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RUNES.map((r) => {
             const owned = state.ownedRunes.includes(r.id);
             const equipped = state.equippedRunes.includes(r.id);
             return (
              <article key={r.id} className="ornate-frame p-3">
               <h3 className="font-black" style={{ color: r.color }}>◆ {r.name}</h3>
               <p className="text-sm text-[var(--dim)]">{r.desc}</p>
               <p className="text-sm font-bold">{[r.damage ? `Ataque +${r.damage}` : "", r.hp ? `Vida +${r.hp}` : "", r.defense ? `Defesa +${r.defense}` : "", r.crit ? `Crítico +${Math.round(r.crit * 100)}%` : ""].filter(Boolean).join(" · ")}</p>
               <button type="button" disabled={!owned && state.coins < r.price}
                onClick={() => {
                 if (!owned) { setState({ ...state, coins: state.coins - r.price, ownedRunes: [...state.ownedRunes, r.id], equippedRunes: state.equippedRunes.length < 4 ? [...state.equippedRunes, r.id] : state.equippedRunes }); setLog(`${r.name} comprada e equipada.`); }
                 else if (equipped) { setState({ ...state, equippedRunes: state.equippedRunes.filter((x) => x !== r.id) }); setLog(`${r.name} removida.`); }
                 else if (state.equippedRunes.length >= 4) setLog("Limite de 4 runas equipadas. Remova uma antes.");
                 else { setState({ ...state, equippedRunes: [...state.equippedRunes, r.id] }); setLog(`${r.name} equipada.`); }
                }}
                aria-label={equipped ? `Remover ${r.name}` : owned ? `Equipar ${r.name}` : `Comprar ${r.name} por ${r.price} NP`}
                className="ornate-btn mt-2 w-full py-2.5 text-xs font-black uppercase disabled:opacity-50">
                {equipped ? "Equipada — remover" : owned ? "Equipar runa" : `Comprar · ${r.price} NP`}
               </button>
              </article>
             );
            })}
           </div>
          </section>
         );
        })()}

        {screen === "guardioes" && (
         <section aria-label="Guardiões">
          <h1 className="py-2 text-center text-2xl font-black uppercase tracking-wide text-[#e8c96a]">Guardiões (Pet)</h1>
          <p className="pb-2 text-center text-sm text-[var(--dim)]">O guardião luta ao seu lado em toda batalha, golpeando depois das tropas, e soma vida ao herói.</p>
          <p className="pb-3 text-center text-sm font-bold" role="status">{log}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
           {GUARDIANS.map((g) => {
            const owned = state.ownedGuardians.includes(g.id);
            const active = state.guardianId === g.id;
            const balance = g.currency === "gold" ? state.gold : g.currency === "honor" ? state.honor : state.kyanite;
            const label = g.currency === "gold" ? "ouro" : g.currency === "honor" ? "honra" : "cianita";
            return (
             <article key={g.id} className="ornate-frame p-3">
              <div className="flex items-center gap-3">
               <div className="h-40 w-28 shrink-0"><GuardianFigure guardianId={g.id} /></div>
               <div className="min-w-0 text-sm">
                <h2 className="font-black" style={{ color: g.color }}>{g.name}</h2>
                <p className="text-[var(--dim)]">{g.desc}</p>
                <p className="font-bold">Golpe por turno ~{g.damage + state.level} · Vida ao herói +{g.hp}</p>
                <p className="text-xs font-bold text-[var(--dim)]">{g.price === 0 ? "Guardião inicial" : `${g.price.toLocaleString("pt-BR")} ${label}`}</p>
               </div>
              </div>
              <button type="button" disabled={active || (!owned && balance < g.price)}
               onClick={() => { setState({ ...state, guardianId: g.id, gold: owned || g.currency !== "gold" ? state.gold : state.gold - g.price, honor: owned || g.currency !== "honor" ? state.honor : state.honor - g.price, kyanite: owned || g.currency !== "kyanite" ? state.kyanite : state.kyanite - g.price, ownedGuardians: owned ? state.ownedGuardians : [...state.ownedGuardians, g.id] }); setLog(`${g.name} agora guarda você em batalha.`); }}
               aria-label={active ? `${g.name} ativo` : owned ? `Ativar guardião ${g.name}` : `Comprar guardião ${g.name} por ${g.price} de ${label}`}
               className="ornate-btn mt-2 w-full py-3 font-black uppercase disabled:opacity-50">
               {active ? "Guardião ativo" : owned ? "Ativar guardião" : balance >= g.price ? `Comprar · ${g.price.toLocaleString("pt-BR")} ${label}` : `Falta ${label} (${g.price.toLocaleString("pt-BR")})`}
              </button>
             </article>
            );
           })}
          </div>
         </section>
        )}

   {screen === "equipe" && (() => {
     const team = state.teamIds.map(companionOf).filter((c): c is Companion => c !== null);
     const allReady = leaderReady && team.length === 3 && team.every((c) => teamReadyIds.includes(c.id));
     const teamFc = stats.battlePower + team.reduce((a, c) => a + c.fc, 0);
     const toggleMember = (c: Companion) => {
      if (state.teamIds.includes(c.id)) {
       setState({ ...state, teamIds: state.teamIds.filter((x) => x !== c.id) });
       setTeamReadyIds(teamReadyIds.filter((x) => x !== c.id));
       setLog(`${c.name} saiu da sala de equipe.`);
      } else if (state.teamIds.length < 3) {
       setState({ ...state, teamIds: [...state.teamIds, c.id] });
       setLog(`${c.name} entrou na sua equipe! Toque em Pronto quando todos estiverem na sala.`);
      } else setLog("Sala cheia: remova alguém para trocar de companheiro.");
     };
     return (
     <section aria-label="Sala de equipe" className="screen-in">
      <h1 className="premium-title py-2 text-center text-[28px] font-black uppercase leading-tight">Sala de Equipe</h1>
      <p className="pb-3 text-center text-sm text-[var(--dim)]">Monte seu time de 4, marque <b className="text-[#a7f3c4]">Pronto</b> em todo mundo e inicie a batalha em equipe no Coliseu 3v3.</p>
      <p className="pb-2 text-center text-sm font-bold" role="status">{log}</p>
      <div className="premium-panel relative mb-3 overflow-hidden p-3" aria-label="Vagas da sala de equipe">
       <CapitalScene />
       <div className="relative grid grid-cols-4 gap-1.5">
        <div className={`relative border-2 bg-black/55 p-1.5 text-center ${leaderReady ? "ready-pulse border-[#4ade80]" : "border-[#ffc93c]"}`}
         aria-label={`Você, líder da sala, ${cls.name} nível ${state.level}, ${leaderReady ? "pronto" : "aguardando pronto"}`}>
         <span className="absolute left-1 top-1 rounded bg-[#ffc93c] px-1 text-[8.5px] font-black uppercase text-black">Líder</span>
         <div className="mx-auto h-28 w-full max-w-[92px] sm:h-36"><HeroFigure classId={cls.id} skinId={state.skinId} foot gearState={state} godGlow={state.godMode} /></div>
         <p className="truncate text-[11px] font-black text-[#ffe9a8]">Nayton · Nv {state.level}</p>
         <p className="text-[10px] font-bold text-[#c4b5fd]">{cls.name} · FC {stats.battlePower.toLocaleString("pt-BR")}</p>
         <button type="button" aria-pressed={leaderReady} onClick={() => setLeaderReady(!leaderReady)}
          className={`mt-1 w-full py-1.5 text-[11px] font-black uppercase tracking-wide ${leaderReady ? "bg-[#14532d] text-[#a7f3c4]" : "premium-btn"}`}>
          {leaderReady ? "✓ Pronto" : "Pronto"}
         </button>
        </div>
        {[0, 1, 2].map((slot) => {
         const c = team[slot];
         if (!c) return (
          <div key={slot} className="flex flex-col items-center justify-center border-2 border-dashed border-[#6d5aa8] bg-black/45 p-1.5 text-center"
           aria-label={`Vaga ${slot + 2} da equipe, vazia. Escolha um companheiro abaixo`}>
           <span className="flex h-28 items-center text-4xl font-black text-[#6d5aa8] sm:h-36" aria-hidden="true">＋</span>
           <p className="text-[11px] font-black uppercase tracking-wide text-[var(--dim)]">Vaga livre</p>
           <p className="text-[10px] font-bold text-[var(--dim)]">escolha abaixo</p>
          </div>
         );
         const ready = teamReadyIds.includes(c.id);
         return (
          <div key={c.id} className={`relative border-2 bg-black/55 p-1.5 text-center ${ready ? "ready-pulse border-[#4ade80]" : "border-[#4a3a8f]"}`}
           aria-label={`${c.name}, ${c.role}, nível ${c.level}, ${ready ? "pronto" : "aguardando pronto"}`}>
           <div className="mx-auto h-28 w-full max-w-[92px] sm:h-36"><HeroFigure classId={c.classId} skinId={c.skinId} foot phaseOffset={slot * 0.53} /></div>
           <p className="truncate text-[11px] font-black text-white">{c.name} · Nv {c.level}</p>
           <p className="text-[10px] font-bold text-[#c4b5fd]">{c.role} · FC {c.fc.toLocaleString("pt-BR")}</p>
           <button type="button" aria-pressed={ready} aria-label={`Marcar ${c.name} como ${ready ? "não pronto" : "pronto"}`}
            onClick={() => setTeamReadyIds(ready ? teamReadyIds.filter((x) => x !== c.id) : [...teamReadyIds, c.id])}
            className={`mt-1 w-full py-1.5 text-[11px] font-black uppercase tracking-wide ${ready ? "bg-[#14532d] text-[#a7f3c4]" : "premium-btn"}`}>
            {ready ? "✓ Pronto" : "Pronto"}
           </button>
           <button type="button" onClick={() => toggleMember(c)} aria-label={`Remover ${c.name} da equipe`}
            className="mt-1 w-full border border-[#7a2a3a] bg-black/60 py-1 text-[10px] font-black uppercase tracking-wide text-[#ff8a9a]">Remover</button>
          </div>
         );
        })}
       </div>
       <p className="relative pt-2 text-center text-sm font-black text-[#e8c96a]">
        FC da equipe: <span className="text-xl text-[#ffc93c]">{teamFc.toLocaleString("pt-BR")}</span>
        <span className="text-[var(--dim)]"> · {team.length + 1}/4 na sala{allReady ? " · todos prontos!" : ""}</span>
       </p>
       <div className="relative flex flex-wrap justify-center gap-1.5 pt-1">
        <button type="button" className="premium-chip px-3 py-2 text-[11px] font-black uppercase tracking-wide text-[#e9d5ff]"
         aria-label="Preencher a sala com os companheiros mais fortes e marcar todos como prontos"
         onClick={() => {
          const best = [...COMPANIONS].sort((a, b) => b.fc - a.fc).slice(0, 3);
          setState({ ...state, teamIds: best.map((c) => c.id) });
          setTeamReadyIds(best.map((c) => c.id));
          setLeaderReady(true);
          setLog("Sala completa e todos prontos. É só iniciar a batalha!");
         }}>Preencher e deixar pronto</button>
        <button type="button" className="premium-chip px-3 py-2 text-[11px] font-black uppercase tracking-wide text-[#e9d5ff]"
         aria-label="Esvaziar a sala de equipe"
         onClick={() => { setState({ ...state, teamIds: [] }); setTeamReadyIds([]); setLeaderReady(false); setLog("Sala esvaziada."); }}>
         Esvaziar sala</button>
       </div>
       <button type="button" disabled={!allReady}
        onClick={() => { setLog("Equipe pronta! Entrando na batalha 3v3 com seu time ao lado."); startArena3(); }}
        aria-label={allReady ? "Iniciar a batalha em equipe no Coliseu 3v3" : "Iniciar a batalha: complete a sala e marque todos como prontos"}
        className="premium-btn relative mx-auto mt-2 block w-full max-w-md py-4 text-base font-black uppercase tracking-wide">
        {allReady ? "⚔ Iniciar batalha em equipe" : `Iniciar — faltam ${3 - team.length} companheiro(s)${team.length === 3 && !allReady ? " e marcar Pronto" : ""}`}
       </button>
      </div>
      <h2 className="pb-2 text-center text-base font-black uppercase tracking-wide text-[#e8c96a]">Companheiros disponíveis</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
       {COMPANIONS.map((c) => {
        const inTeam = state.teamIds.includes(c.id);
        return (
         <article key={c.id} className={`premium-chip p-2 text-center ${inTeam ? "border-[#4ade80] shadow-[0_0_18px_rgba(74,222,128,0.35)]" : ""}`}>
          <div className="mx-auto h-32 w-24"><HeroFigure classId={c.classId} skinId={c.skinId} foot phaseOffset={c.level * 0.17} /></div>
          <p className="text-sm font-black">{c.name}</p>
          <p className="text-[11px] font-bold text-[#c4b5fd]">{CLASSES.find((x) => x.id === c.classId)?.name} · {c.role} · Nv {c.level}</p>
          <p className="text-[11px] font-black text-[#ffc93c]">FC {c.fc.toLocaleString("pt-BR")}</p>
          <button type="button" aria-pressed={inTeam} aria-label={inTeam ? `Remover ${c.name} da equipe` : `Convidar ${c.name} para a sala de equipe`}
           onClick={() => toggleMember(c)}
           className={`mt-1.5 w-full py-2 text-xs font-black uppercase tracking-wide ${inTeam ? "border border-[#4ade80] bg-[#12291a] text-[#a7f3c4]" : "premium-btn"}`}>
           {inTeam ? "✓ Na sala" : "Convidar"}
          </button>
         </article>
        );
       })}
      </div>
     </section>
     ); })()}

{screen === "battle" && (
     <section aria-label="Arena de batalha" className={`relative h-full min-h-[250px] overflow-hidden rounded-md border-2 border-[var(--border)] ${shaking ? "arena-shake" : ""}`}>
      <CapitalScene />
      {(state.battleKind === "worldboss" || mob.boss) && state.phase === "battle" && state.enemyHp / state.enemyMaxHp <= 0.3 && (
       <div className="enrage-vignette pointer-events-none absolute inset-0 z-[6]" aria-hidden="true" />
      )}
      <div className="arena-ground absolute bottom-0 left-0 h-[18%] w-full" aria-hidden="true">
       <svg className="h-full w-full opacity-60" viewBox="0 0 400 100" preserveAspectRatio="none">
        <path d="M200 0 L-80 100 M200 0 L60 100 M200 0 L200 100 M200 0 L340 100 M200 0 L480 100" stroke="rgba(196,181,253,0.35)" strokeWidth="2" />
        <path d="M0 22 H400 M0 48 H400 M0 76 H400" stroke="rgba(196,181,253,0.22)" strokeWidth="2" />
       </svg>
      </div>

      {/* Formação frente/trás, trocável na hora */}
      <button type="button" disabled={busy}
       onClick={() => { const next = state.formation === "front" ? "back" : "front"; setState({ ...state, formation: next }); setLog(next === "front" ? "Formação FRENTE: tropas na frente segurando o dano." : "Formação ATRÁS: tropas atrás batendo +30%."); }}
       aria-label={`Formação atual: ${state.formation === "front" ? "frente, tropas tankam" : "atrás, tropas com +30% de dano"}. Toque para trocar`}
       className="absolute left-2 top-1.5 z-[9] whitespace-nowrap rounded-full border border-[#c9a227] bg-black/75 px-2 py-1 text-[9.5px] font-black uppercase tracking-wide text-[#ffe9a8] shadow transition active:scale-95 disabled:opacity-60">
       Formação: {state.formation === "front" ? "Frente" : "Atrás"}
      </button>
      {/* Barra ornamentada do chefão (referência Legend Online) */}
      <div className="absolute left-[39%] right-2 top-1.5 z-[9] flex items-start gap-1.5" aria-label={`Vida do chefão ${state.enemyName || mob.name}: ${Math.ceil(state.enemyHp)} de ${state.enemyMaxHp}`}>
       <div className="relative mt-1 h-5 flex-1 border-2 border-[#c9a227] bg-black/70 shadow-[0_0_14px_rgba(255,120,0,0.45)]" style={{ clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" }}>
        <div className="h-full bg-gradient-to-b from-[#ffd76a] via-[#ff8a00] to-[#b33c00] transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, (state.enemyHp / state.enemyMaxHp) * 100))}%` }} />
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white" style={{ textShadow: "0 1px 4px #000" }}>{Math.ceil(state.enemyHp).toLocaleString("pt-BR")} / {state.enemyMaxHp.toLocaleString("pt-BR")}</span>
       </div>
       <div className="relative h-12 w-12 shrink-0 overflow-hidden border-2 border-[#c9a227] bg-black/80">
        <MobFigure mobId={mob.id} />
        <span className="absolute bottom-0 left-0 bg-black/80 px-1 text-[10px] font-black text-[#ffe9a8]">Nv {Math.max(1, mob.unlockLevel + Math.floor(state.wins / 4))}</span>
       </div>
      </div>
      {combo >= 2 && (
       <p className="pointer-events-none absolute right-[6%] top-[24%] z-[9] text-right" aria-label={`${combo} de combo`}>
        <span className="text-5xl font-black italic text-white" style={{ textShadow: "0 0 14px rgba(168,85,247,0.9), 0 3px 0 #241145" }}>{combo}</span>{" "}
        <span className="text-xl font-black italic text-[#e9d5ff]" style={{ textShadow: "0 2px 6px #000" }}>Combo</span>
        <span className="block text-[11px] font-black text-[#ffc93c]" style={{ textShadow: "0 2px 4px #000" }}>+{Math.min(combo, 25) * 2}% de dano</span>
       </p>
      )}

      {/* Formação padronizada estilo Legend Online: fileira de trás (sylph + guardião),
          herói grande no centro-esquerda, tropas alinhadas na frente ou atrás */}
      <div key={`sylph-${walkKey}`} className="anim-walk-left absolute bottom-[50%] left-[0%] z-[3] h-[38%] w-[23%] max-w-[150px]">
       <SylphFigure sylphId={state.sylphId} awakened={state.sylphCharge >= 100} pose={sylphPose} enter />
       <span className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-1.5 py-px text-[9px] font-black text-[#a5f3fc]">{sylphOf(state.sylphId).name.split(",")[0]}</span>
      </div>
      <div key={`guardian-${walkKey}`} className="anim-walk-left absolute bottom-[16%] left-[37%] z-[4] h-[46%] w-[24%] max-w-[150px]">
       <GuardianFigure guardianId={state.guardianId} pose={troopPose} />
       <span className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-1.5 py-px text-[9px] font-black text-[#e9d5ff]">{guardianOf(state.guardianId).name.split(",")[0]}</span>
      </div>
      {state.troopCount > 0 && state.troopHp > 0 && (
       <div key={`troops-${walkKey}`}
        className={`absolute flex items-end transition-all duration-500 ${state.formation === "front" ? "bottom-[4%] left-[25%] z-[6] h-[44%]" : "bottom-[5%] left-[0%] z-[4] h-[38%]"}`}
        aria-label={`${state.troopCount} tropas em formação ${state.formation === "front" ? "na frente" : "atrás"}, alinhadas em fileira`}>
        {[0, 1, 2].slice(0, Math.min(3, state.troopCount)).map((i) => (
         <div key={i} className={`relative h-full w-[15vw] max-w-[96px] ${i > 0 ? "-ml-[4vw] sm:-ml-6" : ""}`}>
          <TroopFigure troopId={state.troopId} pose={troopPose === "attack" ? "attack" : "walk"} phaseOffset={i * 0.37} />
         </div>
        ))}
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-2 py-px text-[9px] font-black text-[#a7f3c4]">
         {troopOf(state.troopId).name} x{state.troopCount}
        </span>
       </div>
      )}
      <div key={`hero-${walkKey}`} className="anim-walk-left absolute bottom-[9%] left-[0%] z-[5] h-[78%] w-[47%] max-w-[400px]">
       <div className={`weapon-move h-full w-full ${heroMove}`}>
       <HeroFigure classId={cls.id} godGlow={state.godMode} skinId={state.skinId} pose={heroPose} enter mountId={state.mountId} gearState={state} />
       </div>
       {(() => { const ht = heroTitleOf(state); return (
        <span className="pointer-events-none absolute left-[52%] top-[0%] z-[8] -translate-x-1/2 whitespace-nowrap text-center">
         <span className="title-plate block rounded-full border px-2.5 py-px text-[12px] font-black uppercase tracking-wide sm:text-sm"
          style={{ color: ht.color, borderColor: ht.color, background: "rgba(5,2,16,0.78)", textShadow: `0 0 10px ${ht.color}, 0 2px 4px #000`, boxShadow: `0 0 14px ${ht.color}66` }}>
          ✦ {ht.text} ✦
         </span>
         <span className="block text-[13px] font-black text-[#ffe9a8]" style={{ textShadow: "0 2px 6px #000" }}>{cls.id === "deus" ? "Nero · Nayton" : "Nayton"} · Nv {state.level}</span>
        </span> ); })()}
      </div>
      <div key={`mob-${walkKey}`} className={`anim-walk-right absolute bottom-[8%] right-[0%] z-[5] ${state.battleKind === "worldboss" || mob.boss ? "h-[94%] w-[58%] max-w-[470px]" : "h-[82%] w-[52%] max-w-[420px]"}`}>
        <div className={`weapon-move h-full w-full ${enemyMove}`}>
        {(state.battleKind === "arena" || state.battleKind === "arena3") && state.rivalId ? (
         <HeroFigure rival foot
          classId={RIVALS.find((r) => r.id === state.rivalId)?.classId ?? "guerreiro"}
          skinId={RIVALS.find((r) => r.id === state.rivalId)?.skinId ?? "street"}
          pose={enemyPose} enter
         />
        ) : (
         <MobFigure mobId={mob.id} pose={enemyPose} enter facing={-1} />
        )}
        </div>
       <span className="pointer-events-none absolute left-1/2 top-[10%] z-[8] -translate-x-1/2 whitespace-nowrap rounded-full border border-[#ff5d7a]/70 bg-black/75 px-2.5 py-px text-[11px] font-black text-[#ffd7dd]">
        {state.enemyName || mob.name}
       </span>
      </div>

      {state.battleKind === "arena3" && state.teamIds.length > 0 && (
       <div className="pointer-events-none absolute bottom-[14%] left-[6%] z-[4] flex h-[46%]" aria-label="Sua equipe da sala lutando ao seu lado">
        {state.teamIds.map((id, i) => {
         const c = companionOf(id);
         if (!c) return null;
         return (
          <div key={id} className={`relative h-full w-[17vw] max-w-[108px] ${i > 0 ? "-ml-[4.5vw] sm:-ml-7" : ""}`}>
           <HeroFigure classId={c.classId} skinId={c.skinId} foot pose={heroPose} phaseOffset={i * 0.41} />
           <span className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-1.5 py-px text-[9px] font-black text-[#a7f3c4]">{c.name.split(" ")[0]} · Nv {c.level}</span>
          </div>
         );
        })}
       </div>
      )}

      {qte && (
       <div className="absolute left-1/2 top-[30%] z-30 -translate-x-1/2 border-2 border-[#ffc93c] bg-black/85 px-4 py-3 text-center shadow-[0_0_24px_rgba(255,201,60,0.55)]" role="group" aria-label="QTE: repita a sequência de setas para o golpe bônus">
        <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#ffe9a8]">QTE — golpe bônus</p>
        <div className="mt-1 flex justify-center gap-1.5">
         {qte.seq.map((k, i) => (
          <span key={i} className={`flex h-11 w-11 items-center justify-center border-2 text-2xl font-black ${i < qte.idx ? "border-[#4ade80] bg-[#14532d] text-white" : i === qte.idx ? "border-[#ffc93c] bg-[#3a2700] text-[#ffe9a8] shadow-[0_0_12px_rgba(255,201,60,0.8)]" : "border-[#4a3a8f] bg-black/70 text-[var(--dim)]"}`}>{k}</span>
         ))}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
         {QTE_KEYS.map((k) => (
          <button key={k} type="button" onClick={() => pressQte(k)} aria-label={`QTE seta ${k}`} className="ornate-btn py-2.5 text-xl font-black">{k}</button>
         ))}
        </div>
       </div>
      )}

      {/* Mira antes do tiro (arqueiro/mago) */}
      {aiming && (
       <div className="pointer-events-none absolute inset-0 z-[8]" aria-hidden="true">
        <span className="aim-line" />
        <span className="aim-reticle" />
       </div>
      )}
      {/* Tiro certo: projétil da arma até o alvo, por classe/elemento */}
      {fx && (
       <span key={fx.id} aria-hidden="true"
        className={`fx-shot fx-${fx.kind === "sky" ? "sky fx-orb" : fx.kind} fx-${fx.element} ${fx.big ? "fx-big" : ""} ${fx.dir === -1 ? "fx-dir-left" : ""}`} />
      )}
      {/* Impacto no peito do alvo, junto com o número de dano */}
      {impact && (
       <div key={impact.id} className={`fx-impact fx-${impact.element} ${impact.big ? "fx-big" : ""} ${impact.onHero ? "fx-on-hero" : ""}`} aria-hidden="true">
        <span className={`fx-flash fx-${impact.element}`} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
         <span key={i} className={`fx-shard fx-${impact.element}`} style={{ ["--a" as string]: `${i * 45}deg` }} />
        ))}
        <span className={`fx-ring fx-${impact.element}`} />
       </div>
      )}
      {/* Entrada do chefão */}
      {bossIntro && (
       <div className="boss-intro pointer-events-none absolute inset-x-0 top-[30%] z-[14] text-center" role="status" aria-label={`Chefão: ${bossIntro}`}>
        <p className="text-[12px] font-black uppercase tracking-[0.5em] text-[#ff5d7a]" style={{ textShadow: "0 2px 10px #000" }}>⚠ Chefão ⚠</p>
        <p className="text-4xl font-black uppercase italic text-white sm:text-5xl" style={{ textShadow: "0 0 26px rgba(255,34,68,.9), 0 4px 0 #2a0a12, 0 8px 22px rgba(0,0,0,.95)" }}>{bossIntro}</p>
       </div>
      )}

      {skillBanner && (
       <div key={skillBanner.id} className="skill-banner-in pointer-events-none absolute inset-x-0 top-[16%] z-[12] text-center" role="status" aria-label={`Skill usada: ${skillBanner.name}`}>
        <p className="text-[11px] font-black uppercase tracking-[0.34em]" style={{ color: ELEMENT_COLOR[skillBanner.element as ClassSkill["element"]], textShadow: "0 2px 8px #000" }}>Skill · {ELEMENT_LABEL[skillBanner.element as ClassSkill["element"]]}</p>
        <p className="text-3xl font-black uppercase italic tracking-wide text-white sm:text-4xl" style={{ textShadow: `0 0 22px ${ELEMENT_COLOR[skillBanner.element as ClassSkill["element"]]}, 0 3px 0 #12082a, 0 6px 18px rgba(0,0,0,0.9)` }}>{skillBanner.name}</p>
       </div>
      )}

      {/* Números flutuando */}
      {floats.map((f) => (
       <span
        key={f.id}
        className={`pointer-events-none absolute bottom-[52%] z-10 font-black drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] ${f.side === "hero" ? "left-[12%]" : "right-[10%]"} ${f.kind === "crit" ? "float-crit text-5xl text-[var(--accent)]" : f.kind === "heal" ? "float-num text-3xl text-[#4ade80]" : f.kind === "info" ? "float-num text-4xl text-[var(--accent)]" : f.side === "enemy" ? "float-num text-4xl text-[#ffd76a]" : "float-num text-3xl text-white"}`}
       >
        {f.text}
       </span>
      ))}

      {state.phase === "victory" && state.lastReward && (
       <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/55 p-4 text-center">
        {["#ffc93c", "#38e1ff", "#ff5d8f", "#4ade80", "#c05cff", "#ffffff"].map((color, i) => (
         <span key={color} className="confetti-piece absolute top-0 h-3 w-2 rounded-sm" style={{ left: `${8 + i * 16}%`, background: color, animationDuration: `${2.2 + i * 0.35}s`, animationDelay: `${i * 0.18}s` }} aria-hidden="true" />
        ))}
        <span className="power-surge" aria-hidden="true" />
        <p className="anim-victory text-6xl" aria-hidden="true"></p>
        <h2 className="fame-glow text-4xl font-black uppercase tracking-wide text-[var(--accent)]">Vitória!</h2>
        <p className="text-sm font-black uppercase tracking-[0.22em] text-[#e9d5ff]">Poder subindo · Fama {fameScore(state).toLocaleString("pt-BR")} pts · Rank #{fameRank(state)}</p>
        <p className="font-bold">Você derrotou {state.lastReward.mobName}!</p>
        <p className="font-black text-[var(--cyan)]">+{state.lastReward.xp} XP · +{state.lastReward.coins} NP · +{state.enemyGold} ouro · +{state.enemyDaru} daru{state.enemyHonor ? ` · +${state.enemyHonor} honra` : ""} · +1 poção</p>
        <p className="font-bold">Subiu para o nível {state.level}! </p>
        {state.lastDrop && (
         <p className="mt-1 border-2 px-3 py-2 text-base font-black"
          style={{ borderColor: RARITY_COLOR[state.lastDrop.rarity], color: RARITY_COLOR[state.lastDrop.rarity], background: "rgba(0,0,0,0.72)", textShadow: `0 0 12px ${RARITY_COLOR[state.lastDrop.rarity]}` }}
          role="status" aria-label={`Drop garantido: ${state.lastDrop.name}, ${RARITY_LABEL[state.lastDrop.rarity]}${state.lastDrop.equipped ? ", equipado automaticamente" : ""}`}>
          🎁 DROP 100%: {state.lastDrop.name} · {RARITY_LABEL[state.lastDrop.rarity]}{state.lastDrop.equipped ? " · equipado!" : state.lastDrop.bonusCoins ? "" : " · na mochila"}
         </p>
        )}
        {autoHunt && state.battleKind === "mob" && (
         <p className="pt-1 text-xs font-black uppercase tracking-widest text-[#a7f3c4]">⚔ Caça dinâmica: próximo mob a caminho…</p>
        )}
        <div className="mt-3 grid w-full max-w-sm grid-cols-1 gap-2">
         <button type="button" onClick={() => { setAutoHunt(false); if (state.battleKind === "arena" || state.battleKind === "arena3") setScreen("arena"); else { setState({ ...state, phase: "idle" }); setScreen("cidade"); } }} className="rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)]">{state.battleKind === "arena" || state.battleKind === "arena3" ? "Voltar ao ranking" : "⚔ Continuar andando e caçando no mapa"}</button>
         <button type="button" onClick={() => { const region = regionOf(state.currentRegion); startWorldBattle(region.mobId, false, region.bossName, { ...state, phase: "idle" }); }} className="rounded bg-[var(--surface2)] py-3 font-black">Lutar com o próximo mob agora (drop 100%)</button>
         <button type="button" onClick={() => { setState({ ...state, phase: "idle" }); setScreen("equipment"); }} className="rounded bg-[var(--surface2)] py-3 font-black">Gastar NP</button>
        </div>
       </div>
      )}

      {state.phase === "defeat" && (
       <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 p-4 text-center">
        <p className="text-6xl" aria-hidden="true"></p>
        <h2 className="text-3xl font-black text-[#ff4757]">Você caiu…</h2>
        <p className="font-bold">{state.enemyName || mob.name} venceu dessa vez. Levanta e tenta de novo, herói!</p>
        <div className="mt-3 grid w-full max-w-sm grid-cols-1 gap-2">
         <button type="button" onClick={() => { setHeroPose("idle"); if (state.battleKind === "worldboss") startWorldBoss(); else if (state.battleKind === "arena") { const r = RIVALS.find((x) => x.id === state.rivalId); if (r) startArena(r); else setScreen("arena"); } else if (state.battleKind === "dungeon") { const d = DUNGEONS.find((x) => x.id === state.dungeonId); if (d) startDungeon(d); else setScreen("mobs"); } else if (state.battleKind === "catacombs") startCatacombs(state.catacombsFloor); else if (state.battleKind === "campaign") startCampaign(); else if (state.battleKind === "arena3") startArena3(); else startBattle(mob.id); }} className="rounded bg-[var(--accent)] py-3 font-black text-[var(--on-accent)]">Tentar de novo</button>
         <button type="button" onClick={() => { setState({ ...state, hp: stats.maxHp, phase: "idle" }); setHeroPose("idle"); setScreen("cidade"); }} className="rounded bg-[var(--surface2)] py-3 font-black">Fortalecer na cidade</button>
         <button type="button" onClick={() => { setHeroPose("idle"); const base = { ...state, godMode: true, hp: stats.maxHp }; if (state.battleKind === "worldboss") startWorldBoss(base); else if (state.battleKind === "arena") { const r = RIVALS.find((x) => x.id === state.rivalId); if (r) startArena(r, base); } else if (state.battleKind === "dungeon") { const d = DUNGEONS.find((x) => x.id === state.dungeonId); if (d) startDungeon(d, base); } else startBattle(mob.id, base); }} className="rounded bg-[var(--surface2)] py-3 font-black">Ligar Modo Deus e revidar</button>
        </div>
       </div>
      )}
     </section>
    )}
   </OneScreen.Fill>

   {screen === "battle" && (
    <div className="px-3 pb-2">
     <p className="truncate pb-1 text-center text-xs font-bold text-[var(--dim)]" role="status">{log}</p>
     <div className="flex items-end gap-1.5">
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6a10] bg-black/80 shadow-[0_0_14px_rgba(255,34,68,0.5)]" role="img" aria-label={`Orbe de vida: ${state.godMode ? "infinita" : `${Math.ceil(state.hp)} de ${stats.maxHp}`}`}>
       <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#7a0a1e] via-[#c9183a] to-[#ff5d7a] transition-all duration-500" style={{ height: `${state.godMode ? 100 : Math.max(0, Math.min(100, (state.hp / stats.maxHp) * 100))}%` }} />
       <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white" style={{ textShadow: "0 1px 4px #000" }}>{state.godMode ? "∞" : Math.ceil(state.hp)}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
       {/* Skills da classe: nome, elemento, mana e cooldown */}
       <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={`Skills de ${cls.name}`}>
        {CLASS_SKILLS[cls.id].map((skill) => {
         const cd = skillCooldowns[skill.id] ?? 0;
         const locked = state.level < skill.unlock;
         const noMana = !state.godMode && state.mana < skill.mana;
         const color = ELEMENT_COLOR[skill.element];
         return (
          <button key={skill.id} type="button"
           disabled={!inBattle || busy || cd > 0 || locked || noMana}
           onClick={() => void doSkill(skill)}
           title={`${skill.name} (${ELEMENT_LABEL[skill.element]}) — ${skill.desc} Dano ${skill.mult}x${skill.hits > 1 ? ` em ${skill.hits} golpes` : ""}, custa ${skill.mana} de mana, cooldown ${skill.cooldown} turno(s).`}
           aria-label={`Usar skill ${skill.name}, elemento ${ELEMENT_LABEL[skill.element]}, custa ${skill.mana} de mana${locked ? `, libera no nível ${skill.unlock}` : cd > 0 ? `, volta em ${cd} turnos` : noMana ? ", mana insuficiente" : ""}`}
           className="relative flex h-[78px] flex-col items-center justify-center overflow-hidden rounded-lg border-2 px-1 py-1 text-center shadow transition active:scale-95 disabled:opacity-55"
           style={{ borderColor: color, background: `linear-gradient(180deg, ${color}55, #12082add 72%)`, boxShadow: cd === 0 && !locked && !noMana && inBattle ? `0 0 14px ${color}88, inset 0 1px 0 #ffffff55` : undefined }}>
           <span className="block text-xl leading-none" style={{ color, textShadow: `0 0 10px ${color}` }} aria-hidden="true">{skill.icon}</span>
           <span className="mt-0.5 block min-h-[22px] text-[9px] font-black leading-[1.15] text-white">{skill.name}</span>
           <span className="block text-[9px] font-bold" style={{ color }}>{locked ? `Nível ${skill.unlock}` : `${skill.mana} mana · ${skill.mult}x${skill.hits > 1 ? `/${skill.hits}` : ""}`}</span>
           {cd > 0 && <span className="absolute inset-0 flex items-center justify-center bg-black/62 text-3xl font-black text-white" aria-hidden="true">{cd}</span>}
           {locked && <span className="absolute right-1 top-0.5 text-[10px]" aria-hidden="true">🔒</span>}
          </button>
         );
        })}
       </div>
       <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Ações de batalha">
        <button type="button" disabled={!inBattle || busy} onClick={() => void doAttack(false)} aria-label={`Atacar, dano ${state.godMode ? 9999 : stats.strength}, recupera mana`} className="rounded-lg border border-[#ff8a8a]/70 bg-gradient-to-b from-[#c93a3a] to-[#7a1f1f] py-1 text-[10px] font-black shadow transition active:scale-95 disabled:opacity-50">
         <span className="block text-base leading-none" aria-hidden="true">⚔</span>Atacar
        </button>
        <button type="button" disabled={!inBattle || busy || state.sylphCharge < 100} onClick={() => void doSylphUltimate()} title={`${sylphOf(state.sylphId).ultName} — ${sylphOf(state.sylphId).ultDesc}`} aria-label={`Ultimate da sylph ${sylphOf(state.sylphId).ultName}, despertar em ${Math.round(state.sylphCharge)}%`} className="relative overflow-hidden rounded-lg border py-1 text-[10px] font-black shadow transition active:scale-95 disabled:opacity-60" style={{ borderColor: sylphOf(state.sylphId).aura, background: `linear-gradient(180deg, ${sylphOf(state.sylphId).aura}, #241145)` }}>
         <span className="block text-base leading-none" aria-hidden="true">❋</span>Sylph {Math.round(state.sylphCharge)}%
         <span className="absolute bottom-0 left-0 h-1.5 bg-white/85" style={{ width: `${state.sylphCharge}%` }} aria-hidden="true" />
        </button>
        <button type="button" disabled={!inBattle || busy || state.potions <= 0 || state.godMode || state.hp >= stats.maxHp} onClick={() => void doPotion()} aria-label={`Usar poção, você tem ${state.potions}`} className="rounded-lg border border-[#7be2a8]/70 bg-gradient-to-b from-[#2e9e5b] to-[#14532d] py-1 text-[10px] font-black shadow transition active:scale-95 disabled:opacity-50">
         <span className="block text-base leading-none" aria-hidden="true">✚</span>Poção x{state.potions}
        </button>
       <button type="button" aria-pressed={autoBattle} onClick={() => setAutoBattle(!autoBattle)} aria-label={autoBattle ? "Desligar batalha automática" : "Ligar batalha automática"} className={`rounded-lg border py-1 text-[10px] font-black shadow transition active:scale-95 ${autoBattle ? "border-[#ffc93c] bg-gradient-to-b from-[#8a6a10] to-[#3a2700] text-[#ffe9a8]" : "border-[var(--border)] bg-black/50"}`}>
         <span className="block text-base leading-none" aria-hidden="true">▶</span>Auto{autoBattle ? " ON" : ""}
        </button>
        <button type="button" disabled={!inBattle || busy} onClick={() => { setAutoBattle(false); setState({ ...state, phase: "idle" }); setScreen(state.battleKind === "campaign" ? "campanha" : state.battleKind === "catacombs" ? "catacumbas" : state.battleKind === "mob" || state.battleKind === "dungeon" ? "mobs" : "arena"); setLog("Você fugiu da luta. Sem vergonha, herói também recua!"); }} aria-label="Fugir da luta" className="rounded-lg border border-[var(--border)] bg-black/50 py-1 text-[10px] font-black transition active:scale-95 disabled:opacity-50">
         <span className="block text-base leading-none" aria-hidden="true">»</span>Fugir
        </button>
       </div>
      </div>
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6a10] bg-black/80 shadow-[0_0_14px_rgba(255,138,0,0.5)]" role="img" aria-label={`Orbe de mana: ${Math.floor(state.mana)} de ${stats.maxMana}`}>
       <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#7a2a00] via-[#e06a00] to-[#ffb020] transition-all duration-500" style={{ height: `${Math.max(0, Math.min(100, (state.mana / stats.maxMana) * 100))}%` }} />
       <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white" style={{ textShadow: "0 1px 4px #000" }}>{Math.floor(state.mana)}</span>
      </div>
     </div>
    </div>
   )}

   {confirmReset && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Confirmar novo jogo">
     <div className="w-full max-w-sm rounded-md bg-[var(--surface)] p-5 text-center">
      <p className="text-4xl" aria-hidden="true"></p>
      <h2 className="py-2 text-xl font-black">Começar do zero?</h2>
      <p className="text-sm text-[var(--dim)]">Seu nível {state.level}, NP e equipamentos serão apagados.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
       <button type="button" onClick={() => setConfirmReset(false)} className="rounded bg-[var(--surface2)] py-3 font-black">Cancelar</button>
       <button type="button" onClick={newGame} className="rounded bg-[#e05252] py-3 font-black">Sim, novo jogo</button>
      </div>
     </div>
    </div>
   )}
  </OneScreen>
 );
}
