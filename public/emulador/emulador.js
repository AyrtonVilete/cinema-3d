// Os consoles por dentro: uma página isolada só com o emulador, aberta em um iframe por quem
// carrega a ROM. Fica separada porque o emulador precisa de permissões (compilar WebAssembly,
// scripts em blob) que o resto do site não tem. A ROM nunca sai do navegador dessa pessoa.
(() => {
  // Todo som do emulador passa por aqui: um lado vai para as caixas de som, o outro para os amigos.
  let volume = 0.9;
  const saidas = new Map(); // AudioContext -> { mestre, local, envio }
  const conectar = AudioNode.prototype.connect;
  function saidaDe(ctx) {
    let s = saidas.get(ctx);
    if (!s) {
      s = { mestre: ctx.createGain(), local: ctx.createGain(), envio: ctx.createMediaStreamDestination() };
      s.local.gain.value = volume;
      conectar.call(s.mestre, s.envio);
      conectar.call(s.mestre, s.local);
      conectar.call(s.local, ctx.destination);
      saidas.set(ctx, s);
    }
    return s;
  }
  AudioNode.prototype.connect = function (destino, ...resto) {
    if (!(destino instanceof AudioDestinationNode)) return conectar.call(this, destino, ...resto);
    conectar.call(this, saidaDe(this.context).mestre);
    return destino;
  };

  // Teclado e controles são lidos pela página do cinema, que sabe quem segura cada controle.
  EmulatorJS.prototype.keyChange = () => {};
  EmulatorJS.prototype.gamepadEvent = () => {};
  EmulatorJS.prototype.checkForUpdates = () => {};

  let emu = null;

  /** Liga o console. Resolve com a imagem e o som do jogo quando ele começa. */
  function ligar({ rom, nome, nucleo }) {
    return new Promise((ok, falhar) => {
      const erro = EmulatorJS.prototype.startGameError;
      EmulatorJS.prototype.startGameError = function (texto) {
        erro.call(this, texto);
        falhar(new Error(texto));
      };
      emu = new EmulatorJS("#jogo", {
        gameUrl: rom, gameName: nome, dataPath: "/emulador/ejs/", system: nucleo,
        startOnLoad: true, noAutoFocus: true, disableLocalStorage: true, volume: 1,
        defaultOptions: { ...(nucleo === "mupen64plus_next" && { "mupen64plus-43screensize": "640x480" }), ...window.opcoesDeTeste },
      });
      emu.on("start", () => {
        // As fontes de som do OpenAL aparecem só depois que o jogo toca a primeira nota.
        const fluxo = emu.canvas.captureStream(60);
        const ctx = emu.Module.AL?.currentCtx?.audioCtx;
        if (ctx) {
          ctx.resume();
          for (const t of saidaDe(ctx).envio.stream.getAudioTracks()) fluxo.addTrack(t);
        }
        ok(fluxo);
      });
    });
  }

  // O núcleo pede para manter a tela acesa e não trata a recusa do navegador.
  if (navigator.wakeLock) {
    const pedir = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = (tipo) => pedir(tipo).catch(() => Object.assign(new EventTarget(), { released: true, release: async () => {} }));
  }

  window.consoleDaSala = {
    ligar,
    /** `valor` de 0 a 1; os índices são os do EmulatorJS; de 16 a 23, alavancas. */
    comando(jogador, indice, valor) {
      if (emu?.started) emu.gameManager.functions.simulateInput(jogador, indice, Math.round(indice >= 16 ? valor * 0x7fff : valor));
    },
    volume(v) {
      volume = v;
      for (const s of saidas.values()) s.local.gain.value = v;
    },
    /** Depois de um gesto na página, o navegador libera o som. */
    retomarSom() {
      for (const ctx of saidas.keys()) if (ctx.state === "suspended") ctx.resume();
    },
    reiniciar: () => emu?.gameManager?.restart(),
    /** Grava o progresso do cartucho no navegador. */
    guardar() {
      try {
        if (emu?.started) emu.gameManager.saveSaveFiles();
      } catch (e) {
        console.warn("Não deu para guardar o progresso", e);
      }
    },
    get emu() { return emu; },
  };
})();
