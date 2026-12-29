// Cliente mínimo da API do Cloudflare Realtime SFU.
// Referência: https://developers.cloudflare.com/realtime/sfu/https-api/
// O token nunca sai do Worker; os navegadores só trocam SDP com a sala.

export class ErroSfu extends Error {}

export class Sfu {
  /** Devolve null quando o Worker não tem as credenciais. */
  static criar(env) {
    return env.SFU_APP_ID && env.SFU_APP_TOKEN ? new Sfu(env) : null;
  }

  constructor(env) {
    // SFU_URL existe só para apontar os testes a um servidor de mentira.
    this.base = `${env.SFU_URL || "https://rtc.live.cloudflare.com/v1"}/apps/${encodeURIComponent(env.SFU_APP_ID)}`;
    this.token = env.SFU_APP_TOKEN;
  }

  async chamar(metodo, caminho, corpo) {
    const r = await fetch(this.base + caminho, {
      method: metodo,
      headers: { Authorization: `Bearer ${this.token}`, ...(corpo && { "Content-Type": "application/json" }) },
      body: corpo && JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    });
    const dados = await r.json().catch(() => ({}));
    // HTTP 200 pode trazer erro em uma trilha específica.
    const erro = [dados, ...(dados.tracks ?? [])].find((x) => x.errorCode);
    if (!r.ok || erro) {
      throw new ErroSfu(`${metodo} ${caminho.split("/").at(-1)}: HTTP ${r.status} ${erro?.errorCode ?? ""} ${erro?.errorDescription ?? ""}`.trim());
    }
    return dados;
  }

  async novaSessao() {
    const { sessionId } = await this.chamar("POST", "/sessions/new");
    if (!sessionId) throw new ErroSfu("sessão sem identificador");
    return sessionId;
  }

  /** Publica trilhas a partir da oferta do navegador. `trilhas`: [{ mid, trackName }]. */
  async publicar(sessao, sdp, trilhas) {
    const r = await this.chamar("POST", `/sessions/${sessao}/tracks/new`, {
      sessionDescription: { type: "offer", sdp },
      tracks: trilhas.map((t) => ({ location: "local", ...t })),
    });
    return r.sessionDescription.sdp;
  }

  /** Assina trilhas de outra sessão; o SFU devolve uma oferta. */
  async assinar(sessao, origem, nomes) {
    const r = await this.chamar("POST", `/sessions/${sessao}/tracks/new`, {
      tracks: nomes.map((trackName) => ({ location: "remote", sessionId: origem, trackName })),
    });
    return r.sessionDescription.sdp;
  }

  responder(sessao, sdp) {
    return this.chamar("PUT", `/sessions/${sessao}/renegotiate`, { sessionDescription: { type: "answer", sdp } });
  }
}
