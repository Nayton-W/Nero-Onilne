# God Nero 👑💜

![Portal roxo do God Nero](docs/preview.webp)

**God Nero** é o jogo 3D original do Nayton, feito para o celular: você anda pela **Cidade das Sombras**, entra em **portais/dungeons**, encara chefões em **hack and slash estiloso (ranking D→SSS)** e comanda a **Legião do Véu** — com classes, equipamentos que mudam a forma do personagem, guildas, Núcleo, moeda **NP**, drop 100% e **Painel MOD**. Progresso salvo automaticamente.

Repositório: **https://github.com/Nayton-W/Nero-Onilne**

> Universo, nomes, artes e personagens originais do God Nero — só inspiração nas mecânicas de jogos de caçadores/portais e hack and slash. Sem arquivos, nomes ou marcas de outros jogos/animes.

## ✨ Novidades desta atualização

- **Cidade das Sombras 3D andável e lapidada** — avenida simétrica, praça do portal gigante, prédios alinhados com vitrines/letreiros neon, postes, árvores, bancos, lua e estrelas. Ande com o Nero 3D (joystick na tela + WASD/setas), NPCs caçadores nas bordas e pontos de interação: ferreiro, loja de skins, guilda, posto da Legião e portal, com botão contextual ao se aproximar. Sombras fora do lobby (só na batalha e na aba Legião) — visual limpo, herói em destaque.
- **Nero 3D detalhado** — rosto adulto, olhos castanhos atrás dos óculos de armação, cabelo em camadas, jaqueta street preta aberta, calça e tênis de sola clara. Retrato na barra de status em moldura brilhante dark com selo de rank. Modelos 3D low-poly gerados em código com three.js (volume, iluminação, sombra projetada e câmera 3D) — sem personagem em arte 2D.
- **Variação de batalha** — **12 portais/dungeons** (novos: Golem de Pedra Negra, Serpente do Véu, Ceifador Sem Rosto), **6 arenas** com cenário 3D e bônus reais (estilo, crítico, dano, mana, ultimate, NP) e **4 modos**: Caçada, Horda (3 ondas), Pesadelo e Show de Estilo. Chefões com padrão próprio: guarda frontal, botes duplos, sopro, roubo de vida/mana, fúria precoce.
- **Hack and slash responsivo** — idle, dash, ataque por arma (adagas/katana/espada grande/foice/punhos/arco/cajado), launcher, juggle aéreo, slam, esquiva perfeita, sombras lutando junto e ultimate **SOMBRAS, VENHAM!** com câmera cinematográfica. Input no toque (`pointerdown`) com buffer de ataque, cooldowns menores, pixel ratio/sombras adaptativos e pausa com aba escondida.
- **43 equipamentos que mudam a forma do Nero 3D** — cada peça com modelo 3D próprio no corpo (arma, armadura, elmo/coroa/óculos/máscara, botas, anel, asas, amuleto), ícone grande, faixa dos equipados, prévia **“Ver no Nero”** e **4 conjuntos** com bônus de 3 peças. Equipou, aparece no personagem.
- **Progressão realista** — nível máximo 60, XP/dano/vida/FC coerentes, ranks E→SOBERANO, atributos alocáveis (FOR/AGI/VIT/INT/PER) e saves antigos normalizados sem apagar progresso.

## 🎮 Sistemas do jogo

- **6 classes originais** — Necromante Soberano, Lâmina Fantasma, Guardião do Véu, Arqueiro Arcano, Mago do Vazio e Lutador do Abismo, cada uma com arma e bônus próprios.
- **12 portais/dungeons** por rank (E até o Portal do Trono Sombrio), com chefão 3D por tipo: fera, cavaleiro, rainha, anjo caído, demônio, dragão, golem, serpente e ceifador.
- **Legião do Véu** — vincule a sombra de chefões derrotados (extração com tentativas), monte seu exército e lute com sombras ao seu lado.
- **Núcleo (Sistema)** — janela azul do caçador: status, atributos, missões diárias do Núcleo e recompensas em pontos/NP.
- **Guildas** — Legião de Nero (sua guilda) e guildas rivais com bônus reais de atributos conforme o rank.
- **Skins** que mudam cores/aura do modelo 3D, compráveis com **NP** (grátis no MOD).
- **Drop 100%** em toda vitória, com raridades até **Supremo (SSSS)** e auto-equipar quando o drop é melhor.
- **Painel MOD** do dono: desbloquear equipamentos/skins, NP, nível, sombras e mais — só adiciona, nunca apaga progresso.
- **Progresso salvo** no servidor (um JSON validado por Zod em SQLite); campos novos do save têm valor padrão, então atualizar nunca apaga o progresso.

