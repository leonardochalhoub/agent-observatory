// Tarefa 415: a apresentação da análise de esperas. Funções puras sobre o que `/api/tarefas/<n>/esperas` devolve;
// nenhuma refaz a conta de `server/esperas.ts`.
import type { Motivo } from "@/server/esperas";

/** Os motivos que são trabalho. */
const TRABALHO: Motivo[] = ["agente", "conversa-com-bot"];

/** As mesmas frases e a mesma ordem de desempate de `server/esperas.ts` (o teste confere uma contra a outra). */
const FRASES = [
  ["pessoa", "Responda mais cedo ou junte as perguntas: a espera pela sua resposta tomou {tempo}."],
  ["pausa", "Retome ou cancele a tarefa pausada: a pausa pedida tomou {tempo}."],
  ["outra-tarefa", "Faça antes a tarefa {tarefa} ou separe a parte que não depende dela: a espera por ela tomou {tempo}."],
  ["vaga", "Rode menos ao mesmo tempo ou abra mais vagas: a espera por vaga tomou {tempo}."],
] as const;

/** A sugestão guardada, a partir do tempo dela (`melhoriaMs`): o primeiro motivo da ordem que tem esse tempo. */
export function sugestao(porMotivo: Record<Motivo, number>, melhoriaMs: number | null) {
  const achada = melhoriaMs === null ? undefined : FRASES.find(([motivo]) => porMotivo[motivo] === melhoriaMs);
  return achada ? { motivo: achada[0], frase: achada[1] } : null;
}

/** Os motivos com tempo, do maior para o menor; motivo sem trecho fica fora. */
export function porTamanho(porMotivo: Record<Motivo, number>): [Motivo, number][] {
  return (Object.entries(porMotivo) as [Motivo, number][]).filter(([, ms]) => ms > 0).sort((a, b) => b[1] - a[1]);
}

/**
 * Os motivos com tempo em Espera e Trabalho. O tempo sem motivo não é nenhum dos dois (ninguém sabe se foi espera):
 * fica num grupo sem nome, antes dos outros se é o maior de todos e depois deles se não é.
 */
export function grupos(porMotivo: Record<Motivo, number>): { grupo: "Espera" | "Trabalho" | null; linhas: [Motivo, number][] }[] {
  const todos = porTamanho(porMotivo);
  const semMotivo = { grupo: null, linhas: todos.filter(([m]) => m === "sem-motivo") };
  const outros = [
    { grupo: "Espera" as const, linhas: todos.filter(([m]) => m !== "sem-motivo" && !TRABALHO.includes(m)) },
    { grupo: "Trabalho" as const, linhas: todos.filter(([m]) => TRABALHO.includes(m)) },
  ];
  return (todos[0]?.[0] === "sem-motivo" ? [semMotivo, ...outros] : [...outros, semMotivo]).filter((g) => g.linhas.length > 0);
}

/** A parte do total em percentual inteiro; fração abaixo de 1% é "<1%". */
export function parte(ms: number, total: number): string {
  const pct = total > 0 ? (ms * 100) / total : 0;
  return pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`;
}

/** Um pedaço da faixa; `de` e `ate` são instantes em ms, `indices` apontam os trechos recebidos. */
export interface Pedaco {
  de: number;
  ate: number;
  motivo: Motivo | "misto";
  indices: number[];
}

/**
 * A faixa de `de` a `ate` em `colunas` pixels, em escala linear. A coluna onde há um trecho menor que um pixel junto de
 * outro motivo é um intervalo misto (vizinhas se juntam); o resto é desenhado no tamanho exato, sem alargar nada.
 */
export function faixa(trechos: { inicio: string; fim: string; motivo: Motivo }[], de: number, ate: number, colunas: number): Pedaco[] {
  const porPixel = (ate - de) / Math.max(1, colunas);
  const visiveis = trechos.flatMap((t, i) => {
    const a = Math.max(de, Date.parse(t.inicio));
    const b = Math.min(ate, Date.parse(t.fim));
    return b > a ? [{ de: a, ate: b, motivo: t.motivo, i }] : [];
  });
  const porColuna = new Map<number, typeof visiveis>();
  for (const v of visiveis)
    for (let c = Math.floor((v.de - de) / porPixel); c < Math.ceil((v.ate - de) / porPixel); c++) porColuna.set(c, [...(porColuna.get(c) ?? []), v]);
  const mistos: Pedaco[] = [];
  for (const [c, dentro] of [...porColuna].sort((a, b) => a[0] - b[0])) {
    if (!dentro.some((v) => v.ate - v.de < porPixel) || new Set(dentro.map((v) => v.motivo)).size < 2) continue;
    const coluna = { de: de + c * porPixel, ate: Math.min(ate, de + (c + 1) * porPixel) };
    const antes = mistos.at(-1);
    if (antes && coluna.de - antes.ate < porPixel / 2) {
      antes.ate = coluna.ate;
      antes.indices = [...new Set([...antes.indices, ...dentro.map((v) => v.i)])];
    } else mistos.push({ ...coluna, motivo: "misto", indices: dentro.map((v) => v.i) });
  }
  // de cada trecho sobra o que está fora das colunas mistas
  const resto = visiveis.flatMap((v) => {
    const pedacos: Pedaco[] = [];
    let inicio = v.de;
    for (const m of mistos) {
      if (m.ate <= inicio || m.de >= v.ate) continue;
      if (m.de > inicio) pedacos.push({ de: inicio, ate: m.de, motivo: v.motivo, indices: [v.i] });
      inicio = m.ate;
    }
    if (v.ate - inicio > 0.5) pedacos.push({ de: inicio, ate: v.ate, motivo: v.motivo, indices: [v.i] });
    return pedacos;
  });
  return [...resto, ...mistos].sort((a, b) => a.de - b.de);
}
