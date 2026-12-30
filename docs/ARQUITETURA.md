# God Nero — Arquitetura

Space do Muse em TypeScript: React + three.js no cliente, ações tipadas no servidor, progresso em SQLite.

## Arquivos
- `client/src/App.tsx` — jogo e regras: telas/abas (Lobby, Dungeons, Equipamentos, Sistema/Núcleo, Legião, Guildas), catálogos (`CLASSES`, `PORTALS` 12, `ARENAS` 6, modos 4, `EQUIPMENT` 43 + conjuntos, `GUILDS`, `SKINS`, armas), progressão, drop 100%, NP e Painel MOD.
- `client/src/Arena3D.tsx` — three.js: Cidade das Sombras andável, modelo 3D do Nero (rosto/óculos/jaqueta), forma 3D de cada equipamento/skin, chefões por tipo, sombras, câmera e animações hack and slash. Pixel ratio/sombras adaptativos; pausa com aba escondida.
- `client/src/theme.css` — tema dark roxo/ciano, janela do Núcleo, barras e animações CSS.
- `client/src/api.ts` — cliente tipado das ações (única ponte cliente→servidor).
- `client/src/assets/*.webp` — artes de cenário/retrato (portal roxo, capital sombria, retrato do Nero e artes de chefões/legião). Personagens em jogo são modelos 3D em código, não arte 2D.
- `server/src/actions.ts` — `getGame` / `saveGame` / `resetGame` e o schema Zod completo do save. Campos novos têm `.default(...)`: atualizar o jogo nunca apaga progresso antigo.
- `server/src/schema.ts` + `drizzle/*.sql` — tabela `game_state` (1 linha, JSON do progresso) e migrações.

## Save
Um único JSON validado por Zod, gravado em SQLite pelo runtime do Space. O repositório **não** contém banco nem progresso (`app.db*` está no `.gitignore`).

## Dependências
React 19, three 0.180, TanStack Query, Drizzle ORM, Zod, Tailwind CSS 4 — tudo npm público, exceto `@hatch/space-sdk` (interno do runtime de Spaces do Muse, `file:/opt/hatch/...` em `package.json`).

## Rodar fora do Muse (fork standalone)
Substitua só as pontas do SDK: implemente `getGame/saveGame/resetGame` num backend próprio (ex.: Express/Fastify + SQLite) ou em `localStorage`, mantendo o mesmo JSON de save, e troque `client/build.mjs` por um bundler comum (Vite/Bun build com plugin Tailwind). O restante do jogo não depende do runtime.

## Onde mexer
- Novo portal/chefão/equipamento/guilda/skin: catálogos em `App.tsx` (+ forma 3D em `Arena3D.tsx` se for equipamento/chefão novo).
- Balanceamento: números nos catálogos e nas fórmulas de progressão em `App.tsx`.
- Campo novo no save: adicione em `server/src/actions.ts` **com default** e no estado inicial do cliente.
