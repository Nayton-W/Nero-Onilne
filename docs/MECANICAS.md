# Nero Online — Mecânicas do jogo

Documentação completa dos sistemas do **Nero Online**. Os valores abaixo vêm direto dos catálogos em `client/src/App.tsx`; se você balancear o jogo num fork, atualize este arquivo junto.

## 1. Classes

Cinco classes, cada uma com vida, força, defesa, crítico, mana, velocidade, esquiva e um **especial** próprio:

| Classe | Estilo | Especial |
|---|---|---|
| **Guerreiro** | Forte e resistente, aguenta muita pancada | Golpe Brutal — golpe pesado de 2,5× o dano |
| **Mago** | Pouca vida, magia devastadora, mana alta | Bola de Fogo — explosão mágica de 3× |
| **Arqueiro** | Rápido e certeiro, crita toda hora | Chuva de Flechas — 3 flechas seguidas |
| **Assassino** | Sombra mortal, crítico gigante e muita esquiva | Ataque Furtivo — crítico garantido de 3× |
| **Deus** | O poder máximo em tudo | Juízo Divino — luz do céu: 4× o dano |

Além do especial, cada classe tem **4 habilidades** elementais (fogo, gelo, raio, sombra ou luz) desbloqueadas nos níveis 1, 3, 6 e 10, com custo de mana e recarga próprios — ex.: Guerreiro tem Corte Crescente, Impacto Sísmico, Dança das Lâminas e Golpe Brutal; Deus tem Punho Celestial, Trovão Divino, Chuva de Meteoros e Juízo Divino.

**Atributos e Força de Combate (FC):** ataque, defesa, vida, mana, crítico, velocidade e esquiva somam a FC do herói, exibida no HUD e usada no ranking. Subir de nível aumenta os atributos base; equipamentos, skin, montaria, título, astrals, tecnologias, talentos e runas somam por cima.

## 2. Batalha

Batalha em turnos dinâmicos, formação padronizada estilo Legend Online:

- **Formação alinhada:** herói grande no centro, **tropas** em formação, **sylph** e **guardião** atrás. Tamanhos padronizados e responsivos no celular.
- **Posição das tropas (troca ao vivo na arena):** na **frente**, as tropas tankam o dano pelo herói; **atrás**, causam **+30% de dano**.
- **Tiro certo por classe:** o projétil sai da arma e acerta o peito do alvo — flecha com haste/ponta/penas (Arqueiro), adaga girando (Assassino), onda de corte (Guerreiro), orbe elemental (Mago) e golpe do céu (Deus). A arma tem recuo/avanço no corpo, há mira tracejada com retículo e o impacto é sincronizado com o número de dano.
- **Ações:** atacar, usar habilidade/especial (consome mana, tem recarga), poção de vida, ultimate da sylph quando a carga enche, fugir.
- **QTE e combo:** acerte o comando rápido na tela para encadear combo e aumentar o dano.
- **Auto rápido:** modo automático que resolve a luta em velocidade.
- **Chefões:** entram com apresentação própria, são gigantes na arena e entram em **fúria abaixo de 30% de vida** (vinheta vermelha e mais dano).
- **Recompensas:** XP, **Neropod (NP)** e recursos conforme o modo (ouro, daru, honra, kyanite).

### Monstros e chefões do mapa

Slime Sombrio → Goblin → Lobo das Sombras → Orc → Esqueleto → **Dragão Negro** (chefão) → **Rei Demônio** (chefão) → **Deus Caído** (chefão final), desbloqueados por nível.

## 3. Capital Sombria (cidade)

Mapa 2.5D jogável: toque para andar (com desvio de obstáculos), NPCs clicáveis com diálogo e tudo acessível pelo botão **☰ Menu** enxuto — sem abas nem atalhos poluindo a tela. A Capital é a região central do **Mundo expandido** (seção 13).

No centro ficam os **três pódios dos deuses**, com estátuas sombrias e a **imagem do personagem** de cada Top:

1. **Rei Celestial** (Top 1, pódio do meio)
2. **Atirador Lendário** (Top 2)
3. **Rei dos Reis** (Top 3)

