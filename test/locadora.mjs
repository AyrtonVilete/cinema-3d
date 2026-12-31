// Locadora: porta, estante, painel com senha, proteções da lista e celular.
// Sobe um servidor próprio, com senha e dados de teste, para não mexer na lista de verdade.
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PLATAFORMAS, limparJogo } from "../public/js/acervo.js";
import { ESTANTES, LOCADORA } from "../public/js/lugares.js";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, errosDePagina, estado, navegador, teletransportar } from "./apoio.mjs";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dados = await mkdtemp(join(tmpdir(), "locadora-"));
const SENHA = "senha-so-do-teste";
const BASE = "http://localhost:8796";
const worker = spawn(process.execPath, [
  join(raiz, "node_modules/wrangler/bin/wrangler.js"), "dev", "--port", "8796", "--inspector-port", "9341", "--persist-to", dados, "--var", `LOCADORA_SENHA:${SENHA}`,
], { cwd: raiz, stdio: "ignore" });
const parar = async () => {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(worker.pid), "/T", "/F"]);
  else worker.kill();
  await dormir(500);
  await rm(dados, { recursive: true, force: true }).catch(() => {});
};
for (let i = 0; i < 60; i++) {
  if (await fetch(`${BASE}/api/locadora`).then((r) => r.ok, () => false)) break;
  await dormir(500);
}

const pedir = async (rota, corpo, cabecalhos = {}) => {
  const r = await fetch(`${BASE}/api/locadora${rota}`, corpo === undefined ? { headers: cabecalhos } : { method: "POST", headers: cabecalhos, body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) });
  return { status: r.status, cabecalhos: r.headers, corpo: await r.json().catch(() => null) };
};

