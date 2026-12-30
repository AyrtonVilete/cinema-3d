# Lan house com CS 1.6 — desenho

Situação: aprovado e construído em 2026-12-30. A prova técnica (descartável, fora do repositório) foi feita em 2026-12-30.

## Intenção
Uma sala nova, LAN HOUSE, com 8 computadores que jogam a mesma partida de CS 1.6 em rede, no navegador.

**Não faz parte:** distribuir arquivos do jogo, jogar pelo celular, entrar em servidores de fora da sala.
**Seria fracasso:** publicar conteúdo da Valve, exigir instalação ou digitação de IP.

## O que a prova mostrou
- 2 e 4 PCs na mesma partida, um deles sendo o servidor: 60 quadros/s ou mais, ping de 10 a 21 ms
  (tudo na mesma máquina), entrada em cerca de 2 s, 1 a 4 KB/s por PC. Chat, times e nascimento funcionam.
- Foi com mapa de treino, modelos e imagens de enchimento. **Não testado:** CS original, 8 PCs, internet, tiros e som.
- Três consertos necessários:
  1. a DLL do jogo pede `filesystem_stdio.wasm` por outro caminho (reaproveitar a já carregada, em `xash.js`);
  2. o servidor em PC de jogador não descompacta LZSS, mas o cliente compacta (3 bytes em `xash.wasm`);
  3. aba escondida é freada pelo navegador (relógio em Worker, sem desenhar).
- **Risco aberto:** com a aba do servidor escondida, a partida travou em parte das rodadas. Causa não encontrada.

## Abordagens
| | Prós | Contras |
| --- | --- | --- |
| **A. Servidor no PC de quem cria (escolhida pelo usuário)** | sem custo, sem instalação | se a pessoa sai, a partida acaba |
| B. Servidor dedicado (Docker) | partida independe de alguém | máquina sempre ligada, fora da Cloudflare |

## Como funciona
- **Área** `lan`: porta no saguão, 8 PCs em duas fileiras (monitor de tubo, cadeira, fone, nome de quem ocupa).
  Decoração original, sem marcas do jogo.
- **Sentar + E** abre a janela do PC. Na primeira vez a pessoa escolhe a pasta do CS dela (`valve` e `cstrike`);
  os arquivos ficam só no navegador dela e nunca passam pelo servidor.
- **Partida:** o primeiro escolhe o mapa e cria; os outros veem "Entrar na partida". Quem não tem o mapa recebe um aviso.
- **Jogo** em página isolada `/lan/`, em iframe com CSP própria, como os emuladores. Esc solta o mouse; um botão volta à sala.
- **Rede:** estrela por DataChannel não confiável até o PC servidor, sinalização pela sala, IP fictício `10.0.0.N`.
- **Servidor da sala** (mixin `src/lan.js`): quem ocupa cada PC, quem hospeda, mapa e estado. Saiu o servidor, a partida
  termina com aviso para todos.
- **Voz:** a do jogo fica desligada; vale a da sala.
- **Celular:** só assiste ao ambiente.

## Limites e licenças
- Motor Xash3D: GPL-3.0. Cliente do CS: GPL-2.0 ou posterior, com partes do SDK do Half-Life, de distribuição só gratuita.
  Mudanças nossas ficam documentadas junto dos arquivos.
- O `extras.pk3` do pacote do CS traz arte, sons e mapas de treino do jogo original: **não entra no repositório**.
  Só vão os itens de origem aberta; o resto sai da cópia do jogador.
- O repositório da versão web saiu do ar e o pacote foi retirado do npm em setembro de 2026, motivo desconhecido.

## Ordem de construção
1. Página `/lan/` com a pasta do jogo e uma partida de um PC só, com o CS original.
2. Rede pela sala e o risco da aba escondida.
3. Sala 3D, ocupação dos PCs e janela.
4. Testes com vários PCs, README e licenças.
