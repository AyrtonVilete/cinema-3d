import { REGEX_SALA, normalizarSala } from "../public/js/comum.js";
export { Acervo } from "./acervo.js";
export { Sala } from "./sala.js";

const ROTAS = new Set(["/api/ws", "/api/ice", "/api/sfu/publicar", "/api/sfu/assistir", "/api/sfu/responder"]);
const LOCADORA = new Set(["/api/locadora", "/api/locadora/capa", "/api/locadora/entrar", "/api/locadora/admin"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    if (!ROTAS.has(url.pathname) && !LOCADORA.has(url.pathname)) {
      return Response.json({ erro: "Rota não encontrada." }, { status: 404 });
    }

    // Impede que outro site abra conexões usando o navegador do visitante.
    const origem = request.headers.get("Origin");
    if (origem && origem !== url.origin && !mesmaMaquina(origem, url)) {
      return Response.json({ erro: "Origem não permitida." }, { status: 403 });
    }

    if (LOCADORA.has(url.pathname)) return env.ACERVO.get(env.ACERVO.idFromName("acervo")).fetch(request);

    const codigo = normalizarSala(url.searchParams.get("sala"));
    if (!REGEX_SALA.test(codigo)) {
      return Response.json({ erro: "Código de sala inválido." }, { status: 400 });
    }
    if (url.pathname === "/api/ws" && request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return Response.json({ erro: "Esta rota aceita apenas WebSocket." }, { status: 426 });
    }
    return env.SALAS.get(env.SALAS.idFromName(codigo)).fetch(request);
  },
};

// Atrás de um túnel HTTPS o protocolo pode divergir; basta o host ser o mesmo.
function mesmaMaquina(origem, url) {
  try {
    return new URL(origem).host === url.host;
  } catch {
    return false;
  }
}