> Honesto: rivais, guildas e NPCs são personagens do próprio jogo (não é multiplayer online em tempo real), e os modelos 3D são low-poly em código.

## 🕹️ Como jogar (resumo)

1. Escolha sua classe e ande pela **Cidade das Sombras** com o joystick (ou WASD/setas); aproxime-se dos pontos de interação para abrir ferreiro, skins, guilda, Legião e portal.
2. Abra **Dungeons**, escolha portal, arena e modo — e lute: ataque, dash, launcher/juggle, troca de arma, esquiva perfeita e ultimate quando carregar.
3. Vença para ganhar XP, **NP** e **drop 100%**; tente vincular a sombra do chefão para a Legião.
4. Equipe peças na aba **Equipamentos** e veja a forma do Nero mudar em 3D; complete conjuntos para o bônus.
5. Suba de nível/rank, distribua atributos no **Núcleo**, cumpra missões diárias e entre numa **guilda**.

Regras completas em **[docs/MECANICAS.md](docs/MECANICAS.md)**.

## ▶️ Como executar

O God Nero foi construído como um **Space do Muse** (TypeScript): cliente React + three.js e ações do servidor rodam no runtime de Spaces do Muse, que fornece `@hatch/space-sdk`, o banco SQLite do progresso e o build.

**Dentro do Muse (forma oficial):** abra o Space **God Nero** e jogue, com progresso salvo na conta.

**A partir deste repositório (desenvolvimento):** pré-requisitos [Bun](https://bun.sh) 1.3+ e acesso ao runtime de Spaces do Muse (o `@hatch/space-sdk` é interno, referenciado em `package.json` como `file:/opt/hatch/...`; o restante — React, three, Drizzle, Zod — é npm público).

```bash
git clone https://github.com/Nayton-W/Nero-Onilne.git
cd Nero-Onilne
bun install
bun run typecheck   # cliente + servidor
bun run build       # gera client/dist e server/dist
```

> ⚠️ Fora do runtime do Muse, o `bun install` não resolve o `@hatch/space-sdk` (não é publicado no npm). Para rodar standalone num fork, substitua essa camada: o cliente chama o servidor só por `client/src/api.ts` (ações `getGame`/`saveGame`/`resetGame`) e o servidor persiste um único JSON de progresso (`server/src/actions.ts` + `schema.ts`). Trocar essas pontas por um backend próprio ou `localStorage` mantém o jogo funcionando. Veja [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## 🍴 Como dar fork

1. Abra https://github.com/Nayton-W/Nero-Onilne e clique em **Fork**.
2. Clone seu fork e crie uma branch: `git checkout -b minha-melhoria`
3. Altere (dicas em [docs/ARQUITETURA.md](docs/ARQUITETURA.md)), commite e suba: `git push origin minha-melhoria`
4. Abra um **Pull Request** para a `main` do repositório original.

Ideias: novos portais/chefões, equipamentos e conjuntos (catálogos em `client/src/App.tsx`), novas formas 3D (`client/src/Arena3D.tsx`), balanceamento, tradução ou o backend standalone.

## 🗂️ Estrutura

```
├── README.md                  # este arquivo
├── icon.webp                  # ícone do jogo
├── space.json                 # metadados do Space (God Nero)
├── package.json               # scripts e dependências (Bun)
├── tsconfig.base.json
├── docs/
│   ├── MECANICAS.md           # regras e sistemas
│   ├── ARQUITETURA.md         # código, save e como mexer
│   └── preview.webp           # prévia (portal roxo)
├── client/
│   ├── index.html             # entrada pt-BR, viewport mobile
│   ├── build.mjs              # build do cliente via SDK
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx            # jogo: telas, catálogos (classes, 12 portais,
│       │                      #   6 arenas, 4 modos, 43 equipamentos, guildas),
│       │                      #   Núcleo, Legião, MOD, NP e regras
│       ├── Arena3D.tsx        # three.js: Cidade das Sombras andável, Nero 3D,
│       │                      #   equipamentos no corpo, chefões, hack and slash
│       ├── api.ts             # cliente tipado das ações do servidor
│       ├── main.tsx           # bootstrap React
│       ├── theme.css          # tema dark roxo/ciano + animações
│       └── assets/            # artes de cenário/retrato (.webp)
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts         # getGame/saveGame/resetGame + schema do save (Zod)
│       └── schema.ts          # tabela game_state (Drizzle/SQLite)
└── drizzle/                   # migrações SQL do banco do progresso
```

## 🔒 O que NÃO vai pro Git

Progresso salvo (`app.db*`, `*.db`, `blobs/`), segredos (`.env*`, chaves), `node_modules/`, builds (`client/dist`, `server/dist`, `.space-build*/`) e auditorias — tudo coberto pelo `.gitignore`. Este pacote contém só código-fonte, artes e docs.
