// Referência das contas dos seis relatórios (SPEC_F87). Os números esperados de `esperado.json` saem daqui.
// `historias` já vem sem as canceladas e, com uma factory escolhida, só com as dela. O dia é o de Brasília (no painel: `periodRange` e `bucketKey`, de src/lib/period.ts).
const DIA = 864e5, FUSO = 3 * 36e5, meiaNoite = (ms) => Math.floor((ms - FUSO) / DIA) * DIA + FUSO, chaveDoDia = (ms) => new Date(ms - FUSO).toISOString().slice(0, 10);
const ordena = (v) => [...v].sort((a, b) => a - b);
/** A conta do painel (`quantil`, em src/server/contas-tarefas.ts): lista em ordem, posição (n − 1) × p, e a linha entre os dois vizinhos. No painel: src/lib/medidas.ts, com a mesma assinatura. */
export const quantil = (o, p) => { const i = (o.length - 1) * p, a = Math.floor(i); return o[a] + ((o[a + 1] ?? o[a]) - o[a]) * (i - a); };
/** Com menos de dez casos não há p90 nem p99. */
export function medidas(valores) { const o = ordena(valores), dez = o.length >= 10; return { n: o.length, mediana: o.length ? quantil(o, 0.5) : 0, p90: dez ? quantil(o, 0.9) : null, p99: dez ? quantil(o, 0.99) : null, maior: o.length ? o[o.length - 1] : null }; }
const PILHA = ["concluida", "andamento", "esperando", "planejada"];
const estadoEm = (p, x) => p.find(([a, b]) => x >= a && (b === null || x < b))?.[2] ?? null, pedida = (p) => p?.[0]?.[0] ?? null;
/** 1. Quantas histórias em cada situação, em 97 instantes iguais do primeiro pedido até agora, e no fim de cada dia (a tabela). */
export function porSituacao(historias, passagens, agora) {
  const ps = historias.map((h) => passagens[h.numero] ?? []).filter((p) => p.length), inicio = Math.min(...ps.map(pedida)), em = (x) => { const r = { concluida: 0, andamento: 0, esperando: 0, planejada: 0 }; for (const p of ps) { const s = estadoEm(p, x); if (s in r) r[s]++; } return r; };
  if (!ps.length) return { inicio: null, amostras: [], dias: [] };
  const amostras = Array.from({ length: 97 }, (_, k) => em(k === 96 ? agora : inicio + ((agora - inicio) * k) / 96)), dias = [{ dia: null, ...em(agora) }];
  for (let f = meiaNoite(agora); f > inicio; f -= DIA) dias.push({ dia: chaveDoDia(f - 1), ...em(f - 1) });
  return { inicio, amostras, dias };
}
/** 2. Histórias e pontos entregues em cada um dos últimos 31 dias (menos, se o primeiro pedido é mais novo). As medidas não contam hoje. */
export function porDia(historias, passagens, agora) {
  const pedidos = historias.map((h) => pedida(passagens[h.numero])).filter((x) => x !== null); if (!pedidos.length) return { dias: [], medidas: medidas([]) };
  const hoje = meiaNoite(agora), ini = Math.max(meiaNoite(Math.min(...pedidos)), hoje - 30 * DIA), dias = [];
  for (let a = ini; a <= hoje; a += DIA) { const l = historias.filter((h) => h.coluna === "concluida" && Date.parse(h.terminadaEm) >= a && Date.parse(h.terminadaEm) < a + DIA); dias.push({ dia: chaveDoDia(a), historias: l.length, pontos: l.reduce((s, h) => s + (h.pontos?.valor ?? 0), 0) }); }
  return { dias, medidas: medidas((dias.length > 1 ? dias.slice(0, -1) : dias).map((d) => d.historias)) };
}
/** 3. Mediana do custo das prontas de cada tamanho; tamanho sem nenhuma com custo não aparece. */
export const porTamanho = (historias, custos) => [1, 2, 3, 5, 8, 13, 21].flatMap((pontos) => { const v = historias.filter((h) => h.coluna === "concluida" && h.pontos?.valor === pontos && custos[h.numero] > 0).map((h) => custos[h.numero]); return v.length ? [{ pontos, ...medidas(v) }] : []; });
/** 4. Do pedido ao fim, com as esperas: quantas, mediana, p90, p99, o maior e as três faixas (até 1 h, até 1 dia, mais). */
export function doPedidoAoFim(historias, passagens) {
  const v = historias.filter((h) => h.coluna === "concluida" && pedida(passagens[h.numero]) !== null).map((h) => Date.parse(h.terminadaEm) - pedida(passagens[h.numero])).filter((x) => x >= 0);
  return v.length ? { ...medidas(v), faixas: [v.filter((x) => x <= 36e5).length, v.filter((x) => x > 36e5 && x <= DIA).length, v.filter((x) => x > DIA).length] } : null;
}
/** 5. As abertas por idade, desde o pedido (até 1, 3 e 7 dias, e mais), e as cinco mais antigas. */
export function abertas(historias, passagens, agora) {
  const v = historias.filter((h) => h.coluna !== "concluida" && pedida(passagens[h.numero]) !== null).map((h) => ({ numero: h.numero, idade: agora - pedida(passagens[h.numero]) })), ate = [1, 3, 7, Infinity];
  return { n: v.length, faixas: ate.map((f, k) => v.filter((x) => x.idade / DIA <= f && (!k || x.idade / DIA > ate[k - 1])).length), velhas: [...v].sort((a, b) => b.idade - a.idade || a.numero - b.numero).slice(0, 5) };
}
/** 6. Os oito épicos com mais pontos abertos. */
export const oQueFalta = (historias, epicos) => epicos.map((e) => { const l = historias.filter((h) => h.epico === e.chave), soma = (x) => x.reduce((s, h) => s + (h.pontos?.valor ?? 0), 0), total = soma(l); return { epico: e.chave, total, falta: total - soma(l.filter((h) => h.coluna === "concluida")) }; }).filter((x) => x.falta > 0).sort((a, b) => b.falta - a.falta || a.epico.slice(3) - b.epico.slice(3)).slice(0, 8);
/** O passo da grade: 1, 2, 5 ou 10 vezes a potência de dez, com no máximo `n` linhas; o topo é o primeiro múltiplo que cobre o maior. */
export function grade(max, n) { const b = Math.max(max, 1) / n, e = 10 ** Math.floor(Math.log10(b)), passo = Math.max(1, [1, 2, 5, 10].map((x) => x * e).find((x) => x >= b)); return { passo, topo: Math.max(passo, Math.ceil(max / passo) * passo) }; }
