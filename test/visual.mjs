// Regras do visual, sem navegador: o servidor só aceita o que existe nas listas.
import { PARTES, limparVisual, sortearVisual, visualDoEstilo } from "../public/js/visual.js";
let falhas = 0;
const conferir = (nome, ok) => (console.log(`${ok ? "OK   " : "FALHA"} ${nome}`), (falhas += !ok));
const valido = (v) => PARTES.every(({ id, opcoes }) => opcoes[v[id]] !== undefined) && Object.keys(v).length === PARTES.length;
conferir("lixo vira um visual válido", [null, 7, "x", {}, { tipo: 99, pele: -1, roupa: 1.5, extra: "<b>" }, { tipo: "2" }].every((v) => valido(limparVisual(v))));
conferir("campos a mais não passam", !("extra" in limparVisual({ extra: 1 })));
conferir("um visual válido não muda", (() => { const v = sortearVisual(); return JSON.stringify(limparVisual(v)) === JSON.stringify(v); })());
conferir("os cinco personagens antigos continuam existindo", [0, 1, 2, 3, 4].every((n) => valido(visualDoEstilo(n))) && valido(visualDoEstilo(undefined)));
conferir("cada cor tem nome", PARTES.every((p) => !p.cores || p.cores.length === p.opcoes.length));
conferir("Surpresa sempre dá um visual válido", Array.from({ length: 500 }, sortearVisual).every(valido));
process.exit(falhas ? 1 : 0);
