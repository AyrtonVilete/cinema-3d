# Cine Pipoca

Um cinema 3D no navegador, com seis ambientes. Cada pessoa escolhe um nome, entra na sala e anda até um lugar. Quem vai ao computador transmite a própria tela, e o filme passa no telão para todo mundo, com conversa por voz.

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

```
npm install
npm run dev
```

Abra <http://localhost:8787>. Para simular duas pessoas, abra duas janelas com o mesmo código de sala.

Microfone e compartilhamento de tela só funcionam em `localhost` ou em HTTPS. Pelo IP da rede local (`http://192.168…`) o navegador bloqueia os dois.

## Publicar na Cloudflare

```
npx wrangler login
npm run deploy
```

O plano gratuito serve: a sala é um Durable Object com SQLite e hibernação. O endereço sai como `https://cinema-3d.<sua-conta>.workers.dev`, já em HTTPS.

## Áreas

O **personagem** é montado na entrada do site, com uma prévia em 3D: mulher, homem, robô ou android, e daí pele ou metal, cabelo, olhos, óculos, barba, roupa, tênis, o que vai nas costas e na cabeça. O botão **Surpresa** sorteia tudo. Dentro da sala não dá para trocar: saia e entre de novo. Ao passar de mulher para homem, o cabelo e a barba trocam junto, e voltam se a pessoa voltar. Há também quatro personagens prontos (Ruiva, Maga, Guerreiro e Urbano): neles, as outras abas não mudam nada.

Quem entra começa no **saguão**, e cada pessoa vai para onde quiser (tecla L volta ao saguão). O chat e o microfone valem para a sala inteira.

