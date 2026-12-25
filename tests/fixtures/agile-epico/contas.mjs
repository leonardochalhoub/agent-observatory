// Referência das contas da linha do tempo e da página do épico (SPEC_F86). Os números esperados de `esperado.json` saem daqui.
/** @typedef {[de: number, ate: number | null, estado: "planejada"|"andamento"|"esperando"|"concluida"|"cancelada"]} Passagem */
const FORTE = ["andamento", "esperando", "planejada"];
/** Junta as passagens de várias histórias numa linha só: em cada instante vale a mais forte; sem nenhuma aberta, "nada". */
export function trechos(listas, agora) {
  const p = listas.flat().filter(([, , s]) => FORTE.includes(s)).map(([a, b, s]) => [a, b ?? agora, s]).filter(([a, b]) => b > a);
  const cortes = [...new Set(p.flatMap(([a, b]) => [a, b]))].sort((a, b) => a - b), r = [];
  for (let k = 0; k < cortes.length - 1; k++) {
    const [a, b] = [cortes[k], cortes[k + 1]], aqui = p.filter((x) => x[0] < b && x[1] > a).map((x) => x[2]), s = FORTE.find((f) => aqui.includes(f)) ?? "nada", u = r.at(-1);
    if (u && u[2] === s) u[1] = b; else r.push([a, b, s]);
  }
  return r;
}
/** "47 min", "1 h 8 min", "2 d 11 h": até duas unidades, sem segundos; menos de um minuto é "1 min". */
export function tempo(ms, int = String) {
  const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${int(d)} d${h % 24 ? ` ${h % 24} h` : ""}` : h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}
/** Uma linha por épico de cada factory, na ordem do primeiro trecho; "Ainda sem épico" (chave nula) por último. `desde` corta a janela. */
export function linhas(agile, passagens, agora, desde = -Infinity) {
  return agile.factories.map((f) => {
    const vivas = agile.historias.filter((h) => h.factory === f.id && h.coluna !== null), epicos = agile.epicos.filter((e) => e.factory === f.id), tem = new Set(epicos.map((e) => e.chave));
    const l = [...epicos.map((e) => e.chave), null].map((epico) => {
      const hs = vivas.filter((h) => (tem.has(h.epico) ? h.epico : null) === epico), prontas = hs.filter((h) => h.coluna === "concluida");
      return { epico, historias: hs.map((h) => h.numero), prontas: prontas.length, trechos: trechos(hs.map((h) => passagens[h.numero] ?? []), agora), acabou: hs.length && prontas.length === hs.length ? Math.max(...prontas.map((h) => Date.parse(h.terminadaEm))) : null };
    }).filter((y) => y.trechos.some(([, b, s]) => s !== "nada" && b > desde)).sort((a, b) => Number(a.epico === null) - Number(b.epico === null) || a.trechos[0][0] - b.trechos[0][0]);
    return { factory: f.id, linhas: l };
  }).filter((f) => f.linhas.length);
}
