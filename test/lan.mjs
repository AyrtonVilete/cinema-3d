// Lan house: porta, cadeiras, pasta do jogo, partida em rede entre PCs, tiro, sala com o jogo por
// trás, queda de conexão e fim da partida. O "CS" é de mentira (cs-teste.mjs), feito aqui mesmo.
import { rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, errosDePagina, teletransportar } from "./apoio.mjs";
import { arquivosDoCs, mapa } from "./cs-teste.mjs";
import { precisa, separar, wadsDoMapa } from "../public/js/csarquivos.js";
import * as L from "../public/js/lanhouse.js";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `lan-${n}.png`) });
const cs = arquivosDoCs(["de_teste", "cs_teste"], 1);

// Regras, sem navegador.
{
  const nomes = [...cs.keys()];
  const r = separar(nomes);
  const ficou = r.arquivos.map(([c]) => c);
  conferir("acha os mapas da pasta", r.mapas.join() === "cs_teste,de_teste", r.mapas.join());
  conferir("deixa de fora programas e a campanha", !ficou.some((c) => /\.(dll|exe)$|c0a0|sound\/scientist/.test(c)));
  conferir("aceita a pasta de cima", !separar(nomes.map((n) => `Steam/common/${n}`)).erro);
  conferir("recusa só a cstrike", /valve/.test(separar(nomes.filter((n) => n.includes("cstrike/"))).erro));
  conferir("recusa outra pasta e outro Counter-Strike", /Half-Life/.test(separar(["Fotos/a.jpg"]).erro) && /outro/.test(separar(["CS/csgo/pak01.vpk"]).erro));
  conferir("só o mapa escolhido vai para o jogo", precisa("cstrike/maps/de_teste.bsp", "DE_TESTE", []) && !precisa("cstrike/maps/cs_teste.bsp", "de_teste", []) && !precisa("cstrike/maps/de_teste2.txt", "de_teste", []));
  conferir("só as texturas que o mapa usa", precisa("cstrike/cs_dust.wad", "x", ["cs_dust.wad"]) && !precisa("cstrike/cs_office.wad", "x", ["cs_dust.wad"]) && precisa("valve/gfx.wad", "x", []));
  conferir("lê do mapa a lista de texturas", wadsDoMapa(mapa(1)).join() === "parede.wad,cs_dust.wad", wadsDoMapa(mapa(1)).join());
  const l = L.novaLan();
  conferir("mapa com nome estranho não passa", !L.criar(l, "a", 0, "x;quit", 5) && !L.criar(l, "a", 0, "../x", 5));
  conferir("uma partida por vez", L.criar(l, "a", 2, "de_teste", 5) && !L.criar(l, "b", 3, "de_teste", 6));
  conferir("só entra depois de pronta e com o código certo", !L.entrar(l, "b", 5) && L.ficarPronta(l, "a") && !L.entrar(l, "b", 6) && L.entrar(l, "b", 5) && l.jogando.length === 2);
  conferir("saída pedida pelo dono encerra na hora", L.sair(l, "a", true) && l.fim === 5 && !l.dono);
}

const pasta = join(tmpdir(), `cine-lan-${process.pid}`);
process.on("exit", () => rmSync(pasta, { recursive: true, force: true })); // também se o teste quebrar
for (const [c, b] of cs) {
  await mkdir(dirname(join(pasta, c)), { recursive: true });
  await writeFile(join(pasta, c), b);
}