Sua posição é calculada pela **fama** (pontos de arena + vitórias + nível + World Boss + dungeons). Ao ultrapassar um Top, você toma o lugar dele no pódio, com seu retrato.

### Construções

| Construção | Efeito |
|---|---|
| Prefeitura | Limita o nível das outras construções |
| Quartel | Recruta/evolui tropas; maior = mais soldados e tropas melhores |
| Academia | Tecnologias com bônus permanentes |
| Fazenda | Produz **daru** com o tempo |
| Refinaria | Produz **ouro** com o tempo |
| Arena | Mais **honra** nas lutas PvP |

Recursos acumulam com o tempo real e são coletados na cidade.

### Tecnologias da academia

Lâminas Afiadas (+ataque), Muralha Viva (+defesa), Sangue de Titã (+vida) e Olho do Falcão (+crítico), por nível pesquisado.

### Tropas

Lanceiros Negros (tanque), Arqueiros Sombrios (dano à distância), Cavaleiros do Abismo (cavalaria pesada) e Magos de Guerra (magia dark) — recrutadas e evoluídas com daru, limitadas pelo Quartel.

## 4. Recursos

- **Neropod (NP)** — a moeda principal do jogo: batalhas, missões, Tabuleiro e Castelo de Magia; compra equipamentos, skins, montarias, runas e astrals. (No código, o campo do save continua se chamando `coins` por compatibilidade — só o nome exibido mudou, os valores são os mesmos.)
- **Ouro** — refinaria, dungeons e missões; upa construções/tecnologias e compra sylphs/montarias.
- **Daru** — fazenda e missões; recruta/evolui tropas e sylph.
- **Honra** — Arena PvP; compra itens e sylphs exclusivas.
- **Kyanite** — recurso avançado (ex.: guardião Serafim Caído).

## 5. Equipamentos e ferreiro

- **Slots:** arma, armadura, colar, capacete, botas, anel e **asas**.
- **Por classe:** 8 armas e 8 armaduras com forma própria desenhada (katana, foice, besta, garras, grimório…), mais capacetes, botas e anéis.
- **Asas equipáveis:** 6 tipos por classe — pena, morcego, cristal, fogo, raio e dourada — visíveis nas costas do personagem, com batida animada.
- **Raridades:** comum, raro, épico e lendário (preço e multiplicador de atributos crescentes).
- **Sets:** peças do mesmo conjunto somam bônus de conjunto.
- **Ferreiro:** **encante**, **refino** e **gemas** (5 tipos: ataque, defesa, vida, crítico…) encaixáveis nos equipamentos.

## 6. Skins (25)

Skins mudam roupa, cabelo, aura e **acessório** do personagem (bandana ninja, chapéu pirata, coroa, chifres, visor mecha…) e dão bônus de atributos. Incluem a linha clássica (Street Preto, Cavaleiro Sombrio, Mago Arcano, Caçador Noturno, Deus Supremo), skins cosplay e skins extras — algumas compráveis por nível/NP, outras como recompensa de dungeon.

## 7. Sylphs (10 pets elementais)

Cada sylph tem elemento, asa/cabelo/vestido próprios, dano que escala com o nível dela e um **ultimate** que carrega durante a batalha:

| Sylph | Elemento | Ultimate |
|---|---|---|
| Ignis, a Chama Negra | Fogo | Inferno Negro — 6× o dano dela |
| Yuki, a Neve Sombria | Gelo | Zero Absoluto — 5× + cura 30% |
| Raijin, a Tempestade | Raio | Fúria do Céu — 5× com crítico garantido |
| Nox, a Princesa do Abismo | Sombra | Eclipse Eterno — 5,5× + cura 25% |
| Aurora, a Serafim | Luz | Julgamento Celeste — 5× + cura 40% |
| Zephyr, a Borboleta do Vento | Vento | Furacão de Pétalas — 5,5× crítico |
| Gaia, a Guardiã da Floresta | Natureza | Fúria da Floresta — 5,5× + cura 20% |
| Mizu, a Sereia das Marés | Água | Tsunami Sombrio — 6× |
| Astra, a Filha das Estrelas | Estrela | Supernova — 6,5× crítico |
| Ryuna, a Princesa Dragão | Dragão | Sopro do Dragão Ancião — 7× |

