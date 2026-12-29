# Nero Online ⚔️🌑

![Prévia do Nero Online — Capital Sombria, pódios Top 1/2/3 e HUD premium](docs/preview.webp)

**Nero Online** é um MMORPG 2.5D anime dark, estilo *Legend Online / Wartune*, feito para rodar no celular: você anda pela **Capital Sombria**, sobe de nível, monta seu exército, equipa asas e montaria, e encara batalhas dinâmicas em formação contra monstros, chefões e rivais da arena — tudo com progresso salvo.

Repositório oficial: **https://github.com/Nayton-W/Nero-Onilne**

---

## ✨ Destaques

- **5 classes jogáveis** — Guerreiro, Mago, Arqueiro, Assassino e **Deus** (a classe suprema), cada uma com especial próprio, atributos e visual.
- **Cidade viva e jogável** — Capital Sombria com NPCs clicáveis, fonte, construções e os **três pódios dos deuses** no centro: **Rei Celestial** (Top 1), **Atirador Lendário** (Top 2) e **Rei dos Reis** (Top 3), com a imagem do personagem de cada Top. Suba sua fama e tome lugar no pódio.
- **Batalha dinâmica estilo Legend Online** — formação padronizada e alinhada (herói grande no centro, tropas na frente tankando ou atrás com **+30% de dano**, sylph e guardião atrás), **tiro certo por classe** (flecha, adaga girando, onda de corte, orbe elemental), animação da arma com recuo/avanço, mira, impacto sincronizado com o número de dano, **QTE**, **combo**, modo **Auto rápido** e chefão gigante com fúria abaixo de 30% de vida.
- **25 skins** com acessório próprio (bandana ninja, chapéu pirata, coroa, chifres, visor mecha…) e bônus de atributos.
- **10 sylphs** (pets elementais) com asa, cabelo e **ultimate** próprios — fogo, gelo, raio, sombra, luz, vento, natureza, água, estrela e dragão.
- **35 montarias** — sapo gigante invocado estilo Naruto, raposa de nove caudas, nuvem e espada voadoras, dragões, fênix, T-rex, carros, moto, tanque, helicóptero, foguete e muito mais.
- **Equipamentos por classe** — 8 armas e 8 armaduras por classe com forma própria (katana, foice, besta, garras, grimório…), capacete, botas, anel, colar e **6 asas equipáveis por classe** (pena, morcego, cristal, fogo, raio e dourada) visíveis nas costas. Raridades, sets, encante, refino e gemas no ferreiro.
- **Sistemas de progressão** — construções da cidade, tecnologias da academia, tropas, astrals, talentos, runas, habilidades, guardiões, títulos animados e Hall da Fama.
- **Modos de jogo** — campanha por regiões, dungeons, catacumbas, World Boss, Arena PvP contra rivais, Sala de Equipe / Templo dos Heróis com batalha **3v3**, missões diárias.
- **Retrato do personagem** escolhível (presets ou foto enviada) e **progresso salvo** automaticamente — feche e continue de onde parou.
- **Leve e limpo no celular** — visual premium dark/dourado, sem poluição visual, tudo pelo botão ☰ Menu.

> Observação honesta: os rivais da arena, companheiros de equipe e o ranking de fama são personagens do próprio jogo (NPCs), não jogadores online em tempo real.

## 🎮 Como jogar (resumo)

1. Escolha sua classe na tela de criação.
2. Ande pela Capital Sombria tocando no mapa e fale com os NPCs — ou abra o ☰ Menu para ir a qualquer tela.
3. Batalhe contra monstros para ganhar XP, moedas e recursos; use o especial quando a mana encher, acerte o QTE para combo e carregue o ultimate da sylph.
4. Colete recursos da cidade, upe construções e tecnologias, recrute tropas e capture astrals.
5. Compre skins, montarias, asas e equipamentos; suba na arena e no Hall da Fama até tomar o pódio.

As regras completas estão em **[docs/MECANICAS.md](docs/MECANICAS.md)**.

## ▶️ Como executar

O Nero Online foi construído como um **Space do Muse** (TypeScript): o cliente React e as ações do servidor rodam no runtime de Spaces do Muse, que fornece o pacote `@hatch/space-sdk`, o banco SQLite do progresso e o build.

**Dentro do Muse (forma oficial):** o jogo já roda publicado como Space — é só abrir e jogar, com progresso salvo na conta.

**A partir deste repositório (desenvolvimento):**

