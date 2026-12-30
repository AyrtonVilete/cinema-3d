// A lista de jogos da locadora: uma só para o site inteiro, separada das salas. Todos leem;
// só quem tem a senha (segredo LOCADORA_SENHA) muda.
import { DurableObject } from "cloudflare:workers";
import { ID_VALIDO, LIMITES, estanteDe, limparJogo, limparLink } from "../public/js/acervo.js";

const SENHA_MINIMA = 10;
const ERROS = 5, ESPERA = 15 * 60_000; // senhas erradas por rede, e quanto tempo elas contam
const VALIDADE = 8 * 3600_000;
const MAX_PEDIDO = 220_000;
const MAX_IMAGEM = 8_000_000;

// Todos livres, sempre pela página oficial.
const INICIAIS = [
  ["SuperTux", "Aventura de plataforma com o pinguim Tux.", "https://www.supertux.org/download.html"],
  ["OpenTTD", "Monte um império de trens, ônibus, barcos e aviões.", "https://www.openttd.org/downloads/openttd-releases/latest"],
  ["Hedgewars", "Ouriços armados em batalhas por turnos.", "https://hedgewars.org/download.html"],
  ["Luanti", "Mundos de blocos para explorar e construir com os amigos.", "https://www.luanti.org/downloads/"],
  ["Battle for Wesnoth", "Estratégia por turnos em um mundo de fantasia.", "https://www.wesnoth.org/"],
  ["0 A.D.", "Estratégia em tempo real com civilizações antigas.", "https://play0ad.com/download/"],
  ["Xonotic", "Tiro em arena, muito rápido, para jogar em rede.", "https://xonotic.org/download/"],
  ["Freedoom", "Fases, monstros e armas livres para motores de Doom.", "https://freedoom.github.io/download.html"],
];

const codificar = (t) => new TextEncoder().encode(t);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const resumo = async (t) => hex(await crypto.subtle.digest("SHA-256", codificar(t)));
const sorteio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const novoId = () => sorteio(6);
const responder = (corpo, status = 200) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });
const erro = (texto, status = 400, extra) => responder({ erro: texto, ...extra }, status);

/** Em IPv6 uma pessoa tem milhões de endereços; o que a identifica é a primeira metade. */
function redeDe(request) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!ip.includes(":")) return ip;
  const [antes, depois = ""] = ip.split("::");
  const a = antes.split(":").filter(Boolean), d = depois.split(":").filter(Boolean);
  return [...a, ...Array(Math.max(0, 8 - a.length - d.length)).fill("0"), ...d].slice(0, 4).join(":");
}