## 8. Montarias (35)

Montarias dão bônus de dano, vida, defesa, crítico e velocidade, e o herói monta nelas de verdade na batalha e na cidade (sentado, em pé na nuvem/espada, pilotando…). Categorias incluem:

- **Invocações:** Sapo Gigante Invocado (estilo Naruto), Sapo Rei Dourado, Raposa de Nove Caudas, Nuvem Voadora Dourada, Tapete Voador Real, Espada Gigante Voadora.
- **Feras:** Cavalo de Fogo, Lobo Celestial, Unicórnio Sombrio, Grifo Real, Tigre Branco Divino, T-Rex Ancestral, Águia Gigante, Morcego do Abismo, Tartaruga Ilha, Serpente Marinha.
- **Lendárias:** Fênix Negra, Dragão Divino, Dragão de Gelo, Dragão da Tempestade, Ciclope Gigante, Fera Mutante Garra-X.
- **Veículos e tecnologia:** skate voador, moto futurista, carros (esportivo V12, muscle dourado, conversível neon, hipercarro, carro voador), tanque, monster truck, mecha gigante, helicóptero, foguete e nave estelar.

Algumas são compradas (NP/ouro/honra, com nível mínimo) e outras são recompensa de dungeon (ex.: Fênix Negra e Mecha Gigante).

## 9. Astrals, talentos, runas e guardiões

- **Astrals:** capture estrelas (Força, Muralha, Sorte, Vida) em 4 raridades (multiplicadores 1× / 1,8× / 3× / 5×), equipe em até 6 slots e evolua.
- **Talentos:** árvore de talentos com pontos por ramo.
- **Habilidades:** níveis próprios das skills do herói.
- **Runas:** 4 runas equipáveis (até 4) com bônus combinados.
- **Guardiões:** Sentinela de Obsidiana, Valquíria Prateada, Ceifador do Eclipse e Serafim Caído lutam ao seu lado na formação.

## 10. Modos de jogo

- **Mapa de monstros** — farm de XP/NP contra os 8 monstros e chefões.
- **Campanha** — fases em 4 regiões: Floresta Sombria, Ruínas Amaldiçoadas, Covil dos Chefões e Reino Sombrio — Capital.
- **Dungeons (4)** — Caverna do Rei Slime, Templo Dourado Amaldiçoado, Neo-Kyoto Subterrânea e Céu Partido; chefões reforçados com recompensa de skin e recursos.
- **Catacumbas** — andares progressivos (até 100) com recorde salvo.
- **World Boss** — chefão gigante com recompensas grandes e fama.
- **Arena PvP** — lute contra 5 rivais heróis (Kael Sombrio, Luna Arcana, Ragnar Negro, Yuna Celestial e Dante, o Caído) por pontos e honra; ranking exibido na tela.
- **Templo dos Heróis / Sala de Equipe** — escolha companheiros, monte o time, marque pronto e inicie a batalha **3v3**.
- **Missões diárias (6)** — vença batalhas, colete recursos, upe construção/tecnologia, capture astral, vença na arena, recrute/evolua tropas; resetam todo dia.

> Rivais, companheiros e ranking são personagens do jogo (NPCs), não jogadores online em tempo real.

## 11. Títulos e fama

9 títulos desbloqueáveis (Caçador de Slimes, Colecionador de Astrals, Senhor da Cidade, Matador de Dragões, Campeão da Arena, Pesadelo do World Boss, Lenda Viva, Top 1 do Hall da Fama, Deus Supremo), exibidos **animados sobre o personagem**, cada um com bônus de atributos. A fama alimenta o Hall da Fama e os pódios da cidade.

## 12. Retrato e progresso salvo

- **Retrato do personagem:** escolha um preset ou envie sua foto; aparece no HUD, nos pódios e na equipe.
- **Progresso salvo automaticamente** no servidor (classe, nível, recursos/NP, equipamentos, skins, montarias, construções, missões, recorde das catacumbas, regiões desbloqueadas e região atual, vitórias/derrotas do Tabuleiro, casa do Castelo de Magia, pontos da Copa, feitiços aprendidos, histórico de quadribol etc.). Campos novos de atualizações têm valor padrão, então progresso antigo nunca é apagado por uma atualização.
- **Recomeçar:** a opção de reset apaga o progresso e volta à tela de classes.