Pré-requisitos: [Bun](https://bun.sh) 1.3+ e acesso ao runtime de Spaces do Muse (o `@hatch/space-sdk` é um pacote interno desse runtime, referenciado em `package.json` como `file:/opt/hatch/...`).

```bash
git clone https://github.com/Nayton-W/Nero-Onilne.git
cd Nero-Onilne
bun install
bun run typecheck   # checagem de tipos (cliente + servidor)
bun run build       # gera client/dist e server/dist
```

> ⚠️ Fora do runtime do Muse, o `bun install` não resolve o `@hatch/space-sdk` (ele não é publicado no npm). Para rodar 100% standalone num fork, é preciso substituir essa camada: o cliente chama o servidor só por `client/src/api.ts` (ações tipadas `getGame`/`saveGame`/`resetGame`) e o servidor persiste um único JSON de progresso (`server/src/actions.ts` + `schema.ts`). Trocar essas duas pontas por um backend próprio (ex.: Express/Fastify + SQLite) ou por `localStorage` mantém todo o jogo funcionando. Veja [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## 🍴 Como dar fork

1. No GitHub, abra https://github.com/Nayton-W/Nero-Onilne e clique em **Fork** (canto superior direito).
2. Clone o seu fork:
   ```bash
   git clone https://github.com/SEU-USUARIO/Nero-Onilne.git
   cd Nero-Onilne
   ```
3. Crie uma branch para a sua mudança:
   ```bash
   git checkout -b minha-melhoria
   ```
4. Faça suas alterações (dicas de onde mexer em [docs/ARQUITETURA.md](docs/ARQUITETURA.md)), commite e suba:
   ```bash
   git add .
   git commit -m "Descreva sua mudança"
   git push origin minha-melhoria
   ```
5. Abra um **Pull Request** da sua branch para a `main` do repositório original.

Ideias boas para fork: novas skins/montarias/sylphs (são catálogos de dados em `client/src/App.tsx`), novos chefões e dungeons, balanceamento de classes, tradução, ou o backend standalone descrito acima.

## 🗂️ Estrutura do projeto

```
Nero-Onilne/
├── README.md                  # este arquivo
├── icon.webp                  # ícone do jogo
├── space.json                 # metadados do Space (nome, descrição, runtime)
├── package.json               # scripts e dependências (Bun)
├── tsconfig.base.json         # TypeScript strict compartilhado
├── client/
│   ├── index.html             # entrada (pt-BR, viewport mobile)
│   ├── build.mjs              # build do cliente via SDK
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx            # o jogo: telas, catálogos (classes, skins,
│       │                      #   sylphs, montarias…), batalha e regras
│       ├── anim.tsx           # motor de animação em canvas (personagens,
│       │                      #   armas, asas, montarias, sylphs, chefões)
│       ├── city.tsx           # Capital Sombria: mapa, NPCs, pódios Top 1/2/3
│       ├── api.ts             # cliente tipado das ações do servidor
│       ├── main.tsx           # bootstrap React
│       ├── theme.css          # tema premium dark/dourado + animações CSS
│       └── assets/            # artes pintadas (.webp)
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts         # getGame / saveGame / resetGame (Zod)
│       └── schema.ts          # tabela game_state (progresso em JSON)
├── drizzle/                   # migrações SQL do banco
│   ├── 0001_initial.sql
│   ├── 0002_game_state.sql
│   └── meta/_journal.json
└── docs/
    ├── MECANICAS.md           # documentação completa das mecânicas
    ├── ARQUITETURA.md         # como o código se organiza e onde mexer
    └── preview.webp           # prévia visual aprovada do jogo
```

## 🛠️ Tecnologias

- **TypeScript** (strict) + **React 19** + **TanStack Query**
- **Tailwind CSS v4** + CSS próprio (tema, FX de batalha, animações)
- **Canvas 2D** para personagens e montarias animados quadro a quadro (`anim.tsx`)
- **SVG** para a cidade em camadas 2.5D (`city.tsx`)
- **Zod** para validar o estado do jogo salvo
- **Drizzle ORM + SQLite** para persistência do progresso
- **Bun** como runtime/bundler

## 📚 Documentação

- **[docs/MECANICAS.md](docs/MECANICAS.md)** — classes, batalha, cidade, equipamentos, skins, sylphs, montarias, arena, fama e todos os sistemas.
- **[docs/ARQUITETURA.md](docs/ARQUITETURA.md)** — organização do código, fluxo de dados e guia para contribuir.

## 🔒 Privacidade

Este repositório contém **somente o código-fonte e as artes do jogo**. Não há senhas, tokens, dados pessoais nem progresso salvo de jogador (o banco `app.db` fica fora do Git — veja `.gitignore`). O nome "Nayton" aparece como nome do herói dentro do jogo; troque em `client/src/App.tsx`/`city.tsx` se for fazer seu próprio fork.

## 👤 Autor e licença

Criado por **Nayton** ([@Nayton-W](https://github.com/Nayton-W)) com o Muse.

Licença: a definir pelo autor. Até lá, todos os direitos reservados — forks para estudo e contribuição via Pull Request são bem-vindos.
