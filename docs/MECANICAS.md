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
- **Recompensas:** XP, moedas e recursos conforme o modo (ouro, daru, honra, kyanite).

### Monstros e chefões do mapa

Slime Sombrio → Goblin → Lobo das Sombras → Orc → Esqueleto → **Dragão Negro** (chefão) → **Rei Demônio** (chefão) → **Deus Caído** (chefão final), desbloqueados por nível.

## 3. Capital Sombria (cidade)

Mapa 2.5D jogável: toque para andar (com desvio de obstáculos), NPCs clicáveis com diálogo e tudo acessível pelo botão **☰ Menu** — sem abas nem atalhos poluindo a tela.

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

- **Moedas** — batalhas e missões; compram equipamentos, skins e montarias.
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

Skins mudam roupa, cabelo, aura e **acessório** do personagem (bandana ninja, chapéu pirata, coroa, chifres, visor mecha…) e dão bônus de atributos. Incluem a linha clássica (Street Preto, Cavaleiro Sombrio, Mago Arcano, Caçador Noturno, Deus Supremo), skins cosplay e skins extras — algumas compráveis por nível/moedas, outras como recompensa de dungeon.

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

Algumas são compradas (moedas/ouro/honra, com nível mínimo) e outras são recompensa de dungeon (ex.: Fênix Negra e Mecha Gigante).

## 9. Astrals, talentos, runas e guardiões

- **Astrals:** capture estrelas (Força, Muralha, Sorte, Vida) em 4 raridades (multiplicadores 1× / 1,8× / 3× / 5×), equipe em até 6 slots e evolua.
- **Talentos:** árvore de talentos com pontos por ramo.
- **Habilidades:** níveis próprios das skills do herói.
- **Runas:** 4 runas equipáveis (até 4) com bônus combinados.
- **Guardiões:** Sentinela de Obsidiana, Valquíria Prateada, Ceifador do Eclipse e Serafim Caído lutam ao seu lado na formação.

## 10. Modos de jogo

- **Mapa de monstros** — farm de XP/moedas contra os 8 monstros e chefões.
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
- **Progresso salvo automaticamente** no servidor (classe, nível, recursos, equipamentos, skins, montarias, construções, missões, recorde das catacumbas etc.). Campos novos de atualizações têm valor padrão, então progresso antigo nunca é apagado por uma atualização.
- **Recomeçar:** a opção de reset apaga o progresso e volta à tela de classes.
