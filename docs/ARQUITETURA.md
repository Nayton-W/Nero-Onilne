# Nero Online — Arquitetura e guia do código

Como o projeto se organiza, como os dados fluem e onde mexer para contribuir (fork/PR).

## Visão geral

O Nero Online é um **Space do Muse** em TypeScript: um cliente React (o jogo inteiro) + ações de servidor tipadas que só persistem o progresso. Não há backend de gameplay — todas as regras rodam no cliente; o servidor guarda um único documento JSON de estado por jogador.

```
┌──────────────────────────── Cliente (React) ────────────────────────────┐
│ App.tsx   telas, catálogos, batalha/progressão, menu enxuto, caça dinâmica/drop/MOD, integração │
│ anim.tsx  motor de animação em canvas (figuras articuladas)             │
│ city.tsx  Capital Sombria em SVG (mapa, NPCs, pódios)                   │
│ mundo.tsx Mundo expandido: 8 regiões, portais, mobs, guardiões          │
│ tabuleiro.tsx Tabuleiro do Nero: Ludo, dado, captura, cartas            │
│ castelo.tsx Castelo de Magia: casas, Chapéu, feitiços, quadribol, Copa │
│ theme.css tema premium + FX CSS (projéteis, impacto, mira…)             │
│ api.ts    cliente tipado das ações (getGame/saveGame/resetGame)         │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │ ações tipadas (Zod dos dois lados)
┌──────────────────────────────▼──────────────────────────────────────────┐
│ Servidor: server/src/actions.ts + schema.ts                             │
│ SQLite (Drizzle): tabela game_state (id=1, state JSON, updated_at)      │
└─────────────────────────────────────────────────────────────────────────┘
```

## Arquivos principais

### `client/src/App.tsx` (~4.000 linhas) — o jogo

Contém, nesta ordem aproximada:

1. **Tipos e catálogos de conteúdo** (dados puros, o melhor lugar para contribuir):
   `CLASSES`, `MOBS`, `CLASS_GEAR`/`ITEMS`/`EXTRA_GEAR`/`WINGS_CATALOG` (equipamentos e asas), `SKINS`/`COSPLAY_SKINS`/`EXTRA_SKINS` (25 skins), `BUILDINGS`, `TECHS`, `TROOPS`, `ASTRAL_TYPES`, `SYLPHS` (10), `RIVALS`, `MISSIONS`, `DUNGEONS`, `TITLES`, `FAME_RIVALS`, `MOUNTS` (35) + `MOUNT_CATEGORIES`, `CLASS_SKILLS`, `GEMS`, `TALENTS`, `SKILL_TREE`, `RUNES`, `GUARDIANS`, `PORTRAITS`, `COMPANIONS`.
2. **Cálculo de atributos** — soma classe + nível + equipamentos/sets + skin + montaria + título + astrals + tecnologias + talentos + runas; Força de Combate (FC).
3. **Componente `App`** — estado do jogo, telas (`classes`, `cidade`, `castelo`, `tabuleiro`, `mobs`, `battle`, `equipment`, `skins`, `montarias`, `sylph`, `astrals`, `arena`, `equipe`, `campanha`, `catacumbas`, `ferreiro`, `habilidades`, `guardioes`, `missoes`, `titulos`), **menu enxuto** ("Jogar agora": Mundo/Capital, Castelo de Magia, Tabuleiro, Batalha + seções Aventuras/Personagem/Companheiros), motor de batalha (turnos, QTE, combo, auto, FX sincronizado), integração das recompensas do Mundo/Tabuleiro/Castelo no progresso (NP/XP/pontos) e salvamento automático. A moeda exibida é **Neropod (NP)**; no save o campo segue `coins` por compatibilidade.

### `client/src/anim.tsx` (~4.500 linhas) — animação em canvas

Desenha quadro a quadro, sem sprites: herói articulado (membros, capa, cabelo, asas equipadas, arma por classe/estilo, acessório da skin), sylphs por variante, guardiões, tropas, monstros/chefões (dragão, lobo, slime…) e **todas as montarias** (sapo, raposa de nove caudas, nuvem/tapete/espada voadora, T-rex, águia, morcego, tartaruga, carros, moto, tanque, mecha, helicóptero, foguete…). Exporta `FigureCanvas`, usado em batalha, cidade, menus e pódios. Poses: idle, walk, attack, cast, hurt, die, victory etc., com curvas de movimento próprias.

