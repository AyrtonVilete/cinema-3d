// Jogos em disco e Neo Geo: conferência dos arquivos, BIOS guardada, recusa do emulador e partidas a
// dois no Pipoca Saturno e no Neo Pipoca. O Pipoca Station joga em consoles.mjs.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, errosDePagina } from "./apoio.mjs";
import { cor, escolher, ir, ligar, partida, preparar } from "./consoles-apoio.mjs";
import { discoPs1, discoSaturn, pacoteNeoGeo, zip } from "./discos-teste.mjs";
import { CONSOLES, atualizarConsoles } from "../public/js/consoles.js";
import { prepararJogo } from "../public/js/discos.js";
import { romMega, romSnes } from "./roms-2d.mjs";

const { ps1, saturn, neogeo } = CONSOLES;
const [discoA, discoB, neo] = [discoPs1(), discoSaturn(), pacoteNeoGeo()];
const f = (nome, dados) => new File([dados], nome);
const cue = (...nomes) => nomes.map((n, i) => `FILE "${n}" BINARY\r\n  TRACK 0${i + 1} MODE1/2352\r\n    INDEX 01 00:00:00`).join("\r\n");
const lista = (r) => r.arquivos?.map((a) => a.nome).join();

// Regras, sem navegador.
{
  let r = await prepararJogo([f("Jogo.bin", discoA)], ps1);
  conferir("só o .bin: o .cue é criado", r.principal === "Jogo.cue" && /MODE2\/2352/.test(await r.arquivos[1].dados.text()), lista(r));
  r = await prepararJogo([f("Jogo (Faixa 2).bin", discoB), f("JOGO.CUE", cue("jogo (faixa 1).bin", "Jogo (Faixa 2).bin")), f("Jogo (Faixa 1).BIN", discoB)], saturn);
  conferir("várias faixas, com maiúsculas diferentes", /"Jogo \(Faixa 1\)\.BIN"/.test(await r.arquivos.at(-1).dados.text()) && r.arquivos.length === 3, lista(r));
  r = await prepararJogo([f("a.cue", cue("a1.bin", "a2.bin")), f("a1.bin", discoB)], saturn);
  conferir("faixa esquecida: diz qual falta", /a2\.bin/.test(r.erro), r.erro);
  r = await prepararJogo([f("nome novo.bin", discoB), f("a.cue", cue("C:\\velho\\nome.bin"))], saturn);
  conferir("disco renomeado continua valendo", /"nome novo\.bin"/.test(await r.arquivos.at(-1).dados.text()));
  r = await prepararJogo([f("a.bin", discoB), f("b.bin", discoB)], saturn);
  conferir("faixas sem .cue são recusadas", /\.cue/.test(r.erro));
  r = await prepararJogo([f("a.bin", discoB)], ps1);
  conferir("disco de Saturn na sala do PlayStation: diz a sala certa", /Sega Saturn.*Pipoca Saturno/.test(r.erro), r.erro);
  r = await prepararJogo([f("a.bin", romMega())], ps1);
  conferir("cartucho de Mega Drive em .bin também", /Mega Pipoca/.test(r.erro));
  r = await prepararJogo([f("a.iso", Buffer.alloc(50_000))], ps1);
  conferir("arquivo qualquer é recusado", /não parece/.test(r.erro));
  r = await prepararJogo([f("scph5501.bin", Buffer.alloc(512 * 1024))], ps1);
  conferir("só a BIOS: sem jogo e sem erro", r.bios && !r.principal && !r.erro);
  r = await prepararJogo([f("kof97.zip", zip({ a: Buffer.alloc(9000) })), f("NEOGEO.ZIP", neo.bios), f("kof97k.zip", zip({ a: Buffer.alloc(90) }))], neogeo);
  conferir("versão alternativa com o pacote original junto", r.principal === "kof97k.zip" && r.bios && r.arquivos.length === 2, lista(r));
  r = await prepararJogo([f("a.sfc", romSnes())], neogeo);
  conferir("cartucho de outro console na sala do Neo Geo", /Super Pipoca/.test(r.erro));
  const velho = { nes: { dono: "x" }, snes: { ...atualizarConsoles().snes, jogo: "guardado" } };
  conferir("sala guardada antes da mudança continua abrindo", Object.keys(atualizarConsoles(velho)).join() === Object.keys(CONSOLES).join() && atualizarConsoles(velho).snes.jogo === "guardado");
}

