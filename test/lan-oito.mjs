// Os oito PCs da lan house na mesma partida, todos nesta máquina, em quadros pequenos.
import { join } from "node:path";
import { BASE, CAPTURAS, conferir, dormir, encerrar, errosDePagina, navegador } from "./apoio.mjs";
import { arquivosDoCs } from "./cs-teste.mjs";
import { separar } from "../public/js/csarquivos.js";

const N = 8;
const cs = arquivosDoCs(["de_teste"]);
const nomes = [...cs.keys()];
const pacote = separar(nomes).arquivos.map(([c, i]) => [c, cs.get(nomes[i]).toString("base64")]);
const p = await (await navegador.newContext({ viewport: { width: 1280, height: 480 } })).newPage();
p.on("pageerror", (e) => errosDePagina.push(e.message));
// Uma página vazia na mesma origem: a da sala gastaria a placa de vídeo à toa.
await p.route(`${BASE}/vazia`, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><html><body></body></html>" }));
await p.goto(`${BASE}/vazia`);
await p.evaluate((pacote) => {
  document.body.replaceChildren();
  document.body.style.cssText = "margin:0;height:100vh;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:50%";
  window.arquivos = pacote.map(([c, b]) => { const blob = new Blob([Uint8Array.from(atob(b), (x) => x.charCodeAt(0))]); return [c, async () => blob]; });
  window.pcs = [];
  window.bytes = 0;
}, pacote);
for (let n = 0; n < N; n++) {
  const r = await p.evaluate(async (n) => {
    const f = Object.assign(document.createElement("iframe"), { src: "/lan/" });
    f.style.cssText = "border:0;width:100%;height:100%";
    document.body.append(f);
    await new Promise((r) => (f.onload = r));
    const pc = (pcs[n] = f.contentWindow.pcDaLan), t = performance.now();
    const enviar = (d, b) => { bytes += b.length; const c = b.slice().buffer; setTimeout(() => pcs[d]?.receber(n, c)); };
    try {
      await Promise.race([pc.ligar({ n, nome: `Jogador ${n + 1}`, arquivos, mapa: n ? null : "de_teste", servidor: 0, vagas: 8, volume: 0, enviar }), new Promise((_, nao) => setTimeout(() => nao(new Error("demorou")), 20000))]);
      return ((performance.now() - t) / 1000).toFixed(1);
    } catch (e) { return `erro ${e?.message}`; }
  }, n);
  conferir(`PC ${n + 1} dentro da partida`, !r.startsWith("erro"), `${r} s`);
}
const todos = async (f, ms) => { await p.evaluate(`pcs.forEach((pc, n) => pc.comando(${f}))`); await dormir(ms); };
await todos('n ? "" : "mp_freezetime 0"', 100);
await todos('"jointeam " + (n % 2 + 1)', 900);
await todos('"joinclass 1"', 5000);
const medida = await p.evaluate(async () => {
  const quadros = pcs.map(() => 0), janelas = [...document.querySelectorAll("iframe")].map((f) => f.contentWindow);
  const parar = performance.now() + 4000, antes = bytes;
  janelas.forEach((w, n) => (function f() { quadros[n]++; if (performance.now() < parar) w.requestAnimationFrame(f); })());
  await new Promise((r) => setTimeout(r, 4200));
  pcs[0].registro.push("> status");
  pcs[0].comando("status");
  await new Promise((r) => setTimeout(r, 300));
  const linhas = pcs[0].registro.slice(pcs[0].registro.lastIndexOf("> status")).filter((l) => /10\.0\.0\.\d/.test(l));
  return { fps: quadros.map((q) => Math.round(q / 4)), kbs: Math.round((bytes - antes) / 4200), vivos: linhas.filter((l) => /\sm\s+0\.\d+ /.test(l)).length, ping: linhas.map((l) => +/\]\s+\d+\s+-?\d+\s+(\d+)/.exec(l)?.[1]) };
});
console.log(JSON.stringify(medida));
conferir("o servidor ouve os outros sete", medida.vivos === N - 1, medida.vivos);
await p.screenshot({ path: join(CAPTURAS, "lan-oito.png") });
await encerrar();
