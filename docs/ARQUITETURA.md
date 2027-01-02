# God Nero — Arquitetura

Space do Muse em TypeScript: cliente React (jogo chibi 2D, sprites gerados), ações tipadas no servidor e progresso em SQLite. O estado do jogo é um JSON validado; campos novos entram com valor padrão para nunca apagar progresso antigo. O **save é isolado por jogador**: cada jogador lê e grava somente o próprio estado, sem compartilhar nem sobrescrever o progresso de outro.

## Camadas
- `client/src/` — interface e gameplay: **login premium**, **tutorial guiado**, **história em 6 capítulos**, mundo/**mapas expandidos com câmera** (clicar para andar), **NPCs com diálogo/presente**, batalha manual, **evento diário/ranking**, **loja/gacha**, coleções (skins, sets, montarias, criaturas), mochila, foto/molduras, Painel MOD e **sons/música por mapa** sintetizados (WebAudio).
- `client/src/api.ts` — única ponte do cliente com o servidor (ler/salvar progresso).
- `server/src/actions.ts` + `schema.ts` — ações e esquema do banco (SQLite via Drizzle).
- `drizzle/` — migrações do banco.
- `space.json` / `package.json` — metadados do Space e scripts (Bun: typecheck/build).

## Rodar fora do Muse
O `@hatch/space-sdk` é interno. Para um fork standalone, troque `api.ts` e as ações do servidor por um backend próprio ou `localStorage`, mantendo o formato do estado do jogo. Artes binárias (.webp) podem ser enviadas manualmente pelo GitHub.

## Evolução online
A estrutura atual (v4.0) cobre conta com **login premium**, seleção de servidor, personagens salvos e **save isolado por jogador**, história em 6 capítulos, tutorial, evento diário/ranking, gacha, NPCs com diálogo/presente, mapas expandidos com câmera, chefes em 3 fases e Arena PvP insana. Multiplayer em tempo real exigirá um servidor de presença/sincronização dedicado além das ações de progresso.
