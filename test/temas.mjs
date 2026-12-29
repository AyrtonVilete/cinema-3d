// Testa cada ambiente e a troca de ambiente com a sala cheia de espectadores.
// Uso: `npm run dev` em outro terminal e `node test/temas.mjs [tema ...] [--miniaturas]`.
import { join, dirname } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { TEMAS } from "../public/js/temas.js";
import {
  CAPTURAS, ate, conectados, conferir, coresNaTela, dormir, encerrar, entrar, estado, navegador, quadrosNovos, sala, teletransportar, usarComputador,
} from "./apoio.mjs";

const pedidos = process.argv.slice(2).filter((a) => TEMAS[a]);
const miniaturas = process.argv.includes("--miniaturas");
const lista = pedidos.length ? pedidos : Object.keys(TEMAS);
const fotos = []; // gravadas só no fim: mexer em public/ recarrega o servidor de desenvolvimento
const VISTAS = { // de onde sai a captura de cada ambiente: [x, z, yaw, pitch]
  cinema: [0, 7.2, 0.12, -0.03], imax: [-4, 10.5, -0.2, 0.0], oled: [0, 6.8, 0, 0.0], piscina: [-3.5, 9.4, -0.24, -0.02], drivein: [-7.35, 13.5, -0.3, 0.03], estacao: [2.5, 7.4, 0.28, 0.02],
};
const esconder = (p, sim) => p.evaluate((s) => { document.getElementById("hud").style.visibility = s ? "hidden" : ""; document.getElementById("avisos").hidden = s; }, sim);