/** Capa em data URL -> bytes, conferindo se é mesmo uma imagem. */
function lerCapa(v) {
  const m = typeof v === "string" && v.length <= LIMITES.capa * 1.4 && /^data:image\/(?:webp|jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  if (!m) return null;
  let bytes;
  try {
    bytes = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  return bytes.length <= LIMITES.capa && tipoDa(bytes) ? bytes : null;
}
function tipoDa(b) {
  const texto = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && texto(1, 3) === "PNG") return "image/png";
  return texto(0, 4) === "RIFF" && texto(8, 4) === "WEBP" ? "image/webp" : null;
}

const imagemConhecida = (b) => tipoDa(b) || /^(GIF8|.{4}ftypavi[fs])/s.test(String.fromCharCode(...b.subarray(0, 12)));
/** Só endereços públicos: nada de números de IP nem de nomes da rede local. */
const publico = (link) => {
  const { hostname } = new URL(link);
  return hostname.includes(".") && !/^[\d.]+$|^\[|\.(local|localhost|internal|lan|home|arpa)\.?$/i.test(hostname);
};

/** Busca a imagem de um link. O navegador do painel a reduz antes de guardar. */
async function buscarImagem(link) {
  const falha = (texto) => ({ erro: texto });
  const naoAbriu = "Não consegui abrir o link da capa. Confira o endereço ou use outra imagem.";
  try {
    const prazo = AbortSignal.timeout(12_000);
    let r, destino = limparLink(link);
    for (let saltos = 0; ; saltos++) {
      if (!destino || !publico(destino)) return falha("O link da capa precisa ser um endereço público, começando com https://.");
      r = await fetch(destino, { redirect: "manual", signal: prazo, headers: { Accept: "image/webp,image/png,image/jpeg,image/*;q=0.8", "User-Agent": "Mozilla/5.0 (compatible; CapaDeJogo/1.0)" } });
      if (![301, 302, 303, 307, 308].includes(r.status)) break;
      await r.body?.cancel();
      if (saltos >= 4) return falha(naoAbriu);
      destino = limparLink(new URL(r.headers.get("Location") ?? "", destino).href);
    }
    if (!r.ok || !r.body) return falha(naoAbriu);
    const partes = [];
    let total = 0;
    for await (const parte of r.body) {
      total += parte.length;
      if (total > MAX_IMAGEM) return falha("Essa imagem é grande demais. Use uma de até 8 MB.");
      partes.push(parte);
    }
    const bytes = new Uint8Array(await new Blob(partes).arrayBuffer());
    return imagemConhecida(bytes) ? { bytes } : falha("Esse link não abre uma imagem. Clique com o botão direito na imagem e escolha “Copiar endereço da imagem”.");
  } catch {
    return falha(naoAbriu);
  }
}

export class Acervo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.jogos = await ctx.storage.get("jogos");
      this.entradas = (await ctx.storage.get("entradas")) ?? {};
      this.erros = (await ctx.storage.get("erros")) ?? {};
      for (const j of this.jogos ?? []) j.plataforma = estanteDe(j.plataforma);
      if (this.jogos) return;
      this.jogos = INICIAIS.map(([nome, descricao, link]) => ({ id: novoId(), ...limparJogo({ nome, descricao, link }).jogo, capa: 0 }));
      await ctx.storage.put("jogos", this.jogos);
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/locadora") {
      return responder({ jogos: this.jogos.filter((j) => j.visivel).map(({ visivel, capaLink, ...j }) => j) });
    }
    if (request.method === "GET" && url.pathname === "/api/locadora/capa") return this.capa(url.searchParams.get("id") ?? "");
    if (request.method !== "POST") return erro("Método não aceito.", 405);

    if (Number(request.headers.get("Content-Length")) > MAX_PEDIDO) return erro("Pedido grande demais.", 413);
    let m;
    try {
      const texto = await request.text();
      if (texto.length > MAX_PEDIDO) return erro("Pedido grande demais.", 413);
      m = JSON.parse(texto);
    } catch {
      return erro("Pedido inválido.");
    }
    if (!m || typeof m !== "object") return erro("Pedido inválido.");
    if (url.pathname === "/api/locadora/entrar") return this.entrar(request, m);
    if (url.pathname === "/api/locadora/admin") return this.administrar(request, m);
    return erro("Rota não encontrada.", 404);
  }

  async capa(id) {
    const bytes = ID_VALIDO.test(id) ? await this.ctx.storage.get(`capa:${id}`) : null;
    if (!bytes) return erro("Capa não encontrada.", 404);
    // O endereço leva a versão da capa, então o navegador pode guardá-la para sempre.
    return new Response(bytes, { headers: {
      "Content-Type": tipoDa(bytes), "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'",
      "Cache-Control": "public, max-age=31536000, immutable",
    } });
  }

  // ---------- senha ----------

  get senha() {
    const s = this.env.LOCADORA_SENHA;
    return typeof s === "string" && s.length >= SENHA_MINIMA ? s : null;
  }

  async entrar(request, m) {
    if (!this.senha) return erro(`O painel está desligado: falta definir LOCADORA_SENHA, com ${SENHA_MINIMA} caracteres ou mais.`, 503);
    const agora = Date.now(), rede = redeDe(request);
    for (const [r, e] of Object.entries(this.erros)) if (e.fim <= agora) delete this.erros[r];
    const e = (this.erros[rede] ??= { n: 0, fim: agora + ESPERA });
    if (e.n >= ERROS) return erro(`Muitas senhas erradas. Tente de novo em ${Math.ceil((e.fim - agora) / 60_000)} min.`, 429);
    // Conta antes de conferir: pedidos ao mesmo tempo não ganham tentativas extras.
    e.n++;
    const [a, b] = await Promise.all([String(m.senha ?? ""), this.senha].map((t) => crypto.subtle.digest("SHA-256", codificar(t))));
    if (!crypto.subtle.timingSafeEqual(a, b)) {
      e.fim = agora + ESPERA;
      await this.ctx.storage.put("erros", this.erros);
      return erro(e.n >= ERROS ? `Muitas senhas erradas. Tente de novo em ${ESPERA / 60_000} min.` : "Senha errada.", e.n >= ERROS ? 429 : 401);
    }
    delete this.erros[rede];
    const chave = sorteio(32), marca = await resumo(this.senha);
    for (const [k, v] of Object.entries(this.entradas)) if (v.fim <= agora || v.marca !== marca) delete this.entradas[k];
    this.entradas[await resumo(chave)] = { fim: agora + VALIDADE, marca };
    await this.ctx.storage.put({ entradas: this.entradas, erros: this.erros });
    return responder({ chave, jogos: this.jogos });
  }

  // ---------- painel ----------

  async administrar(request, m) {
    const chave = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("Authorization") ?? "")?.[1];
    const guardada = chave && await resumo(chave);
    const entrada = guardada && this.entradas[guardada];
    if (!entrada || !this.senha || entrada.fim <= Date.now() || entrada.marca !== await resumo(this.senha)) return erro("Entre de novo com a senha.", 401);

    const i = this.jogos.findIndex((j) => j.id === m.id);
    switch (m.acao) {
      case "salvar": {
        const { jogo, erro: problema } = limparJogo(m.jogo);
        if (problema) return erro(problema);
        // Um id desconhecido é um jogo vindo de uma cópia importada.
        if (m.id !== undefined && !ID_VALIDO.test(m.id)) return erro("Jogo inválido.");
        if (i < 0 && this.jogos.length >= LIMITES.jogos) return erro(`A lista já tem ${LIMITES.jogos} jogos.`);
        const bytes = m.capa ? lerCapa(m.capa) : null;
        if (m.capa && !bytes) return erro("A capa precisa ser uma imagem JPEG, PNG ou WebP pequena.");
        const id = m.id ?? novoId();
        // `capa` ausente mantém a atual; null a tira.
        const novo = { id, ...jogo, capa: bytes ? Date.now() : m.capa === null ? 0 : this.jogos[i]?.capa ?? 0 };
        if (i < 0) this.jogos.push(novo);
        else this.jogos[i] = novo;
        if (bytes) this.ctx.storage.put(`capa:${id}`, bytes);
        else if (m.capa === null) this.ctx.storage.delete(`capa:${id}`);
        break;
      }
      case "apagar":
        if (i < 0) break;
        this.jogos.splice(i, 1);
        this.ctx.storage.delete(`capa:${m.id}`);
        break;
      case "mover":
        if (i < 0 || !Number.isInteger(m.para) || m.para < 0 || m.para >= this.jogos.length) return erro("Posição inválida.");
        this.jogos.splice(m.para, 0, ...this.jogos.splice(i, 1));
        break;
      case "buscarcapa": {
        const { bytes, erro: problema } = await buscarImagem(m.link);
        return problema ? erro(problema) : new Response(bytes, { headers: { "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
      }
      case "sair":
        delete this.entradas[guardada];
        await this.ctx.storage.put("entradas", this.entradas);
        return responder({});
      default:
        return erro("Ação desconhecida.");
    }
    await this.ctx.storage.put("jogos", this.jogos);
    return responder({ jogos: this.jogos });
  }
}
