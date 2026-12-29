# Nero Online — Arquitetura e guia do código

Como o projeto se organiza, como os dados fluem e onde mexer para contribuir (fork/PR).

## Visão geral

O Nero Online é um **Space do Muse** em TypeScript: um cliente React (o jogo inteiro) + ações de servidor tipadas que só persistem o progresso. Não há backend de gameplay — todas as regras rodam no cliente; o servidor guarda um único documento JSON de estado por jogador.

```
┌──────────────────────────── Cliente (React) ────────────────────────────┐
│ App.tsx   telas, catálogos de conteúdo, regras de batalha/progressão    │
│ anim.tsx  motor de animação em canvas (figuras articuladas)             │
│ city.tsx  Capital Sombria em SVG (mapa, NPCs, pódios)                   │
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

### `client/src/App.tsx` (~3.800 linhas) — o jogo

Contém, nesta ordem aproximada:

1. **Tipos e catálogos de conteúdo** (dados puros, o melhor lugar para contribuir):
   `CLASSES`, `MOBS`, `CLASS_GEAR`/`ITEMS`/`EXTRA_GEAR`/`WINGS_CATALOG` (equipamentos e asas), `SKINS`/`COSPLAY_SKINS`/`EXTRA_SKINS` (25 skins), `BUILDINGS`, `TECHS`, `TROOPS`, `ASTRAL_TYPES`, `SYLPHS` (10), `RIVALS`, `MISSIONS`, `DUNGEONS`, `TITLES`, `FAME_RIVALS`, `MOUNTS` (35) + `MOUNT_CATEGORIES`, `CLASS_SKILLS`, `GEMS`, `TALENTS`, `SKILL_TREE`, `RUNES`, `GUARDIANS`, `PORTRAITS`, `COMPANIONS`.
2. **Cálculo de atributos** — soma classe + nível + equipamentos/sets + skin + montaria + título + astrals + tecnologias + talentos + runas; Força de Combate (FC).
3. **Componente `App`** — estado do jogo, telas (`classes`, `cidade`, `mobs`, `battle`, `equipment`, `skins`, `montarias`, `sylph`, `astrals`, `arena`, `equipe`, `campanha`, `catacumbas`, `ferreiro`, `habilidades`, `guardioes`, `missoes`, `titulos`), motor de batalha (turnos, QTE, combo, auto, FX sincronizado) e salvamento automático.

### `client/src/anim.tsx` (~4.500 linhas) — animação em canvas

Desenha quadro a quadro, sem sprites: herói articulado (membros, capa, cabelo, asas equipadas, arma por classe/estilo, acessório da skin), sylphs por variante, guardiões, tropas, monstros/chefões (dragão, lobo, slime…) e **todas as montarias** (sapo, raposa de nove caudas, nuvem/tapete/espada voadora, T-rex, águia, morcego, tartaruga, carros, moto, tanque, mecha, helicóptero, foguete…). Exporta `FigureCanvas`, usado em batalha, cidade, menus e pódios. Poses: idle, walk, attack, cast, hurt, die, victory etc., com curvas de movimento próprias.

### `client/src/city.tsx` (~1.000 linhas) — Capital Sombria

Mapa SVG em camadas 2.5D (1680×1050): prédios, fonte animada, barracas, árvores, estátuas, NPCs com diálogo, **pódios Top 1/2/3** com imagem e título de cada Top (o jogador entra no ranking pela fama), pathfinding simples com desvio de obstáculos e zoom responsivo.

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

## Onde mexer (guia de contribuição)

| Quero… | Mexa em |
|---|---|
| Nova skin / montaria / sylph / título / dungeon | Catálogo correspondente em `App.tsx` (+ desenho em `anim.tsx` se for visual novo) |
| Balancear classe, mob ou recompensa | `CLASSES`/`MOBS`/`CLASS_SKILLS` em `App.tsx`; documente em `docs/MECANICAS.md` |
| Nova arma/armadura/asa | `CLASS_GEAR`/`WINGS_CATALOG` em `App.tsx` + forma em `drawWeapon`/`equippedWings` (`anim.tsx`) |
| Visual da cidade / pódios / NPCs | `city.tsx` |
| Efeito de batalha novo | `theme.css` (classes `fx-*`) + disparo no motor de batalha em `App.tsx` |
| Campo novo no save | `gameStateSchema` em `server/src/actions.ts` **com `.default(...)`** |
| Rodar fora do Muse | Substituir `client/src/api.ts` e `server/` por backend próprio ou `localStorage` (ver README) |

## Convenções

- TypeScript **strict** com `noUncheckedIndexedAccess`: indexações retornam `T | undefined` — use guardas/fallbacks, não `!` sem pensar.
- Texto do jogo em **pt-BR**.
- Sem segredos nem dados de jogador no repositório: `app.db`, `.env` e builds estão no `.gitignore`.
- Performance primeiro no celular: evite `backdrop-filter`, partículas em massa e animações em imagens grandes (ver seção anti-lag do `theme.css`).