## 13. Mundo expandido — 8 regiões exploráveis

Estilo Dungeon Hunter: o mapa da cidade cresceu e virou um **mundo com 8 regiões** ligadas por **portais** (e pela barra de regiões). Você anda tocando no chão, a câmera segue o personagem, os **mobs vagam pelo mapa** (toque num mob para entrar na batalha dele) e cada região tem um **NPC guardião** — fale com ele para receber a **bênção (+vida e mana)**. Região nova libera por **nível**; a exploração (regiões desbloqueadas + região atual) fica salva no progresso. A Capital continua sendo a cidade completa (construções, NPCs, pódios).

| Região | Libera no nível | Mob do mapa | Chefão da região | Guardião |
|---|---|---|---|---|
| ♜ Capital Sombria | 1 | Slime Sombrio | — | Sentinela |
| ♣ Floresta Sombria | 2 | Lobo das Sombras | Goblin Rei | Caçadora Élfa |
| ☀ Deserto de Cinzas | 4 | Orc do Deserto | Esfinge Caída | Mercador Nômade |
| ❄ Reino de Gelo Eterno | 6 | Esqueleto Glacial | Rainha do Inverno | Oráculo do Gelo |
| ♨ Vulcão do Dragão | 8 | Dragão Negro | Dragão Ancião | Ferreiro do Vulcão |
| ☁ Reino do Céu | 10 | Guardião Celestial | Arcanjo Caído | Sacerdotisa Celestial |
| ♆ Inferno Carmesim | 12 | Rei Demônio | Senhor do Inferno | Alma Arrependida |
| ◉ Abismo Final | 14 | Deus Caído | Deus Caído | Eco do Criador |

Catálogo em `client/src/mundo.tsx` (`REGIONS`).

## 14. Tabuleiro do Nero (Ludo insano)

Jogo de tabuleiro interativo no menu, anime dark: **você contra Ragnar Negro, Yuna Celestial e Dante, o Caído** (controlados pelo jogo — não é multiplayer online). Regras:

- **2 peões por jogador**; tire **6** no dado para sair da base. Circuito de 44 casas + reta final até o centro; vence quem levar os 2 peões ao centro.
- **Captura:** cair na casa de um peão rival manda ele de volta pra base (casas ✦ são seguras).
- **Casas especiais:** ✦ segura · ? carta de efeito · ⚔ batalha de dados contra o líder · ● +40 NP na sacola da partida · ☠ armadilha (volta 3 casas).
- **8 cartas de efeito:** Avanço Relâmpago (+3 casas), Empurrão Sombrio (rival mais avançado volta 4), Escudo Divino (protege da próxima captura), Roubo do Eclipse (rouba 50 NP do líder), Dado do Destino (jogue de novo), Portal Arcano (teleporta para a próxima casa segura), Duelo de Dados (vencer avança +4, perder volta 3) e Troca de Almas (troca de lugar com o peão rival mais avançado).
- **Recompensa no progresso principal:** vitória = **300 NP + 150 XP**; derrota = 50 NP + 40 XP de consolo — sempre mais a sacola de NP coletada no caminho. Vitórias/derrotas do Tabuleiro ficam salvas.

Código em `client/src/tabuleiro.tsx`.

## 15. Castelo de Magia (expansão Harry Potter)

Universo de magia em homenagem a Harry Potter, acessível pelo menu igual ao Tabuleiro: você **entra no castelo** e navega pelas áreas — Salão Principal, Casas/Chapéu Seletor, Minha Sala (sala comunal), Feitiços, Quadribol e Copa das Casas. Arte própria do jogo (castelo e salão pintados). Tudo que você ganha aqui (NP, XP, pontos) entra no progresso principal e fica salvo.

### Salão Principal e mural das casas

O salão tem as **bandeironas das 4 casas**, velas flutuantes e o **mural com ampulhetas** mostrando os pontos de cada casa e o ranking da Copa em tempo real.