// O pacote de teste não tem o conteúdo original, então entra pela pasta de versões modificadas.
const antes = () => {
  if (!location.pathname.startsWith("/emulador")) return;
  document.addEventListener("DOMContentLoaded", () => {
    const original = EmulatorJS.prototype.downloadBios;
    window.opcoesDeTeste = { "fbneo-allow-patched-romsets": "enabled" };
    EmulatorJS.prototype.downloadBios = async function () {
      await original.call(this);
      const { FS } = this.gameManager;
      FS.mkdirTree("/fbneo/patched");
      for (const n of ["nam1975.zip", "neogeo.zip"]) if (FS.analyzePath(`/${n}`).exists) FS.writeFile(`/fbneo/patched/${n}`, FS.readFile(`/${n}`));
    };
  });
};
const [ana, bia] = await Promise.all([["Ana", "emu-saturn"], ["Bia", "emu-saturn"]].map(([nome, area]) => entrar(nome, { area, mic: false, antes })));
await Promise.all([ana, bia].map(preparar));
const solto = (name, buffer) => ({ name, mimeType: "application/octet-stream", buffer });
const aviso = (texto) => ate(ana, (t) => new RegExp(t, "i").test(document.getElementById("console-erro").textContent), texto, 30_000);

conferir("Pipoca Saturno liga só com o .bin", await ligar(ana, [solto("Teste.bin", discoB)]));
conferir("a imagem chega", await cor(bia, "azul", 20_000));
await partida("saturn", "Pipoca Saturno", ana, bia, 2);
await dormir(400);
await bia.screenshot({ path: join(CAPTURAS, "discos-saturno.png") });

await Promise.all([ir(ana, "emu-neogeo"), ir(bia, "emu-neogeo")]);
await escolher(ana, [solto("nam1975.zip", neo.jogo)]);
conferir("Neo Geo sem BIOS: diz o que falta", await aviso("Falta a BIOS.*neogeo\\.zip"));
await ana.screenshot({ path: join(CAPTURAS, "discos-neogeo-bios.png") });
await escolher(ana, [solto("neogeo.zip", neo.bios)]);
conferir("a BIOS sozinha fica guardada", await aviso("ficou guardada") && await ate(ana, () => /guardada neste navegador/.test(document.getElementById("console-bios").textContent)));
await escolher(ana, [solto("mslug.zip", zip({ "nada.bin": Buffer.alloc(100) }))]);
conferir("pacote incompleto: o emulador recusa e a sala avisa", await aviso("não serve para o emulador: falta"), await ana.textContent("#console-erro"));
conferir("e o console volta a ficar livre", await ate(bia, () => !cine.emulador.console.dono));
await escolher(ana, [solto("jogo inventado.zip", neo.jogo)]);
conferir("nome desconhecido: explica o nome do pacote", await aviso("não conhece este jogo"), await ana.textContent("#console-erro"));
conferir("Neo Pipoca liga com a BIOS guardada", await ligar(ana, [solto("nam1975.zip", neo.jogo)]));
conferir("a imagem do Neo Geo chega", await cor(bia, "azul", 20_000));
await partida("neogeo", "Neo Pipoca", ana, bia, 0);

await ir(ana, "emu-ps1");
await ana.evaluate(() => { cine.emulador.abrir(); document.getElementById("console-opcoes").open = true; });
await ana.selectOption("#console-nucleo", "mednafen_psx_hw");
await escolher(ana, [solto("Teste.bin", discoA)]);
conferir("Beetle PSX sem BIOS: diz o que falta", await aviso("Falta a BIOS.*scph5501"));
// As recusas de propósito e o aumento de memória do FinalBurn Neo aparecem no registro.
errosDePagina.splice(0, Infinity, ...errosDePagina.filter((e) => !/nlarg\w+ memory arrays|O jogo não ligou/.test(e)));
await encerrar();