try {
  // ---------- servidor ----------
  const inicial = (await pedir("")).corpo.jogos;
  conferir("a lista começa com jogos livres, todos em https", inicial.length === 8 && inicial.every((j) => j.link.startsWith("https://")));
  conferir("uma estante para cada console e a do PC", PLATAFORMAS.length === 7 && PLATAFORMAS.every((p) => ESTANTES.some((e) => e.plataforma === p)) && inicial.every((j) => j.plataforma === "PC"));
  conferir("nomes antigos de plataforma vão para a estante do PC", ["Windows", "Várias", "NES", 7].every((plataforma) => limparJogo({ nome: "X", link: "https://a.com", plataforma }).jogo.plataforma === "PC"));
  conferir("sem senha ninguém muda a lista", (await pedir("/admin", { acao: "apagar", id: inicial[0].id })).status === 401
    && (await pedir("/admin", { acao: "apagar", id: inicial[0].id }, { Authorization: `Bearer ${"a".repeat(64)}` })).status === 401);
  conferir("outro site não consegue pedir a entrada", (await pedir("/entrar", { senha: SENHA }, { Origin: "https://outro.exemplo" })).status === 403);
  conferir("pedido estragado é recusado", (await pedir("/entrar", "{")).status === 400 && (await pedir("/entrar", "null")).status === 400);
  const { chave } = (await pedir("/entrar", { senha: SENHA })).corpo;
  const adm = (corpo) => pedir("/admin", corpo, { Authorization: `Bearer ${chave}` });
  const ruins = await Promise.all(["http://exemplo.com/a", "javascript:alert(1)", "data:text/html,oi", "https://ana:123@exemplo.com/", "exemplo.com", ""].map((link) => adm({ acao: "salvar", jogo: { nome: "X", link } })));
  conferir("só aceita link https comum", ruins.every((r) => r.status === 400));
  conferir("capa que não é imagem é recusada", (await adm({ acao: "salvar", jogo: { nome: "X", link: "https://exemplo.com" }, capa: `data:image/png;base64,${btoa("<script>alert(1)</script>")}` })).status === 400);
  conferir("pedido gigante é recusado", (await adm({ acao: "salvar", jogo: { nome: "X".repeat(300_000), link: "https://exemplo.com" } })).status === 413);
  const IMAGEM = "https://raw.githubusercontent.com/github/explore/main/topics/javascript/javascript.png"; // um quadrado amarelo
  const capasRuins = await Promise.all(["http://exemplo.com/a.png", "https://127.0.0.1/a.png", "https://[::1]/a.png", "https://localhost/a.png", "https://roteador.local/a.png", "https://example.com/", 7].map((link) => adm({ acao: "buscarcapa", link })));
  conferir("a capa só vem de endereço público que abre uma imagem", capasRuins.every((r) => r.status === 400), capasRuins.map((r) => r.status).join(" "));
  conferir("sem senha não dá para buscar imagens", (await pedir("/admin", { acao: "buscarcapa", link: IMAGEM })).status === 401);
  conferir("nada disso entrou na lista", (await pedir("")).corpo.jogos.length === 8);
  await adm({ acao: "sair" });
  conferir("sair invalida a entrada", (await adm({ acao: "apagar", id: inicial[0].id })).status === 401);

  // ---------- sala e estante ----------
  const ana = await entrar("Ana", { base: BASE, area: "saguao", mic: false, opcoes: { acceptDownloads: true } });
  const acao = (p, t) => ate(p, (t) => { const a = document.getElementById("acao"); return !a.hidden && a.textContent.includes(t); }, t);
  const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `locadora-${n}.png`) });
  await teletransportar(ana, 0, 5.2, Math.PI, 0.12);
  await dormir(1200);
  await foto(ana, "porta");
  await teletransportar(ana, 0, 9, Math.PI, 0);
  conferir("a porta fica no saguão", await acao(ana, "locadora"));
  await ana.keyboard.press("e");
  conferir("a sala abre", await ate(ana, () => cine.eu.area === "locadora" && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada")));
  conferir("a estante do PC mostra os jogos dela", await ate(ana, () => cine.cenario.naEstante?.PC[0] === "SuperTux" && cine.cenario.naEstante["Neo Geo"].length === 0));
  await teletransportar(ana, 0, 4.2, 0, -0.03);
  await dormir(1200);
  await foto(ana, "sala");
  await teletransportar(ana, 2.9, 1.2, -1.9, -0.05);
  await dormir(700);
  await foto(ana, "balcao");
  const erradas = [];
  for (const e of ESTANTES) {
    await teletransportar(ana, e.x + Math.sin(e.ry) * 1, e.z + Math.cos(e.ry) * 1, e.ry, 0);
    if (!(await acao(ana, `jogos de ${e.plataforma}`))) erradas.push(e.plataforma);
  }
  conferir("cada estante oferece os próprios jogos", !erradas.length, erradas.join());
  await ana.keyboard.press("e");
  conferir("estante sem jogos avisa", await ate(ana, () => document.getElementById("loc-titulo").textContent === "Estante de Neo Geo" && /Ainda não há jogos/.test(document.getElementById("loc-estado").textContent)));
  await ana.locator("#d-locadora .fechar").click();
  await teletransportar(ana, LOCADORA.ilha.x + 1, LOCADORA.ilha.z, 1.57, 0);
  conferir("a ilha do meio mostra todos", await acao(ana, "todos os jogos"));
  await teletransportar(ana, 0, -3.4, 0, 0);
  await acao(ana, "jogos de PC");
  await dormir(500);
  await foto(ana, "parede");
  await ana.keyboard.press("e");
  conferir("a estante lista os jogos", await ate(ana, () => document.querySelectorAll("#loc-jogos li").length === 8));
  await foto(ana, "estante");
  conferir("a tecla que abre a estante não entra na busca", await ana.inputValue("#loc-busca") === "");
  const link = ana.locator("#loc-jogos a").first();
  conferir("baixar abre em outra aba e avisa o site", await link.getAttribute("target") === "_blank" && (await link.getAttribute("rel")).includes("noopener")
    && (await ana.locator("#loc-jogos small").first().textContent()) === "abre supertux.org");
  await ana.fill("#loc-busca", "estrategia CIVILIZACOES");
  conferir("a busca ignora acentos e maiúsculas", (await ana.locator("#loc-jogos h3").allTextContents()).join() === "0 A.D.");
  await ana.fill("#loc-busca", "");
  await ana.locator("#d-locadora .fechar").click();

  // ---------- painel ----------
  await teletransportar(ana, 3.8, LOCADORA.computador, -Math.PI / 2, -0.15);
  conferir("o atendente fala com quem chega ao balcão", await ate(ana, () => cine.cenario.atendente.boneco.temporarios.some((t) => t.userData.tipo === "balao")));
  conferir("o computador do balcão abre o painel", await acao(ana, "computador"));
  await dormir(500);
  await foto(ana, "computador");
  await ana.keyboard.press("e");
  conferir("a tecla que abre o painel não entra na senha", await ate(ana, () => document.activeElement.id === "acervo-senha") && await ana.inputValue("#acervo-senha") === "");
  await ana.fill("#acervo-senha", "errada");
  await ana.click("#acervo-entrar button");
  conferir("senha errada não entra", await ate(ana, () => document.getElementById("acervo-erro").textContent === "Senha errada.") && await ana.isHidden("#acervo-painel"));
  errosDePagina.splice(0, Infinity, ...errosDePagina.filter((e) => !/status of 401/.test(e))); // o navegador anota a recusa esperada
  await ana.fill("#acervo-senha", SENHA);
  await ana.click("#acervo-entrar button");
  conferir("senha certa abre a lista", await ate(ana, () => document.querySelectorAll("#acervo-lista li").length === 8));
  await foto(ana, "painel");

  await ana.selectOption("#acervo-estante", "Mega Drive");
  conferir("o painel mostra uma estante de cada vez, com a conta", await ana.locator("#acervo-lista li").count() === 0 && (await ana.locator("#acervo-estante option").allTextContents()).join().includes("PC (8)"));
  await ana.click("#acervo-novo");
  conferir("jogo novo já vem na estante escolhida", await ana.inputValue("#jogo-plataforma") === "Mega Drive");
  await ana.click("#jogo-cancelar");
  await ana.selectOption("#acervo-estante", "");
  await ana.click("#acervo-novo");
  await ana.fill("#jogo-nome", "Jogo <b>da</b> Ana");
  await ana.fill("#jogo-link", "http://exemplo.com");
  await ana.click("#jogo-salvar");
  conferir("explica o link recusado", /https/.test(await ana.textContent("#acervo-erro")) && await ana.isHidden("#jogo-testar"));
  await ana.fill("#jogo-link", "https://www.exemplo.com/jogo.zip");
  conferir("dá para testar o link", await ana.getAttribute("#jogo-testar", "href") === "https://www.exemplo.com/jogo.zip");
  await ana.selectOption("#jogo-plataforma", "Super Nintendo");
  await ana.fill("#jogo-tamanho", "40 KB");
  await ana.fill("#jogo-descricao", "Feito para o teste.");
  await ana.fill("#jogo-capa", "https://example.com/");
  await ana.click("#jogo-salvar");
  conferir("link que não é imagem é explicado e não salva", await ate(ana, () => /não abre uma imagem/.test(document.getElementById("acervo-erro").textContent)) && await ana.isVisible("#acervo-form"));
  errosDePagina.splice(0, Infinity, ...errosDePagina.filter((e) => !/status of 400/.test(e)));
  await ana.fill("#jogo-capa", IMAGEM);
  await ana.press("#jogo-capa", "Tab");
  conferir("o link da capa mostra a prévia", await ate(ana, () => document.querySelector("#jogo-capa-atual img")));
  await foto(ana, "formulario");
  await ana.click("#jogo-salvar");
  conferir("o jogo novo entra na lista", await ate(ana, () => document.querySelectorAll("#acervo-lista li").length === 9));
  conferir("e aparece na estante certa da sala", await ate(ana, () => cine.cenario.naEstante["Super Nintendo"][0] === "Jogo <b>da</b> Ana" && cine.cenario.naEstante.PC.length === 8));
  conferir("a capa enviada aparece na estante", await ate(ana, (n) => {
    const [r, g, b] = cine.cenario.estantes.pincel.getImageData(40, n * 263 + 40, 1, 1).data;
    return r > 200 && g > 180 && b < 90;
  }, ESTANTES.findIndex((e) => e.plataforma === "Super Nintendo")));
  // Com uma estante só à vista, a seta pula os jogos das outras.
  await ana.selectOption("#acervo-estante", "PC");
  await ana.locator("#acervo-lista li").last().getByRole("button", { name: /^Subir/ }).click();
  conferir("subir troca com o vizinho da mesma estante", await ate(ana, () => cine.cenario.naEstante.PC[6] === "Freedoom" && cine.cenario.naEstante.PC[7] === "Xonotic"));
  await ana.selectOption("#acervo-estante", "");
  const linha = () => ana.locator("#acervo-lista li", { hasText: "da</b> Ana" });
  for (let i = 0; i < 8; i++) {
    const antes = await linha().evaluate((e) => [...e.parentNode.children].indexOf(e));
    await linha().getByRole("button", { name: /^Subir/ }).click();
    await ate(ana, (n) => [...document.querySelectorAll("#acervo-lista li")].findIndex((e) => e.textContent.includes("da</b> Ana")) === n, antes - 1);
  }
  conferir("subir até o topo muda a lista", (await pedir("")).corpo.jogos[0].nome === "Jogo <b>da</b> Ana");

  conferir("o link da capa não aparece para os visitantes", !("capaLink" in (await pedir("")).corpo.jogos[0]));
  await linha().getByRole("button", { name: /^Editar/ }).click();
  conferir("ao editar, o link da capa continua lá", await ana.inputValue("#jogo-capa") === IMAGEM && await ana.locator("#jogo-capa-atual img").count() === 1);
  await ana.click("#jogo-cancelar");

  const baixado = ana.waitForEvent("download");
  await ana.click("#acervo-exportar");
  const copia = JSON.parse(await readFile(await (await baixado).path(), "utf8"));
  conferir("a cópia leva a lista e a capa", copia.jogos.length === 9 && copia.jogos[0].capa?.startsWith("data:image/jpeg"));

  // Outra pessoa, no celular, vê a mudança sem recarregar o site.
  const bia = await entrar("Bia", { base: BASE, area: "locadora", mic: false, opcoes: { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } });
  await teletransportar(bia, 0, 2, 0, 0);
  await teletransportar(bia, -0.9, -0.6, 0, 0);
  await acao(bia, "todos os jogos");
  await bia.tap("#acao");
  conferir("o outro vê o jogo novo primeiro, com o nome como texto", await ate(bia, () => document.querySelector("#loc-jogos h3")?.textContent === "Jogo <b>da</b> Ana")
    && await ate(bia, () => document.querySelector("#loc-jogos img.capa")?.naturalWidth === 360));
  conferir("cabe no celular", await bia.evaluate(() => { const d = document.getElementById("d-locadora"); return d.scrollWidth <= d.clientWidth; }));
  await foto(bia, "celular");
  await bia.locator("#d-locadora .fechar").tap();

  await linha().getByRole("button", { name: /^Esconder/ }).click();
  await ate(ana, () => document.querySelector("#acervo-lista .escondido"));
  conferir("escondido some para os outros, mas fica no painel", !(await pedir("")).corpo.jogos.some((j) => j.nome.includes("Ana")) && await linha().count() === 1);
  await linha().getByRole("button", { name: /^Apagar/ }).click();
  conferir("apagar pede confirmação", await linha().getByText("Apagar mesmo?").count() === 1);
  await linha().getByText("Apagar mesmo?").click();
  conferir("apagar tira da lista", await ate(ana, () => document.querySelectorAll("#acervo-lista li").length === 8));

  const arquivo = join(dados, "copia.json");
  await writeFile(arquivo, JSON.stringify(copia));
  await ana.setInputFiles("#acervo-arquivo", arquivo);
  conferir("importar traz o jogo de volta sem repetir os outros", await ate(ana, () => /^9 de 9/.test(document.getElementById("acervo-aviso").textContent) && document.querySelectorAll("#acervo-lista li").length === 9));
  const volta = (await pedir("")).corpo.jogos.find((j) => j.nome.includes("Ana"));
  const capa = await fetch(`${BASE}/api/locadora/capa?id=${volta.id}&v=${volta.capa}`);
  conferir("a capa volta junto, servida como imagem", capa.headers.get("content-type") === "image/jpeg" && capa.headers.get("x-content-type-options") === "nosniff");
  await ana.click("#acervo-sair");
  conferir("sair fecha o painel", await ate(ana, () => !document.getElementById("acervo-entrar").hidden && document.getElementById("acervo-painel").hidden));
  await ana.locator("#d-acervo .fechar").click();
  await teletransportar(ana, 0, 4.6, Math.PI, 0);
  await acao(ana, "saguão");
  await ana.keyboard.press("e");
  conferir("volta ao saguão", await ate(ana, () => cine.eu.area === "saguao"));

  // As outras salas mostram os jogos da locadora, mas ali não há o que abrir.
  const visitar = async (area) => {
    await ana.evaluate((a) => cine.rede.enviar({ t: "area", a }), area);
    await ate(ana, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !!cine.cenario.estantes, area);
  };
  const semAbrir = () => ana.evaluate(() => !cine.mundo.tema.mesas?.some((m) => m.jogo === "estante" || m.jogo === "acervo"));
  await visitar("emu-snes");
  conferir("a sala do console mostra os jogos dele", await ate(ana, () => cine.cenario.estantes.naEstante?.["Super Nintendo"]?.join() === "Jogo <b>da</b> Ana"));
  conferir("com a capa", await ate(ana, () => {
    const [r, g, b] = cine.cenario.estantes.pincel.getImageData(40, 40, 1, 1).data;
    return r > 200 && g > 180 && b < 90;
  }));
  conferir("sem interação", await semAbrir());
  await visitar("lan");
  conferir("a lan house mostra os jogos de PC, sem interação", await ate(ana, () => cine.cenario.estantes.naEstante?.PC?.length === 8) && await semAbrir());

  // Por último: bloqueia esta rede. Pedidos juntos não podem render tentativas a mais.
  const tentativas = await Promise.all(Array.from({ length: 12 }, (_, i) => pedir("/entrar", { senha: `chute-${i}` })));
  conferir("no máximo 5 chutes, mesmo juntos", tentativas.filter((r) => r.status === 401).length === 4 && tentativas.filter((r) => r.status === 429).length === 8, tentativas.map((r) => r.status).join(" "));
  conferir("bloqueado, nem a senha certa entra", (await pedir("/entrar", { senha: SENHA })).status === 429);
} catch (e) {
  estado.falhas++;
  console.log("FALHA roteiro interrompido:", e.message);
} finally {
  await parar();
}
await encerrar();