### `client/src/city.tsx` (~1.000 linhas) — Capital Sombria

Mapa SVG em camadas 2.5D (1680×1050): prédios, fonte animada, barracas, árvores, estátuas, NPCs com diálogo, **pódios Top 1/2/3** com imagem e título de cada Top (o jogador entra no ranking pela fama), pathfinding simples com desvio de obstáculos e zoom responsivo.

### `client/src/mundo.tsx` (~460 linhas) — Mundo expandido

Caça dinâmica: aggro por proximidade (encostou no mob/chefão andando, a luta começa via `onBattle(mobId, isBoss, bossName)`) e chefão do mapa renderizado no fim da região com marcador no minimapa. Catálogo `REGIONS` com as **8 regiões** (Capital, Floresta, Deserto, Gelo, Vulcão, Céu, Inferno, Abismo): nível de desbloqueio, mob/chefão do mapa, NPC guardião, paleta e decoração de cada mapa. `RegionMap` desenha a região explorável (andar tocando no chão, câmera seguindo, mobs vagando clicáveis para lutar, portais para a região anterior/seguinte, diálogo do guardião com bênção +vida/mana, minimapa). A Capital continua sendo a cidade completa de `city.tsx`; viajar/desbloquear região é controlado pelo `App.tsx` (`travelRegion`) e salvo em `unlockedRegions`/`currentRegion`.

### `client/src/tabuleiro.tsx` (~600 linhas) — Tabuleiro do Nero

Ludo insano autocontido: você + Ragnar/Yuna/Dante (IA simples: captura > sair da base > terminar > mais avançado), 2 peões por jogador, circuito de 44 casas + reta final, dado, captura, casas especiais (segura/carta/batalha de dados/+40 NP/armadilha) e o catálogo `CARDS` com as **8 cartas de efeito**. Expõe `Tabuleiro` com props (`wins`, `losses`, `onReward`, `onExit`); o `App.tsx` credita NP/XP e salva `boardWins`/`boardLosses`.

### `client/src/castelo.tsx` (~1.100 linhas) — Castelo de Magia

Expansão em homenagem a Harry Potter, autocontida: catálogos `HOUSES` (4 casas com cor, animal, bônus de atributos, sala comunal e pontos base) e `SPELLS` (6 feitiços com sequência de gestos, pontos/NP/XP), Salão Principal com bandeironas e mural de ampulhetas, cerimônia do **Chapéu Seletor** (3 perguntas ou escolha direta), sala comunal (lareira restaura vida/mana, quiz), aulas de feitiços com gestos contra o tempo, **quadribol jogável** (vassoura arrastável/teclado, goles com barra de força, pomo de ouro de 150) e **Copa das Casas** com marcos de prêmio. Expõe `Castelo`, `houseOf` e o tipo `CastleAward`; o `App.tsx` aplica casa/pontos/recompensas e salva `houseId`, `housePoints`, `learnedSpells`, `spellCasts`, `quidditchWins/Losses` e `houseMilestones`. O bônus da casa entra no cálculo de atributos/FC no `App.tsx`. Artes: `assets/castelo-magia.webp` e `assets/salao-principal.webp`.

### `client/src/theme.css`

Tema dark/dourado premium (painéis ornamentados, botões com brilho, chips), arena, e todo o FX de batalha em CSS: projéteis por classe (`fx-arrow`, `fx-dagger`, `fx-slash`, `fx-orb`, `fx-sky`), impacto/flash/estilhaços, mira, recuo da arma, tremor de tela, banner de skill, fúria do chefão. Respeita `prefers-reduced-motion`. Há uma seção "leve e limpo (anti-lag)" que desliga blur/partículas pesadas — mantenha-a ao adicionar efeitos.

### `server/src/actions.ts` + `schema.ts`

Três ações tipadas com Zod:

- `getGame` — carrega o progresso salvo (ou `null`).
- `saveGame` — salva o estado completo (upsert na linha `id=1`).
- `resetGame` — apaga o progresso.

O schema do estado (`gameStateSchema`) é a fonte da verdade do save. **Regra de ouro:** todo campo novo entra com `.default(...)`, para progresso antigo continuar válido após atualizações. O cliente deriva o tipo `GameState` da resposta de `getGame`, então cliente e servidor nunca dessincronizam.

### `drizzle/`

Migrações SQL do SQLite: `0001_initial.sql` (tabelas iniciais do template) e `0002_game_state.sql` (cria `game_state`). Novas tabelas/colunas = nova migração numerada, nunca editar migração já aplicada.

