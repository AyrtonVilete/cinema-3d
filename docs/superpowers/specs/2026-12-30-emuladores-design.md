# Emuladores: uma sala por console

**Objetivo:** até 4 amigos jogarem juntos, cada um no seu computador, dentro do cinema 3D. São quatro salas: NES, Super Nintendo, Mega Drive e Nintendo 64.

## Abordagens

- **A, escolhida: um computador roda o jogo.** Os outros recebem imagem e som e mandam os botões. Só uma pessoa precisa da ROM, e o arquivo não circula. Custo: os convidados sentem o atraso da rede.
- **B: todos rodam o jogo, em sincronia.** Menos atraso, mas todos precisariam da mesma ROM e qualquer diferença entre os computadores separa as partidas.
- **C: emulador no servidor.** Não cabe no plano gratuito da Cloudflare e exigiria enviar a ROM.

## Decisões

- Uma planta só para as quatro salas; `consoles.js` e `decoracao.js` dizem o que muda. Quatro salas separadas dariam mais liberdade, mas cada correção teria de ser repetida.
- A porta do saguão abre um menu com pessoas, controles em uso e jogo de cada sala. Os consoles são independentes entre si.
- Decoração original no clima de cada época, sem personagens nem capas oficiais.
- Controles de Xbox e PlayStation seguem a posição dos botões do console original; as dicas mostram os nomes do controle em uso.
- O servidor guarda só quem é o dono, o nome do jogo e quem segura cada controle. Quem sai solta tudo.
- O emulador fica em um iframe com regras de segurança próprias, para não afrouxar as do resto do site.
- O jogo usa conexões WebRTC separadas das do filme e das vozes; os botões vão por um canal sem reenvio, com o estado inteiro do controle em cada mensagem.
- O dono só aceita comandos de quem segura aquele controle.
- Enquanto o jogo roda, a sala 3D do dono é desenhada a cada 3 quadros, para sobrar computador para o emulador.

## Fora do escopo

Botões na tela do celular, PlayStation (arquivos grandes), jogos salvos na nuvem.