const [ana, bia] = await Promise.all([entrar("Ana", { area: "saguao", mic: false }), entrar("Bia", { area: "lan", mic: false })]);
const acao = (p, texto) => ate(p, (t) => !document.getElementById("acao").hidden && document.getElementById("acao").textContent.includes(t), texto);
await teletransportar(ana, 9.6, -5.6);
conferir("a porta do saguão leva à lan house", await acao(ana, "lan house"));
await ana.keyboard.press("e");
conferir("a sala abre", await ate(ana, () => cine.eu.area === "lan" && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada")));
await teletransportar(ana, 4, 3.6, -Math.PI / 2, 0);
conferir("a atendente fala com quem chega ao caixa", await ate(ana, () => cine.cenario.atendente.boneco.temporarios.some((t) => t.userData.tipo === "balao")));
await dormir(400);
await foto(ana, "sala");

const sentar = async (p, n) => {
  await p.evaluate((n) => cine.rede.enviar({ t: "sentar", n }), n);
  return ate(p, (n) => cine.eu.assento === n, n);
};
conferir("cada um senta no seu PC", (await sentar(ana, 1)) && (await sentar(bia, 6)));
conferir("na cadeira, E usa o PC", await acao(ana, "Usar o PC"));
await ana.keyboard.press("e");
conferir("sem o jogo, a janela pede a pasta", await ate(ana, () => document.getElementById("d-lan").open && !document.getElementById("lan-sem-jogo").hidden));
await foto(ana, "pasta");
await ana.setInputFiles("#lan-pasta", join(pasta, "Half-Life", "cstrike"));
conferir("pasta incompleta é explicada", await ate(ana, () => /valve/.test(document.getElementById("lan-erro").textContent)));
await ana.setInputFiles("#lan-pasta", join(pasta, "Half-Life"));
conferir("a pasta é guardada e os mapas aparecem", await ate(ana, () => !document.getElementById("lan-criar").hidden && document.getElementById("lan-mapa").options.length === 2));
await foto(ana, "criar");
await ana.selectOption("#lan-mapa", "de_teste");
await ana.click("#lan-criar button");
conferir("quem cria vira o servidor da partida", await ate(ana, () => cine.lan.partida.pronta && cine.lan.local?.pronto, null, 45_000), await ana.evaluate(() => document.getElementById("lan-erro").textContent));

await bia.evaluate(() => cine.lan.abrir());
conferir("a outra pessoa vê a partida", await ate(bia, () => /Ana abriu de_teste · 1 pessoa/.test(document.getElementById("lan-estado").textContent)));
await bia.setInputFiles("#lan-pasta", join(pasta, "Half-Life"));
await bia.waitForSelector("#lan-entrar:not([hidden])");
await bia.click("#lan-entrar");
conferir("ela entra pela rede da sala", await ate(bia, () => cine.lan.local?.pronto, null, 45_000), await bia.evaluate(() => document.getElementById("lan-erro").textContent));
await dormir(300);
await foto(bia, "jogo");

const comando = async (p, c, ms = 700) => { await p.evaluate((c) => { const { api } = cine.lan.local; api.registro.push(`> ${c}`); api.comando(c); }, c); await dormir(ms); };
const depois = (p, c, r) => p.evaluate(([c, r]) => { const l = cine.lan.local.api.registro; return l.slice(l.lastIndexOf(`> ${c}`)).some((t) => new RegExp(r, "i").test(t)); }, [c, r]);
await comando(ana, "mp_freezetime 0", 100);
for (const [p, c] of [[ana, "jointeam 2"], [ana, "joinclass 1"], [bia, "jointeam 1"], [bia, "joinclass 1"]]) await comando(p, c);
await dormir(3500);
await foto(ana, "partida");
await comando(ana, "echo ouvindo", 50);
await comando(bia, "say oi", 600);
conferir("a conversa do jogo chega", await depois(ana, "echo ouvindo", "misc/talk"));

// Ver a sala sem parar a partida: o servidor segue vivo com o jogo atrás.
// Com o mouse preso no jogo a barra some; soltar (o que o Esc faz) traz ela de volta.
const preso = await ana.evaluate(() => {
  const d = document.querySelector("#lan-tela iframe").contentDocument, sim = !!d.pointerLockElement;
  d.exitPointerLock();
  return sim;
});
conferir("com o mouse solto, a barra do jogo aparece", await ate(ana, () => document.getElementById("lan-jogo").classList.contains("solto")), `mouse estava ${preso ? "preso" : "solto"}`);
await ana.click("#lan-ver-sala");
conferir("dá para ver a sala com o jogo rodando", await ate(ana, () => !cine.lan.naTela && !!cine.lan.local) && await acao(ana, "Voltar ao jogo"));
await dormir(1500);
await foto(ana, "sala-jogando");
await comando(ana, "echo cuidado", 50);
for (let i = 0; i < 12; i++) {
  await comando(bia, "+attack", 60);
  await comando(bia, "-attack", 180);
}
await dormir(600);
conferir("o tiro de um PC derruba o outro, com o servidor atrás da sala", await depois(ana, "echo cuidado", "Bia killed Ana"));
await ana.keyboard.press("e");
conferir("E volta ao jogo", await ate(ana, () => cine.lan.naTela));

/** O servidor responde a quem joga? Só passa com o jogo dos dois PCs andando de verdade. */
const responde = async () => { await comando(bia, "status", 0); return ate(bia, () => { const l = cine.lan.local.api.registro; return l.slice(l.lastIndexOf("> status")).some((t) => /# score/.test(t)); }, null, 4000).catch(() => false); };
await dormir(1000);
conferir("depois de ver a sala, a partida segue para os outros", await responde());
await dormir(4500); // a rodada recomeça, cada um no seu lugar
// Teclado e mouse de verdade. A pasta de teste não tem config.cfg: valem as teclas de fábrica.
const onde = async (p) => {
  for (let i = 0; i < 4; i++) {
    await comando(p, "status", 0);
    const lugar = await p.waitForFunction(() => { const l = cine.lan.local.api.registro; const m = l.slice(l.lastIndexOf("> status")).map((t) => /at (-?\d+) x, (-?\d+) y/.exec(t)).find(Boolean); return m && [+m[1], +m[2]]; }, null, { timeout: 1500, polling: 50 }).then((h) => h.jsonValue(), () => null);
    if (lugar) return lugar;
  }
  throw new Error("o jogo não disse a posição: " + await p.evaluate(() => cine.lan.local.api.registro.slice(-12).join("\n")));
};
await bia.mouse.click(640, 400);
conferir("um clique prende o mouse no jogo", await ate(bia, () => !!document.querySelector("#lan-tela iframe").contentDocument.pointerLockElement && !document.getElementById("lan-jogo").classList.contains("solto"), null, 4000));
const andar = async (tecla) => { await bia.keyboard.down(tecla); await dormir(500); await bia.keyboard.up(tecla); await dormir(300); return onde(bia); };
const p0 = await onde(bia), p1 = await andar("w");
conferir("W anda para a frente", p1[1] < p0[1] - 30, `${p0} -> ${p1}`);
const p2 = await andar("d");
conferir("D anda de lado", Math.abs(p2[0] - p1[0]) > 30, `${p1} -> ${p2}`);
await bia.mouse.move(900, 400, { steps: 12 });
await dormir(200);
const p3 = await andar("w");
conferir("o mouse vira a mira", Math.abs(p3[0] - p2[0]) > 15, `${p2} -> ${p3}`);
await andar("a");
await bia.mouse.move(640, 400, { steps: 12 });
await bia.evaluate(() => document.querySelector("#lan-tela iframe").contentDocument.exitPointerLock());
conferir("mouse solto mostra os botões", await ate(bia, () => document.getElementById("lan-jogo").classList.contains("solto")));

// A conexão com a sala cai e volta: a partida não para.
const antes = await bia.evaluate(() => cine.eu.id);
await bia.evaluate(() => cine.rede.ws?.close());
conferir("depois de uma queda, quem estava jogando continua", await ate(bia, (a) => cine.eu.id !== a && cine.lan.local?.pronto && cine.lan.partida.jogando.includes(cine.eu.id), antes, 20_000));
const donoAntes = await ana.evaluate(() => cine.eu.id);
await ana.evaluate(() => cine.rede.ws?.close());
conferir("a queda do dono também não acaba com a partida", await ate(ana, (a) => cine.eu.id !== a && cine.lan.partida.dono === cine.eu.id && cine.lan.partida.pronta, donoAntes, 20_000)
  && await ate(bia, () => cine.lan.local && cine.lan.partida.jogando.length === 2, null, 8000));
conferir("os PCs seguem ligados", await responde());

await ana.click("#lan-desligar");
conferir("o dono sai e a partida acaba para todos", await ate(bia, () => !cine.lan.local && !cine.lan.naTela && document.body.innerText.includes("A partida acabou")) && await ate(ana, () => !cine.lan.partida.dono));
await bia.evaluate(() => cine.lan.abrir());
conferir("o navegador lembra dos arquivos", await ate(bia, () => !document.getElementById("lan-criar").hidden));
await bia.click("#lan-levantar");
conferir("levantar solta o PC", await ate(ana, () => [...cine.pessoas.values()][0].avatar.dados.assento === -1));

// Avisos do próprio motor, sem efeito.
errosDePagina.splice(0, Infinity, ...errosDePagina.filter((e) => !/invalid parameter name|ScriptProcessorNode/.test(e)));
await encerrar();