## Fluxo de dados

1. Ao abrir, o cliente chama `getGame`; se houver save, restaura tudo; senão, mostra a tela de classes.
2. Cada mudança relevante de estado dispara `saveGame` (debounced no cliente).
3. Recursos da cidade (ouro/daru) são calculados pelo tempo decorrido desde `lastCollectAt` ao coletar.
4. Missões diárias usam a data local (`missionsDate`) para resetar.
5. Mundo, Tabuleiro e Castelo são componentes com props/callbacks: eles não salvam nada sozinhos — chamam `onReward`/`onAward`/`onChooseHouse`/`travelRegion` no `App.tsx`, que credita NP/XP/pontos no estado único e dispara o salvamento.

## Onde mexer (guia de contribuição)

| Quero… | Mexa em |
|---|---|
| Nova skin / montaria / sylph / título / dungeon | Catálogo correspondente em `App.tsx` (+ desenho em `anim.tsx` se for visual novo) |
| Balancear classe, mob ou recompensa | `CLASSES`/`MOBS`/`CLASS_SKILLS` em `App.tsx`; documente em `docs/MECANICAS.md` |
| Nova arma/armadura/asa | `CLASS_GEAR`/`WINGS_CATALOG` em `App.tsx` + forma em `drawWeapon`/`equippedWings` (`anim.tsx`) |
| Visual da cidade / pódios / NPCs | `city.tsx` |
| Nova região / mob do mapa / guardião | `REGIONS` em `mundo.tsx` |
| Nova carta / regra do Tabuleiro | `CARDS` e motor em `tabuleiro.tsx` |
| Novo feitiço / casa / prêmio da Copa | `SPELLS`/`HOUSES`/`MILESTONES` em `castelo.tsx` |
| Menu / navegação entre universos | Menu enxuto em `App.tsx` ("Jogar agora") |
| Efeito de batalha novo | `theme.css` (classes `fx-*`) + disparo no motor de batalha em `App.tsx` |
| Campo novo no save | `gameStateSchema` em `server/src/actions.ts` **com `.default(...)`** |
| Rodar fora do Muse | Substituir `client/src/api.ts` e `server/` por backend próprio ou `localStorage` (ver README) |

## Convenções

- TypeScript **strict** com `noUncheckedIndexedAccess`: indexações retornam `T | undefined` — use guardas/fallbacks, não `!` sem pensar.
- Texto do jogo em **pt-BR**.
- Sem segredos nem dados de jogador no repositório: `app.db`, `.env` e builds estão no `.gitignore`.
- Performance primeiro no celular: evite `backdrop-filter`, partículas em massa e animações em imagens grandes (ver seção anti-lag do `theme.css`).

## Caça dinâmica, drop 100%, SSSS e Painel MOD

- **Raridade `supremo` (SSSS)** no tipo `Rarity` (`RARITY_LABEL`/`RARITY_COLOR`/`RARITY_TIER` tier 4); `SUPREME_ITEMS` gera o set de 7 peças por classe e entra em `ITEMS`. Visual clampa o tier em 3 para o desenho (`gearVisualOf`/`ItemIcon`), com set SSSS próprio em `GEAR_LOOK`.
- **Drop 100%**: `rollDrop(state)` no `App.tsx`, chamado em `finishVictory` para todo `battleKind` exceto arena — sorteia raridade (chefão: 35% SSSS / 50% lendário / 15% épico; mob: 3%/15%/27%/33%/22%), prefere item não possuído da classe, auto-equipa se `itemScore` for maior e grava `lastDrop` no save (exibido na tela de vitória). Coleção completa vira NP bônus.
- **Caça dinâmica**: `startWorldBattle(mobId, isBoss, bossName)` escala mob/chefão pela região; `mundo.tsx` dispara por proximidade ou toque; o toggle `autoHunt` (local) encadeia a próxima luta após a vitória, com chefão a cada 5.
- **Painel MOD**: funções `modAll`/`modItems`/`modCollections`/`modRich`/`modMaxLevel`/`modApply` no `App.tsx`, seção no menu; `modUnlocked` no save libera skins/títulos (`skinUnlocked`/`titleUnlocked`). Tudo merge no estado — nunca apaga progresso. Campos novos do save (`modUnlocked`, `lastDrop`) têm `.default(...)` em `server/src/actions.ts`.
