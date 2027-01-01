# God Nero — Arquitetura

Space do Muse em TypeScript: cliente React (jogo chibi 2D, sprites gerados), ações tipadas no servidor e progresso em SQLite. O estado do jogo é um JSON validado; campos novos entram com valor padrão para nunca apagar progresso antigo.

## Camadas
- `client/src/` — interface e gameplay: mundo/mapas, batalha manual, coleções (skins, sets, montarias, criaturas), mochila, foto/molduras, Painel MOD e trilha sintetizada (WebAudio).
- `client/src/api.ts` — única ponte do cliente com o servidor (ler/salvar progresso).
- `server/src/actions.ts` + `schema.ts` — ações e esquema do banco (SQLite via Drizzle).
- `drizzle/` — migrações do banco.
- `space.json` / `package.json` — metadados do Space e scripts (Bun: typecheck/build).

## Rodar fora do Muse
O `@hatch/space-sdk` é interno. Para um fork standalone, troque `api.ts` e as ações do servidor por um backend próprio ou `localStorage`, mantendo o formato do estado do jogo. Artes binárias (.webp) podem ser enviadas manualmente pelo GitHub.

## Evolução online
A estrutura atual cobre conta, seleção de servidor e personagens salvos, com mundo povoado por NPCs/monstros/rivais do jogo. Multiplayer em tempo real exigirá um servidor de presença/sincronização dedicado além das ações de progresso.
