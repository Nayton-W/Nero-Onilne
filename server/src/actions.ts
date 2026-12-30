import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

const gameStateSchema = z.object({
  classId: z.enum(["guerreiro", "mago", "arqueiro", "assassino", "deus"]).nullable(),
  level: z.number().int().min(1).max(1000000),
  xp: z.number().int().min(0).max(100000000),
  hp: z.number().min(0).max(10000000),
  potions: z.number().int().min(0).max(100000),
  coins: z.number().int().min(0).max(100000000),
  wins: z.number().int().min(0).max(1000000),
  godMode: z.boolean(),
  mana: z.number().min(0).max(1000000).default(100),
  skinId: z.string().max(60).default("street"),
  ownedSkins: z.array(z.string().max(60)).max(80).default(["street"]),
  owned: z.array(z.string().max(60)).max(400),
  equipment: z.object({
    weapon: z.string().max(60),
    armor: z.string().max(60),
    accessory: z.string().max(60).nullable(),
    helmet: z.string().max(60).nullable().default(null),
    boots: z.string().max(60).nullable().default(null),
    ring: z.string().max(60).nullable().default(null),
    wings: z.string().max(60).nullable().default(null),
  }),
  currentMobId: z.string().max(60).nullable(),
  enemyHp: z.number().min(0).max(10000000),
  enemyMaxHp: z.number().min(1).max(10000000),
  specialCooldown: z.number().int().min(0).max(99),
  mobWins: z.record(z.string().max(60), z.number().int().min(0).max(1000000)),
  phase: z.enum(["idle", "battle", "victory", "defeat"]),
  lastReward: z
    .object({
      xp: z.number().int().min(0),
      coins: z.number().int().min(0),
      mobName: z.string().max(80),
    })
    .nullable(),
  // --- Pacote Wartune (tudo com default para não apagar progresso antigo) ---
  gold: z.number().int().min(0).max(100000000).default(250),
  daru: z.number().int().min(0).max(100000000).default(400),
  honor: z.number().int().min(0).max(100000000).default(0),
  buildings: z
    .object({
      prefeitura: z.number().int().min(1).max(100).default(1),
      quartel: z.number().int().min(1).max(100).default(1),
      academia: z.number().int().min(1).max(100).default(1),
      fazenda: z.number().int().min(1).max(100).default(1),
      refinaria: z.number().int().min(1).max(100).default(1),
      arena: z.number().int().min(1).max(100).default(1),
    })
    .default({ prefeitura: 1, quartel: 1, academia: 1, fazenda: 1, refinaria: 1, arena: 1 }),
  tech: z
    .object({
      ataque: z.number().int().min(0).max(100).default(0),
      defesa: z.number().int().min(0).max(100).default(0),
      vida: z.number().int().min(0).max(100).default(0),
      critico: z.number().int().min(0).max(100).default(0),
    })
    .default({ ataque: 0, defesa: 0, vida: 0, critico: 0 }),
  lastCollectAt: z.number().min(0).default(0),
  troopId: z.string().max(60).default("lanceiros"),
  troopCount: z.number().int().min(0).max(10000).default(5),
  troopLevel: z.number().int().min(1).max(1000).default(1),
  troopHp: z.number().min(0).max(10000000).default(0),
  formation: z.enum(["front", "back"]).default("front"),
  astrals: z
    .array(
      z.object({
        uid: z.string().max(80),
        type: z.string().max(60),
        rarity: z.enum(["comum", "raro", "epico", "lendario"]),
        level: z.number().int().min(1).max(100),
      }),
    )
    .max(200)
    .default([]),
  astralSlots: z.array(z.string().max(80).nullable()).max(6).default([null, null, null, null, null, null]),
  sylphId: z.string().max(60).default("fogo"),
  ownedSylphs: z.array(z.string().max(60)).max(40).default(["fogo"]),
  sylphLevel: z.number().int().min(1).max(1000).default(1),
  sylphCharge: z.number().min(0).max(100).default(0),
  worldBossWins: z.number().int().min(0).max(1000000).default(0),
  arenaPoints: z.number().int().min(0).max(10000000).default(1000),
  arenaWins: z.number().int().min(0).max(1000000).default(0),
  arenaLosses: z.number().int().min(0).max(1000000).default(0),
  battleKind: z.enum(["mob", "worldboss", "arena", "dungeon", "catacombs", "campaign", "arena3", "portal", "rankexam"]).default("mob"),
  rivalId: z.string().max(60).nullable().default(null),
  enemyName: z.string().max(80).default(""),
  enemyDamage: z.number().min(0).max(1000000).default(0),
  enemyXp: z.number().int().min(0).max(10000000).default(0),
  enemyCoins: z.number().int().min(0).max(10000000).default(0),
  enemyGold: z.number().int().min(0).max(10000000).default(0),
  enemyDaru: z.number().int().min(0).max(10000000).default(0),
  enemyHonor: z.number().int().min(0).max(10000000).default(0),
  missionsDate: z.string().max(20).default(""),
  missionProgress: z.record(z.string().max(60), z.number().int().min(0).max(1000000)).default({}),
  missionsClaimed: z.array(z.string().max(60)).max(50).default([]),
  dungeonsDone: z.array(z.string().max(60)).max(50).default([]),
  dungeonId: z.string().max(60).nullable().default(null),
  titleId: z.string().max(60).nullable().default(null),
  ownedMounts: z.array(z.string().max(60)).max(120).default([]),
  mountId: z.string().max(60).nullable().default(null),
  // --- Reforma Wartune adulta (defaults preservam o progresso) ---
  kyanite: z.number().int().min(0).max(100000000).default(300),
  catacombsFloor: z.number().int().min(1).max(100).default(1),
  catacombsBest: z.number().int().min(0).max(100).default(0),
  campaignStage: z.number().int().min(1).max(999).default(1),
  enchants: z.record(z.string().max(60), z.number().int().min(0).max(30)).default({}),
  refines: z.record(z.string().max(60), z.number().int().min(0).max(30)).default({}),
  gems: z.record(z.string().max(60), z.array(z.string().max(60)).max(4)).default({}),
  talents: z.record(z.string().max(60), z.number().int().min(0).max(20)).default({}),
  skillLevels: z.record(z.string().max(60), z.number().int().min(0).max(20)).default({}),
  ownedRunes: z.array(z.string().max(60)).max(60).default([]),
  equippedRunes: z.array(z.string().max(60)).max(4).default([]),
  guardianId: z.string().max(60).default("sentinela"),
  ownedGuardians: z.array(z.string().max(60)).max(30).default(["sentinela"]),
  arena3Wins: z.number().int().min(0).max(1000000).default(0),
  chatMessages: z.array(z.object({ channel: z.enum(["mundo", "guilda", "sistema"]), author: z.string().max(40), text: z.string().max(240) })).max(60).default([]),
  // Foto/retrato do personagem escolhido pelo jogador (preset ou foto enviada)
  portraitId: z.string().max(60).default("nero-anime"),
  portraitData: z.string().max(500000).nullable().default(null),
  teamIds: z.array(z.string().max(60)).max(3).default([]),
  ddtankWins: z.number().int().min(0).max(1000000).default(0),
  ddtankLosses: z.number().int().min(0).max(1000000).default(0),
  // Mundo expandido + Tabuleiro (defaults preservam o progresso)
  unlockedRegions: z.array(z.string().max(40)).max(20).default(["capital"]),
  currentRegion: z.string().max(40).default("capital"),
  boardWins: z.number().int().min(0).max(1000000).default(0),
  boardLosses: z.number().int().min(0).max(1000000).default(0),
  // Castelo de Magia (expansão das casas — defaults preservam o progresso)
  houseId: z.string().max(40).nullable().default(null),
  housePoints: z.record(z.string().max(40), z.number().int().min(0).max(10000000)).default({}),
  learnedSpells: z.array(z.string().max(60)).max(40).default([]),
  spellCasts: z.number().int().min(0).max(1000000).default(0),
  quidditchWins: z.number().int().min(0).max(1000000).default(0),
  quidditchLosses: z.number().int().min(0).max(1000000).default(0),
  houseMilestones: z.array(z.string().max(60)).max(40).default([]),
  // Painel MOD + drop 100% (defaults preservam o progresso)
  modUnlocked: z.boolean().default(false),
  lastDrop: z
    .object({
      itemId: z.string().max(60),
      name: z.string().max(90),
      rarity: z.enum(["comum", "raro", "epico", "lendario", "supremo"]),
      equipped: z.boolean(),
      bonusCoins: z.number().int().min(0).max(10000000).default(0),
    })
    .nullable()
    .default(null),
  // --- Universo Caçador / Sistema (defaults preservam o progresso) ---
  hunterRank: z.enum(["E", "D", "C", "B", "A", "S", "SS", "SSS", "MONARCA"]).default("E"),
  allocStats: z
    .object({
      str: z.number().int().min(0).max(100000).default(0),
      agi: z.number().int().min(0).max(100000).default(0),
      vit: z.number().int().min(0).max(100000).default(0),
      int: z.number().int().min(0).max(100000).default(0),
      per: z.number().int().min(0).max(100000).default(0),
    })
    .default({ str: 0, agi: 0, vit: 0, int: 0, per: 0 }),
  bonusStatPoints: z.number().int().min(0).max(100000).default(0),
  shadows: z
    .array(
      z.object({
        uid: z.string().max(80),
        name: z.string().max(90),
        mobId: z.string().max(60),
        grade: z.string().max(40),
        level: z.number().int().min(1).max(1000),
        power: z.number().int().min(1).max(10000000),
      }),
    )
    .max(60)
    .default([]),
  activeShadows: z.array(z.string().max(80)).max(3).default([]),
  pendingExtraction: z
    .object({
      name: z.string().max(90),
      mobId: z.string().max(60),
      grade: z.string().max(40),
      power: z.number().int().min(1).max(10000000),
      attempts: z.number().int().min(0).max(9),
    })
    .nullable()
    .default(null),
  guildId: z.string().max(60).nullable().default(null),
  guildPoints: z.number().int().min(0).max(100000000).default(0),
  portalsCleared: z.array(z.string().max(60)).max(40).default([]),
  portalWins: z.number().int().min(0).max(1000000).default(0),
  portalId: z.string().max(60).nullable().default(null),
  systemQuestDate: z.string().max(20).default(""),
  systemQuestProgress: z.record(z.string().max(60), z.number().int().min(0).max(1000000)).default({}),
  systemQuestClaimed: z.array(z.string().max(60)).max(50).default([]),
});

export type GameState = z.infer<typeof gameStateSchema>;

export const Actions = {
  getGame: defineAction({
    description: "Carrega o progresso salvo do jogo do Nayton, ou null se ainda não houver jogo salvo.",
    request: z.object({}),
    response: z.object({ state: gameStateSchema.nullable() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.gameState).where(eq(schema.gameState.id, 1)).limit(1);
      const row = rows[0];
      if (!row) return { state: null };
      const parsed = gameStateSchema.safeParse(JSON.parse(row.state) as unknown);
      return { state: parsed.success ? parsed.data : null };
    },
  }),

  saveGame: defineAction({
    description: "Salva o progresso atual do jogo para continuar de onde parou ao reabrir a página.",
    request: z.object({ state: gameStateSchema }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const value = { id: 1, state: JSON.stringify(args.state), updatedAt: new Date() };
      await db
        .insert(schema.gameState)
        .values(value)
        .onConflictDoUpdate({ target: schema.gameState.id, set: value });
      return { ok: true };
    },
  }),

  resetGame: defineAction({
    description: "Apaga o progresso salvo para começar um jogo novo do zero.",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.gameState).where(eq(schema.gameState.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