### Chapéu Seletor e as 4 casas

Cerimônia com **3 perguntas** e suspense: o Chapéu vota conforme suas respostas e grita sua casa para o salão inteiro — ou escolha a casa direto. Cada casa tem cor, brasão/animal, **bônus real de atributos** (entra no cálculo da FC) e **sala comunal** própria:

| Casa | Animal | Traço | Bônus | Sala comunal |
|---|---|---|---|---|
| Grifinória | 🦁 Leão | Coragem e ousadia | +10 de dano, +4 de velocidade | Torre da Grifinória |
| Sonserina | 🐍 Serpente | Astúcia e ambição | +6% de crítico, +6 de dano | Masmorras da Sonserina |
| Corvinal | 🦅 Águia | Sabedoria e criatividade | +60 de mana, +5 de dano | Torre da Corvinal |
| Lufa-Lufa | 🦡 Texugo | Lealdade e paciência | +120 de vida, +6 de defesa | Toca da Lufa-Lufa |

### Sala comunal

A sala da sua casa: **lareira que restaura vida e mana por completo**, conversa com os colegas e **quiz** (6 perguntas) valendo **+5 pontos** para a casa, +25 NP e +20 XP por acerto.

### Aulas de feitiços (gestos da varinha)

**6 feitiços** aprendidos lançando a sequência de gestos (↑ ↓ ← →) contra o tempo. Acertar aprende o feitiço e rende pontos para a casa + NP + XP; lançamentos ficam contados no progresso.

| Feitiço | Efeito | Gestos | Pontos | NP | XP |
|---|---|---|---|---|---|
| Lumos | Luz na ponta da varinha | ↑ → ↑ | 8 | 40 | 30 |
| Alohomora | Abre fechaduras | → ↓ ← ↑ | 10 | 55 | 40 |
| Wingardium Leviosa | Levita objetos | ↑ ← ↑ → ↑ | 14 | 80 | 60 |
| Accio | Atrai objetos | ← ← → ↓ → | 14 | 80 | 60 |
| Expelliarmus | Desarma o oponente | → ↑ → ↓ ← → | 18 | 110 | 85 |
| Expecto Patronum | Invoca um guardião de luz | ↑ → ↓ → ↑ ← ↑ | 26 | 170 | 130 |

### Quadribol jogável

Partida de **45 segundos** da sua casa contra uma casa rival: arraste a **vassoura** pelo campo (ou use as setas do teclado), arremesse a **goles** nos aros acertando a barra de força na faixa verde (**gol = 10 pontos**) e persiga o **pomo de ouro** — pegá-lo vale **150 pontos** e encerra a partida. Vitória/derrota, NP, XP e pontos da Copa entram no progresso; histórico de quadribol fica salvo.

### Copa das Casas

Pontos vêm de feitiços, quiz e quadribol, somados à pontuação base de cada casa. Marcos de temporada pagam prêmios coletáveis uma vez:

| Marco | Pontos da sua casa | Prêmio |
|---|---|---|
| Bronze da Copa | 180 | 300 NP + 200 XP |
| Prata da Copa | 260 | 600 NP + 400 XP |
| Ouro da Copa | 380 | 1.200 NP + 800 XP |
| Taça Lendária | 550 | 2.500 NP + 1.600 XP |

Código em `client/src/castelo.tsx` (`HOUSES`, `SPELLS`).

## 16. Menu enxuto e navegação entre universos

O menu foi enxugado (excessos removidos) e virou a porta de entrada de tudo, sem poluir a tela do jogo:

- **Jogar agora** (topo do menu): ♜ Mundo/Capital (8 regiões) · 🏰 Castelo de Magia · 🎲 Tabuleiro · † Batalha.
- **Aventuras:** Sala de Equipe, Instâncias, Ranking, Mapas/Dungeons, Catacumbas, Missões.
- **Personagem:** Personagem, Classe, Roupas/Skins, Títulos, Habilidades, Ferreiro.
- **Companheiros:** Sylph, Guardiões (Pet), Montarias, Astrals.
- Opções: Modo Deus, Auto-batalha e Novo jogo (apagar progresso, com confirmação).

A moeda exibida em todo o jogo é **Neropod (NP)**.