| Área | O que tem |
| --- | --- |
| Cinema | o filme, nos ambientes abaixo |
| Barraca de pipoca | fica no saguão, na porta do cinema, com uma vendedora e tudo o que vende à mostra. Cada mordida gasta um pouco da comida, até acabar; dá para levar para o filme |
| Bar | sinuca 3D na própria mesa (bola 8 simplificada, 1 ou 2 jogadores; puxe o taco e solte) , Mau-Mau (2 a 4) e um bartender (U pede um drink; a partir do 4º seguido a tela fica turva e o boneco vomita) |
| Esportes | a porta abre um menu com o kart, o paintball, a quadra e o boliche, e quantas pessoas há em cada um. A porta de saída de cada um abre o mesmo menu |
| · Paintball | dois times; um acerto tira do jogo. K começa, clique ou X atira, N troca entre 6 mapas |
| · Kart (Turbo Pipoca) | corrida de 3 voltas em 10 pistas: Interlagos, Monza, Spa, Silverstone, Suzuka e Mônaco em escala real, mais 4 inventadas. Caixas na pista sorteiam itens (E usa): turbo, foguete de pipoca, poça de manteiga e bolha. Traçados reais de [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). W S A D dirige, Espaço derrapa (solte para ganhar turbo), J personaliza o kart (só visual) |
| Emuladores | seis salas, uma por console (PlayStation, Nintendo 64, Sega Saturn, Super Nintendo, Mega Drive e Neo Geo), cada uma com o seu telão e o seu jogo ([como jogar](#emuladores)) |
| Lan house | oito PCs ligados em rede para jogar Counter-Strike 1.6, com uma atendente no caixa ([como jogar](#lan-house)) |
| Locadora | estantes com jogos para baixar por link e um painel com senha para cuidar da lista ([como usar](#locadora)) |

### Minijogos

- **Dardos** (no bar), **boliche** e **basquete** (sala própria): mire, segure e solte na força certa. Cada um tem a sua série e o placar aparece para todos.
- **Quadra**: futebol (até 5 gols), queimada e pega-pega (90 s). N escolhe o jogo, K começa, clique ou X chuta ou arremessa.

### Emuladores

A porta EMULADORES do saguão abre um menu com as salas, quantas pessoas há em cada uma, os controles em uso e o jogo ligado.

| Sala | Console | Controles | Arquivos |
| --- | --- | --- | --- |
| Pipoca Station | PlayStation | 2 | `.cue` + `.bin`, `.chd`, `.iso`, `.img`, `.pbp` |
| Pipoca 64 | Nintendo 64 | 4 | `.z64`, `.n64`, `.v64` |
| Pipoca Saturno | Sega Saturn | 2 | `.cue` + `.bin`, `.chd`, `.iso` |
| Super Pipoca | Super Nintendo | 2 | `.sfc`, `.smc` |
| Mega Pipoca | Mega Drive | 2 | `.md`, `.gen`, `.smd`, `.bin` |
| Neo Pipoca | Neo Geo | 2 | `.zip` |

1. Chegue perto do console, aperte E e escolha o jogo (cartuchos também valem em `.zip`).
2. Quem ligou o jogo recebe um controle. Os outros chegam perto de um controle livre e apertam E.
3. Todos na sala veem e ouvem o jogo no telão. F mostra em tela cheia e Esc devolve o controle.

**Discos e Neo Geo**

- **PlayStation e Saturn:** se o jogo tiver vários arquivos, selecione todos juntos (o `.cue` e cada `.bin`). Se vier um `.bin` só, o `.cue` é dispensável.
- **BIOS:** no PlayStation e no Saturn é opcional, mas alguns jogos só abrem com ela. O outro emulador de PlayStation (em "Opções") exige. Selecione o arquivo junto com o jogo; ele fica guardado no seu navegador.
- **Neo Geo:** exige a BIOS `neogeo.zip`. O jogo precisa estar no `.zip` com o nome original do pacote (como `mslug.zip`) e na versão do FinalBurn Neo.
- **Saturn:** é o console mais pesado e o emulador dele ainda falha em vários jogos.

**Controles de Xbox e PlayStation:** ligue por cabo USB ou Bluetooth e aperte qualquer botão, porque o navegador só reconhece o controle depois disso. Use Chrome ou Edge. Os botões seguem a posição do console original, e a dica na tela mostra os nomes do seu controle.

| Console | Xbox | PlayStation |
| --- | --- | --- |
| PlayStation: ✕ / ○ / □ / △ | A / B / X / Y | os mesmos |
| Sega Saturn: A / B / C / X / Y / Z | X / A / B / LB / Y / RB | □ / ✕ / ○ / L1 / △ / R1 |
| Neo Geo: A / B / C / D | A / B / X / Y | ✕ / ○ / □ / △ |
| Super Nintendo: A / B / X / Y | B / A / Y / X | ○ / ✕ / △ / □ |
| Mega Drive: A / B / C | X / A / B | □ / ✕ / ○ |
| Nintendo 64: A / B / Z / botões C | A / X / gatilhos / alavanca direita | ✕ / □ / L2 e R2 / alavanca direita |

**Teclado:** W A S D anda e Enter é o Start. A lista completa de cada console fica na janela dele, em "Teclado e controles de Xbox e PlayStation".

- O jogo roda no computador de quem escolheu o jogo. O arquivo não sai de lá: os outros recebem só imagem e som, por conexão direta, e o nome do jogo aparece no telão e no menu.
- Essa pessoa precisa deixar a aba na frente e, de preferência, ter o melhor computador e a melhor internet. Se ela sair da sala ou desligar o console, o jogo daquela sala acaba para todos.
- **Atraso:** quem joga à distância vê na tela quanto a rede e o vídeo acrescentam ("Atraso: 45 ms"). Até uns 60 ms quase não se nota; acima de 120 ms, o texto fica amarelo e diz a causa provável. Quem roda o jogo vê a velocidade dele. Para diminuir: cabo de rede, tela cheia em quem roda o jogo e, se o PC tiver duas placas de vídeo, o navegador na mais forte.
- Quem segura um controle recebe até 60 quadros por segundo; quem só assiste, 30.
- No celular dá para assistir; para jogar, é preciso ligar um controle Bluetooth.
- Nenhum jogo vem junto. Nem BIOS. Use só arquivos que você tem o direito de usar. Os painéis e pôsteres são originais.

O emulador é o [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) (GPL-3.0), copiado sem alterações em `public/emulador/ejs`, com a licença e a origem do código. **Atenção:** o Snes9x, o Genesis Plus GX e o FinalBurn Neo (Super Nintendo, Mega Drive e Neo Geo) têm licenças que proíbem uso comercial; a do FinalBurn Neo cita também doações. Se o site for cobrar algo, pedir doações ou ter anúncios, tire essas três salas. Ele roda em uma página isolada, com regras de segurança próprias em `public/_headers`.

### Lan house

Sente em um PC e aperte E. Na primeira vez, mostre a pasta **Half-Life** do seu computador (a que tem `cstrike` e `valve` dentro). Na Steam: botão direito no jogo, Gerenciar, Ver arquivos locais. A cópia fica guardada só no seu navegador, e cada pessoa precisa ter a dela.

- Quem cria a partida escolhe o mapa, e o PC dessa pessoa vira o servidor. Se ela sair, a partida acaba para todos.
- Os outros entram pelo próprio PC, sem digitar endereço. Só precisam ter o mesmo mapa.
- Esc solta o mouse e mostra os botões: tela cheia, ver a sala (o jogo continua por trás) e sair da partida.
- Prefira a tela cheia. Fora dela, agachar andando para a frente (Ctrl + W) fecha a aba; o navegador pede confirmação antes.
- O dono da partida pode trocar de aba, com um pouco mais de atraso para os outros, mas não pode fechá-la.
- A voz é a da sala; a do jogo fica desligada. No celular não dá para jogar.

O motor é o [Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs) com o [cs16-client](https://github.com/Velaron/cs16-client), em `public/lan`, com as licenças, a origem e as mudanças feitas em `public/lan/LEIA-ME.txt`. **Atenção:** nenhum arquivo da Valve está no projeto, nem deve entrar; e a licença do SDK do Half-Life só permite distribuição gratuita. Se o site for cobrar algo, tire a lan house.

### Locadora

Há uma estante para cada console da sala de emuladores (PlayStation, Nintendo 64, Sega Saturn, Super Nintendo, Mega Drive e Neo Geo) e uma de PC, para o computador e a lan house. Chegue perto de uma e aperte E para ver os jogos dela; a ilha do meio mostra todos. **Baixar** abre o site do jogo em outra aba: nenhum arquivo passa pelo Cine Pipoca. A lista é uma só para o site inteiro, e os 10 primeiros jogos de cada estante ficam de frente, com a capa. Cada sala de emuladores também tem estantes com os jogos do seu console, e a lan house tem uma com os de PC; lá elas são só para ver.

**Para cuidar da lista**, use o computador do balcão de devoluções, ao lado do atendente. A tela dele conta os jogos de cada estante, e o painel mostra uma estante de cada vez. Ele pede a senha do segredo `LOCADORA_SENHA`, com 10 caracteres ou mais; sem ela, o painel fica desligado. No site publicado:

```
npx wrangler secret put LOCADORA_SENHA
```

No computador, escreva `LOCADORA_SENHA=...` no arquivo `.dev.vars` e reinicie o `npm run dev`. A lista do computador e a do site publicado são separadas: use **Exportar** e **Importar** para levar de uma para a outra.

- Dá para adicionar, editar, ordenar, esconder e apagar jogos (até 300). As mudanças valem na hora.
- Só entram links `https://`. A capa também é um link, direto para uma imagem de até 8 MB. O servidor busca a imagem uma vez e guarda uma cópia reduzida, então ela continua aparecendo se o link original sair do ar. Sem link, o site desenha uma capa.
- Cinco senhas erradas bloqueiam a sua rede por 15 minutos. A entrada vale 8 horas e cai se a senha mudar.
- Ponha só jogos que podem ser distribuídos. A lista começa com jogos livres, apontando para as páginas oficiais.

## Ambientes

| Ambiente | Tela | Brinquedo |
| --- | --- | --- |
| Cinema clássico | plana | gongo |
| Sala IMAX | curva, gigante | show de luzes |
| Sala OLED | painel plano gigante, preto puro e luz de fundo que segue o filme | show de cores |
| Festa na piscina | telão de LED | canhão de confete; dá para nadar e sentar nas boias |
| Drive-in | ao ar livre | buzina e farol, sentado em um carro |
| Estação espacial | curva, com vista para um planeta | desligar a gravidade |

Quem cria a sala escolhe o ambiente na entrada. Depois, o botão **Ambientes** (tecla R) leva todo mundo para outro, sem interromper o filme. Durante uma transmissão, só quem está transmitindo pode trocar.

## Como usar

| Tecla | O que faz |
| --- | --- |
| W A S D, Shift | andar, correr |
| Mouse | olhar em volta (clique na sala; Esc solta) |
| E | sentar, levantar, usar o computador, pedir na barraca de pipoca |
| F | mostrar só o filme, em tela cheia |
| M | ligar ou desligar o microfone |
| V | falar, se "Apertar para falar" estiver ligado em Ajustes |
| T | escrever no chat |
| 1 a 8 | reações |
| P | comer; com a pipoca, jogar nos outros |
| X | comer a pipoca |
| Apagar (Backspace) | jogar a comida fora |
| I | mostrar a qualidade recebida |
| R | trocar de ambiente |
| B | buzinar, sentado em um carro do drive-in |
| O | ajustes: volumes, teclas |

No celular há um controle na tela para andar; arraste o dedo para olhar. Celulares assistem e conversam, mas não transmitem, porque os navegadores móveis não oferecem compartilhamento de tela.

### Gráficos

Os gráficos são simples para todo mundo, sem opção nos Ajustes, para o site rodar bem em qualquer computador. Quem publica o site pode mudar isso na constante `GRAFICO`, em `public/js/main.js` (`"baixo"`, `"medio"` ou `"alto"`).

### No celular

- O botão **Assistir em tela cheia** aparece quando há filme passando.
- O navegador pode recusar o som até a pessoa tocar na página. O filme então começa mudo e um botão liga o som.
- "Sua rede não conseguiu se conectar" quer dizer que não há caminho direto até quem transmite, o que é comum em 4G/5G. No Wi-Fi costuma funcionar. A solução definitiva é configurar o [TURN](#turn-se-alguém-não-conectar).

O volume de cada pessoa fica na lista "na sala", no canto superior direito.

### Som do filme

- **Aba do navegador** (Chrome ou Edge): marque "Compartilhar também o áudio da aba". É a melhor opção.
- **Tela inteira no Windows**: também leva o som, mas inclui tudo o que toca no computador.
- **Janela de um programa**: em geral vai sem som.
- Firefox e Safari não enviam o áudio da tela.

### Saimo

O painel do computador tem o botão **Abrir o Saimo**, que é só um atalho para <https://saimo-tv.com.br/home>. Dê play no filme lá, volte para a aba do cinema, clique em compartilhar, escolha a aba do Saimo e marque o áudio da aba. Para trocar de filme, basta escolher outro na aba já compartilhada.

Serviços com proteção de cópia (Netflix, Prime Video, Disney+ e outros) costumam aparecer pretos quando capturados. Isso é uma trava deles, não do app.

## Limites

- Até 10 pessoas por sala e um transmissor por vez.
- Sem o servidor de vídeo (abaixo), o filme vai direto do transmissor para cada pessoa, e o upload dele cresce com a plateia.
- Quem tem o link entra na sala. Os códigos gerados são difíceis de adivinhar; códigos curtos escolhidos à mão, não.
- As conexões diretas revelam o endereço IP de cada pessoa às outras da sala, como em qualquer chamada ponto a ponto.
- "Apertar para falar" só funciona com a aba do cinema em foco.

## Filme com muita gente

A qualidade **Automática** vai até 1080p e divide cerca de 20 Mbps de upload entre os espectadores (no máximo 8 Mbps cada) e reduz a imagem de quem está com a internet ruim, sem afetar os outros. O indicador "Envio bom / regular / fraco", ao lado de "Você está no ar", abre os detalhes de cada pessoa. As opções fixas vão até 4K a 60 fps e usam este upload **por espectador** (sem o servidor de vídeo abaixo):

| Qualidade | Mbps |
| --- | --- |
| 480p / 720p, 30 fps | 1,2 / 3 |
| 1080p, 30 / 60 fps | 8 / 12 |
| 1440p, 30 / 60 fps | 14 / 20 |
| 4K, 30 / 60 fps | 30 / 50 |

A imagem nunca passa do tamanho do que é capturado: uma aba em um monitor Full HD chega no máximo em 1080p. O bitrate leva alguns segundos para subir até o valor escolhido. Se o computador ou a rede não aguentar, a resolução baixa sozinha. O botão **Qualidade** (tecla I) mostra a resolução, os quadros e os Mbps que estão chegando de verdade.

### Servidor de vídeo (opcional)

Com o Cloudflare Realtime SFU, o transmissor envia o filme uma vez só e a Cloudflare distribui. Ele entra em ação a partir de 2 espectadores, ou antes se alguém não conseguir conexão direta. As vozes continuam diretas. Se o servidor falhar, todos voltam sozinhos para a conexão direta.

1. No painel da Cloudflare, abra **Realtime > Serverless SFU** e crie um aplicativo.
2. Guarde o **App ID** e o **App Secret**. O segredo aparece na criação.
3. Grave os dois no Worker e publique de novo:

```
npx wrangler secret put SFU_APP_ID
npx wrangler secret put SFU_APP_TOKEN
npm run deploy
```

**Preço:** US$ 0,05 por GB que sai da Cloudflare, com 1.000 GB grátis por mês, franquia dividida entre SFU e TURN ([tabela oficial](https://developers.cloudflare.com/realtime/sfu/pricing/)). Como conta: 2 horas a 8 Mbps são cerca de 7 GB por espectador. Confira a tabela antes de ativar.

Para desligar, apague os segredos com `npx wrangler secret delete`.

**Estado:** este caminho foi testado só contra um servidor de mentira (`test/sfu.mjs`), nunca com o serviço real.

## TURN (se alguém não conectar)

Por padrão o app usa só STUN público. Em redes mais fechadas (algumas empresas, faculdades e operadoras de celular) a conexão direta falha e a pessoa aparece como "sem conexão". Um servidor TURN resolve.

É a correção para o celular em 4G/5G que entra na sala mas não recebe o filme.

**Opção A: Cloudflare Realtime TURN.** No painel da Cloudflare, abra **Realtime > TURN Server**, crie uma chave e grave o ID e o token como segredos:

```
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
npm run deploy
```

O Worker gera credenciais temporárias (12 horas) e só as entrega a quem já entrou em uma sala. O tráfego usa a mesma franquia e o mesmo preço do servidor de vídeo.

**Opção B: servidor próprio (ex.: coturn).** Defina os segredos `TURN_URLS` (separadas por vírgula), `TURN_USERNAME` e `TURN_CREDENTIAL`. Essa credencial é fixa e fica visível para quem entrar na sala.

Para testar localmente, copie `.dev.vars.example` para `.dev.vars`. Nunca coloque credenciais no código.

## Testes

Com `npm run dev` rodando em outro terminal e o Chrome instalado:

```
npm test
```

São cinco roteiros, com navegadores sem janela e transmissão de uma aba de verdade: `e2e.mjs` (voz, vídeo, reconexão, proteções), `temas.mjs` (cada ambiente e sala cheia), `qualidade.mjs` (resolução e bitrate que chegam), `celular.mjs` (bloqueios típicos de celular, imitados) e `sfu.mjs` (servidor de vídeo de mentira). As capturas ficam em `test/capturas`.

Os emuladores têm quatro roteiros à parte, com cartuchos e discos programados para o teste (nenhum jogo comercial): `node test/consoles.mjs` (menu, PlayStation, Super Nintendo, Mega Drive e controles de Xbox e PlayStation imitados), `node test/discos.mjs` (Saturn, Neo Geo, BIOS e arquivos errados), `node test/emuladores.mjs` (Nintendo 64 com cinco pessoas, trocas e quedas) e `node test/emuladores-ritmo.mjs` (velocidade e atraso; rode sozinho).

A lan house tem quatro, com um "CS" de mentira gerado pelo próprio teste (nenhum arquivo da Valve): `node test/lan.mjs` (sala, pasta, partida, tiro e quedas), `node test/lan-pagina.mjs` (só a página do jogo), `node test/lan-oito.mjs` (oito PCs juntos) e `node test/lan-escondida.mjs` (dono da partida em outra aba). Rode um de cada vez.

Os personagens prontos têm `node test/personagens.mjs`; a vista limpa de quem está sentado no cinema, `poltrona.mjs`; a troca da entrada antiga pela nova, `entrada-repetida.mjs`; e o emote, `batendo-coxa.mjs`. A escolha do personagem tem `node test/entrada.mjs` e `node test/visual.mjs` (regras, sem navegador), a barraca de pipoca tem `node test/barraca.mjs`, e a porta ESPORTES é conferida em `minijogos.mjs`, `kart.mjs` e `lugares.mjs`. A locadora tem `node test/locadora.mjs`, que sobe um servidor próprio com senha e lista de teste.

## Organização

| Caminho | Conteúdo |
| --- | --- |
| `src/worker.js` | rotas da API |
| `src/sala.js` | Durable Object: presença, sinalização, trava do transmissor, limites |
| `src/sfu.js` | cliente da API do Cloudflare Realtime SFU |
| `public/js/comum.js`, `temas.js` | constantes e ambientes, usados pelo servidor e pelo cliente |
| `public/js/main.js` | junta tudo e cuida da interface |
| `public/js/malha.js` | WebRTC direto entre as pessoas |
| `public/js/adaptador.js` | qualidade do vídeo por espectador |
| `public/js/sfu.js` | envio e recepção pelo servidor de vídeo |
| `public/js/rede.js` | WebSocket e reconexão |
| `public/js/som.js` | microfone, vozes e efeitos |
| `public/js/consoles.js` | consoles: botões, teclas, formatos e regras, usados pelo servidor e pelo cliente |
| `public/js/emulador.js`, `src/emulador.js` | jogo compartilhado; servidor |
| `public/js/discos.js` | jogos em CD e pacotes de Neo Geo: conferência dos arquivos e BIOS guardada |
| `public/js/salas.js` | menu das portas EMULADORES e ESPORTES |
| `public/js/visual.js`, `editor.js`, `provador.js` | o que dá para escolher no personagem (servidor e cliente); abas da entrada; prévia em 3D |
| `public/personagens/*.glb`, `blender/` | os quatro personagens prontos e os scripts do Blender que os preparam |
| `public/js/cenarios/barraca.js`, `cartazes.js` | barraca de pipoca e vendedora; filmes fictícios do saguão |
| `public/js/gamepad.js` | controles de Xbox, PlayStation e outros |
| `public/js/cenarios/decoracao.js`, `consolesmodelo.js` | tema de cada sala; consoles e controles em 3D |
| `public/emulador/` | página isolada do emulador e a cópia do EmulatorJS |
| `public/js/lan.js`, `src/lan.js`, `lanhouse.js` | janela do PC, jogo e rede entre os PCs; servidor; regras dos dois |
| `public/js/csarquivos.js`, `csguardado.js` | o que aproveitar da pasta do CS; cópia guardada no navegador |
| `public/js/locadora.js`, `capas.js`, `acervo.js`, `src/acervo.js` | estante e painel; capas; regras da lista; servidor |
| `public/js/cenarios/estantes.js`, `atendente.js` | estantes de jogos e quem fica no balcão, usados pela locadora, pela lan house e pelos emuladores |
| `public/lan/` | página isolada do jogo, rede e relógio próprios, e o motor |
| `public/js/cenarios/` | um arquivo por ambiente, sobre `base.js` |
| `public/js/avatar.js`, `texturas.js` | personagens e texturas, gerados por código |
| `public/ambientes/` | miniaturas; refaça com `node test/temas.mjs --miniaturas` |

Não há etapa de build. O Three.js é copiado de `node_modules` para `public/vendor` por `npm run vendor`, que já roda junto com `dev` e `deploy`.

Se mudar o `importmap` em `public/index.html`, atualize o hash `sha256` em `public/_headers`; sem isso o navegador bloqueia a página.