try {
  for (const id of lista) {
    const codigo = `${sala}-${id}`;
    const ana = await entrar("Ana", { codigo, tema: id });
    const bia = await entrar("Bia", { codigo }); // sem escolher: recebe o ambiente da sala
    conferir(`${id}: quem chega recebe o ambiente da sala`, await bia.evaluate(() => cine.mundo.id) === id);
    await conectados(ana, 1);

    // Anda em linha reta em todas as direções, de vários pontos, sem atravessar nada.
    const ruim = await ana.evaluate(() => {
      const { cenario, mundo } = cine, L = mundo.tema.limites, problemas = [];
      const dentro = (x, z) => cenario.colisores.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
      const nasceu = { x: mundo.tema.inicio.x, z: mundo.tema.inicio.z };
      if (dentro(nasceu.x, nasceu.z)) problemas.push("chegada dentro de obstáculo");
      for (let i = 0; i < 48; i++) {
        const pos = { ...nasceu }, a = (i / 48) * 6.283;
        for (let k = 0; k < 900; k++) {
          cenario.mover(pos, Math.cos(a + k * 0.004 * (i % 5 - 2)) * 0.05, Math.sin(a + k * 0.004 * (i % 5 - 2)) * 0.05);
          if (dentro(pos.x, pos.z) || pos.x < L.x0 || pos.x > L.x1 || pos.z < L.z0 || pos.z > L.z1) { problemas.push(`atravessou em ${pos.x.toFixed(1)},${pos.z.toFixed(1)}`); break; }
        }
      }
      // Busca em grade: dá para chegar a pé em todo lugar importante?
      const passo = 0.25, visto = new Set(), fila = [[nasceu.x, nasceu.z]];
      const livre = (x, z) => x > L.x0 + 0.28 && x < L.x1 - 0.28 && z > L.z0 + 0.28 && z < L.z1 - 0.28
        && cenario.colisores.every(([a, b, c, d]) => x < a - 0.28 || x > b + 0.28 || z < c - 0.28 || z > d + 0.28);
      const pontos = [];
      while (fila.length) {
        const [x, z] = fila.pop(), chave = `${Math.round(x / passo)},${Math.round(z / passo)}`;
        if (visto.has(chave) || !livre(x, z)) continue;
        visto.add(chave);
        pontos.push([x, z]);
        for (const [i, j] of [[passo, 0], [-passo, 0], [0, passo], [0, -passo]]) fila.push([x + i, z + j]);
      }
      const chega = (o, r) => pontos.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < r);
      const { computador, petisco, brinquedo, assentos } = mundo.tema;
      if (!chega(computador, 0.6)) problemas.push("computador inacessível");
      if (!chega(petisco, 0.6)) problemas.push("pipoqueira inacessível");
      if (!brinquedo.noAssento && !chega(brinquedo, 0.6)) problemas.push("brinquedo inacessível");
      const sem = assentos.filter((s) => !chega(s, 1.3)).length;
      if (sem) problemas.push(`${sem} assentos inacessíveis`);
      const presas = assentos.filter((s) => !chega({ x: s.saida[0], z: s.saida[1] }, 0.6)).length;
      if (presas) problemas.push(`${presas} saídas de assento bloqueadas`);
      return problemas;
    });
    conferir(`${id}: colisão, caminhos e acessos`, ruim.length === 0, ruim.join("; "));

    const n = Math.floor(TEMAS[id].assentos.length / 2);
    const a = TEMAS[id].assentos[n];
    await teletransportar(ana, a.saida[0], a.saida[1], Math.atan2(-(a.x - a.saida[0]), -(a.z - a.saida[1])));
    await ate(ana, () => document.getElementById("acao").textContent.includes("Sentar"));
    await ana.keyboard.press("e");
    conferir(`${id}: senta e os outros veem`, await ate(ana, () => cine.eu.assento >= 0) && await ate(bia, () => [...cine.pessoas.values()][0].avatar.sentado));
    if (TEMAS[id].brinquedo.noAssento) await ana.keyboard.press("b");
    else {
      const b = TEMAS[id].brinquedo;
      await teletransportar(bia, b.x, b.z, b.giro);
      await ate(bia, (t) => document.getElementById("acao").textContent.includes(t), b.texto);
      await dormir(700);
      if (process.argv.includes("--perto")) await bia.screenshot({ path: join(CAPTURAS, `brinquedo-${id}.png`) });
      await bia.keyboard.press("e");
    }
    await dormir(1300);
    await teletransportar(bia, ...VISTAS[id]);
    await dormir(900);
    await bia.screenshot({ path: join(CAPTURAS, `tema-${id}-brinquedo.png`) });
    if (id === "estacao") await dormir(12_000);
    if (process.argv.includes("--perto")) {
      const c = TEMAS[id].computador;
      await teletransportar(bia, c.x + Math.sin(c.giro) * 2.2, c.z + Math.cos(c.giro) * 2.2, c.giro, -0.05);
      await dormir(700);
      await bia.screenshot({ path: join(CAPTURAS, `computador-${id}.png`) });
      await bia.keyboard.press("Escape");
      await teletransportar(bia, 0, TEMAS[id].tela.z + 5, Math.PI, 0.02);
      await dormir(700);
      await bia.screenshot({ path: join(CAPTURAS, `plateia-${id}.png`) });
      await teletransportar(bia, ...VISTAS[id]);
    }
    await dormir(3500);
    await bia.screenshot({ path: join(CAPTURAS, `tema-${id}.png`) });
    if (miniaturas) {
      await esconder(bia, true);
      await bia.setViewportSize({ width: 480, height: 270 });
      await dormir(600);
      fotos.push([id, await bia.screenshot({ type: "jpeg", quality: 72 })]);
      await esconder(bia, false);
      await bia.setViewportSize({ width: 1280, height: 720 });
    }
    const desenho = await bia.evaluate(() => ({ chamadas: cine.render.info.render.calls, triangulos: cine.render.info.render.triangles }));
    console.log(`      ${id}: ${desenho.chamadas} desenhos, ${Math.round(desenho.triangulos / 1000)} mil triângulos por quadro`);

    await ana.keyboard.press("e");
    await ate(ana, () => cine.eu.assento === -1);
    await usarComputador(ana);
    await ana.click("#comecar");
    if (!await ate(bia, () => cine.palco.aoVivo && document.getElementById("video").videoWidth > 0)) {
      await ana.screenshot({ path: join(CAPTURAS, "_d.png") });
      console.log("      palco:", await ana.evaluate(() => JSON.stringify([cine.palco, cine.eu.assento, cine.eu.pos, document.getElementById("d-computador").open])));
    }
    await dormir(3500);
    const [ceu, mar] = await coresNaTela(bia);
    conferir(`${id}: o filme aparece no telão com as cores certas`, ceu[0] > ceu[2] + 80 && mar[2] > mar[0] + 50, `céu ${ceu}, mar ${mar}`);
    await bia.screenshot({ path: join(CAPTURAS, `tema-${id}-filme.png`) });
    await ana.context().close();
    await bia.context().close();
  }

  if (!pedidos.length) {
    // ---------- sala com 5 espectadores e troca de ambiente ----------
    const codigo = `${sala}-cheia`;
    const ana = await entrar("Ana", { codigo, tema: "piscina" });
    const outros = [];
    for (const nome of ["Bia", "Caio", "Duda", "Edu"]) outros.push(await entrar(nome, { codigo, mic: nome === "Bia" }));
    conferir("5 pessoas conectadas em malha", await conectados(ana, 4));
    await usarComputador(ana);
    await ana.click("#comecar");
    const recebeu = await Promise.all(outros.map(async (p) => {
      await ate(p, () => document.getElementById("video").videoWidth > 0);
      await dormir(4000); // os codificadores levam um instante para engrenar
      return quadrosNovos(p, 3000);
    }));
    conferir("os 4 espectadores recebem o filme", recebeu.every((q) => q.novos > 45), recebeu.map((q) => `${q.novos}q ${q.l}x${q.a}`).join(", "));

    await outros[0].evaluate(() => cine.rede.enviar({ t: "tema", id: "imax" }));
    await dormir(500);
    conferir("durante o filme, só o transmissor troca o ambiente", await ana.evaluate(() => cine.mundo.id) === "piscina");
    await outros[0].evaluate(() => cine.rede.enviar({ t: "tema", id: "constructor" }));
    await ana.keyboard.press("r");
    await ana.click("#ambientes-sala [data-tema=imax]");
    await ana.screenshot({ path: join(CAPTURAS, "trocar-ambiente.png") });
    await ana.click("#ir-ambiente");
    const todos = [ana, ...outros];
    conferir("a troca chega para todos", (await Promise.all(todos.map((p) => ate(p, () => cine.mundo.id === "imax" && cine.cenario.tema === cine.mundo.tema)))).every(Boolean));
    await dormir(1500);
    const depois = await quadrosNovos(outros[1], 2000);
    await teletransportar(outros[1], -4, 10.5, -0.2, 0);
    await dormir(800);
    const [ceu, mar] = await coresNaTela(outros[1]);
    conferir("o filme continua no novo ambiente", depois.novos > 20 && ceu[0] > ceu[2] + 80 && mar[2] > mar[0] + 50, `${depois.novos} quadros`);
    const fabi = await entrar("Fabi", { codigo, mic: false, tema: "drivein" });
    await ate(fabi, () => document.getElementById("video").videoWidth > 0);
    const q = await quadrosNovos(fabi);
    conferir("quem chega depois recebe ambiente e filme", await fabi.evaluate(() => cine.mundo.id) === "imax" && q.novos > 15, `${q.novos} quadros`);

    // ---------- adaptação do envio ----------
    await dormir(9000);
    const envio = await ana.evaluate(() => [...cine.malha.pares.values()].map((p) => ({ ...p.adaptador.leitura, teto: Math.round(cine.malha.teto) })));
    console.log("      envio:", envio.map((l) => `${l.altura}p ${l.fps}fps ${l.kbps}/${l.alvoKbps}kbps ${l.situacao} ${l.limite} ${l.codificador}`).join(" | "));
    conferir("teto por pessoa diminui com 5 espectadores", envio.every((l) => l.teto === 4000 && l.alvoKbps <= 4000), envio[0].teto);
    conferir("indicador de envio visível para quem transmite", await ana.isVisible("#sinal-envio"), await ana.textContent("#sinal-envio"));
    await ana.click("#sinal-envio");
    await dormir(2200);
    await ana.screenshot({ path: join(CAPTURAS, "painel-envio.png") });
    await ana.click("#d-computador .fechar.secundario");
    // Rede ruim simulada nas leituras: a resolução precisa cair e depois voltar.
    const ajuste = await ana.evaluate(async () => {
      const p = [...cine.malha.pares.values()][0], ad = p.adaptador, original = ad.pc.getStats.bind(ad.pc);
      let ruim = true;
      ad.desde = -1e9;
      ad.pc.getStats = async () => new Map([...(await original())].map(([k, s]) => [k,
        s.type === "remote-inbound-rtp" && s.kind === "video" ? { ...s, fractionLost: ruim ? 0.2 : 0 }
          : s.type === "outbound-rtp" && s.kind === "video" ? { ...s, qualityLimitationReason: "none" } : s]));
      for (let i = 0; i < 12; i++) await ad.medir(4000);
      await p.sincronizar();
      const baixo = [Math.round(ad.kbps), ad.alvo, p.canais[1].sender.getParameters().encodings[0].scaleResolutionDownBy];
      ruim = false;
      for (let i = 0; i < 50; i++) await ad.medir(4000);
      await p.sincronizar();
      ad.pc.getStats = original;
      return { baixo, alto: [Math.round(ad.kbps), ad.alvo] };
    });
    conferir("perda de pacotes reduz e depois recupera", ajuste.baixo[0] < 800 && ajuste.baixo[1] <= 360 && ajuste.baixo[2] > 1.5 && ajuste.alto[0] > 3400, JSON.stringify(ajuste));
    await ana.context().close();
    // Ninguém no computador: qualquer pessoa troca.
    await ate(outros[0], () => cine.palco.id === null);
    await outros[0].evaluate(() => cine.rede.enviar({ t: "tema", id: "estacao" }));
    conferir("sem transmissão, qualquer pessoa troca", await ate(outros[2], () => cine.mundo.id === "estacao" && cine.cenario.tema === cine.mundo.tema));
    // Memória: trocar várias vezes não pode acumular geometrias.
    const memoria = await outros[2].evaluate(async () => {
      const { criarCenario } = await import("/js/cenarios/index.js");
      const conta = () => { cine.render.render(cine.cena, cine.camera); return cine.render.info.memory.geometries; };
      const volta = async () => {
        for (const id of Object.keys(cine.TEMAS)) { const c = await criarCenario(cine.cena, id, {}); conta(); c.remover(); }
        return conta();
      };
      return [await volta(), await volta(), await volta()]; // a primeira ainda envia geometrias compartilhadas
    });
    conferir("trocar de ambiente libera a memória", memoria[2] <= memoria[0], memoria.join(" -> "));
  }
} catch (e) {
  estado.falhas++;
  console.log("FALHA o teste parou:", e.message);
}
if (fotos.length) {
  const pasta = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "ambientes");
  await mkdir(pasta, { recursive: true });
  for (const [id, foto] of fotos) await writeFile(join(pasta, `${id}.jpg`), foto);
}
await encerrar();