## 17. Caça dinâmica, drop 100%, SSSS Supremo e Painel MOD

### Caça dinâmica estilo Dungeon Hunter

O jogo ficou dinâmico: **nada de ficar clicando em menu de dungeon/catacumba**. Você anda pelos mapas das 8 regiões e luta no caminho:

- **Encostou, lutou:** andando pelo mapa, ao chegar perto de um mob a batalha começa sozinha (também dá pra tocar no mob e escolher "Lutar agora").
- **Chefão do mapa:** no fim de cada região (ponto rosa no minimapa) espera o chefão da região — Goblin Rei (Floresta), Esfinge Caída (Deserto), Rainha do Inverno (Gelo), Dragão Ancião (Vulcão), Arcanjo Caído (Céu), Senhor do Inferno (Inferno) e Deus Caído (Abismo) — maior, mais forte e com recompensa multiplicada.
- **Botão Caça dinâmica** na tela do Mundo: ligado, ao vencer você já emenda na próxima luta do mapa sem clicar em nada — **chefão a cada 5 vitórias** da sequência. Na tela de vitória, "Continuar andando e caçando no mapa" volta pra exploração e "Lutar com o próximo mob agora" emenda direto.
- O menu enxugou junto: "Jogar agora" tem **Caçar no Mapa** e a seção Aventuras ficou só com Sala de Equipe, Ranking e Missões (instâncias/dungeons/catacumbas saíram do menu; a caça é no mapa).

### Drop 100% (todo mob/chefão dropa item)

Toda vitória contra mob/chefão (mapa, dungeon, campanha, catacumbas, World Boss) dropa **1 item da sua classe, 100% garantido**, exibido em destaque na tela de vitória:

| Quem dropa | Raridades possíveis |
|---|---|
| Mob do mapa | Comum 22% · Raro 33% · Épico 27% · Lendário 15% · **SSSS Supremo 3%** |
| Chefão (mapa, dungeon, World Boss, guardião) | Épico 15% · **Lendário 50% · SSSS Supremo 35%** |

- O drop prefere item que você **ainda não tem**; se já tiver tudo da raridade sorteada, cai o melhor item que falta; coleção completa vira **sacola de NP** (400 NP mob / 2.500 NP chefão).
- Se o item dropado for **melhor que o equipado no slot, equipa automaticamente** (e cura um pouco) — dinâmica sem abrir menu. Senão, vai pra mochila.
- Arena PvP não dropa item (paga honra/pontos, como antes).

### Raridade SSSS Supremo

Nova raridade acima do lendário (rosa neon): **set completo de 7 peças por classe** — arma, armadura, colar, capacete, botas, anel e asas SSSS (ex.: Foice SSSS Celestial do Criador, Armadura SSSS do Dragão Divino, Asas SSSS do Criador) — com atributos muito acima do lendário, bônus de set SSSS (2/4/6 peças, multiplicador 3,8×) e o título **SSSS Supremo** (+60 dano, +400 vida, +25 defesa, +20% crítico) ao ter uma peça. Cai de chefão (35%) e raramente de mob (3%), ou libera no Painel MOD.

### Painel MOD (só do dono)

No ☰ Menu, seção **👑 Painel MOD · só Nayton**, com botões que **só adicionam** (progresso nunca é apagado):

| Botão | Efeito |
|---|---|
| 🔓 Desbloquear TUDO | Todos os itens (incl. SSSS equipado), skins, montarias, sylphs, guardiões, runas, títulos, regiões, dungeons, feitiços do Castelo, construções/tecnologias no 30, NP infinito e nível 100 |
| 👑 Lendários + SSSS | Todos os itens lendários e SSSS de todas as classes; set SSSS da sua classe equipado + título SSSS Supremo |
| 💎 NP infinito | 99.999.999 NP + ouro/daru/cianita no talo, honra e 9.999 poções |
| ⬆ Nível máximo | Nível 100, vida/mana cheias e Modo Deus ligado |
| ✿ Skins/Montarias/Títulos | Todas as skins, montarias, sylphs, guardiões, runas e títulos liberados |
| ✚ Vida e mana cheias | Restaura na hora |
