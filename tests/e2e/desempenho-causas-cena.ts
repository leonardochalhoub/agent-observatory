// F58 desempenho-causas: resposta inventada de /api/desempenho (turma da Horta e da Padaria). Nenhum dado é real.
// F73 aprendeu-causas: ganha `ciclo`, `pedidoEntrega`, a `licao` de cada causa e as lições no formato novo.
import type { Page } from "@playwright/test";

const partes = { escrevendo: 1, conferindo: 1, esperando: 0, preparando: 1, parada: 0 };
const linha = (tarefa: number, titulo: string, previstoMin: number, realMin: number, resultado: string, causas: [string, number][], semExplicacaoMin: number) => ({
  tarefa, titulo, factory: "horta", factoryNome: "Factory Horta", aberta: false, pontos: 3, razao: "uma tela", parecidas: [], previstoMin, tetoMin: previstoMin * 2, quando: "antes", revisoes: [],
  inicio: "2026-12-22T12:00:00.000Z", fim: "2026-12-22T15:00:00.000Z", relogioMin: realMin, realMin, vezes: Math.round((realMin * 10) / previstoMin) / 10, resultado, partes, paradaMin: 0,
  testes: { minutos: 0, vezes: 0 }, juizes: 0, causas: causas.map(([causa, minutos]) => ({ causa, minutos, de: null, ate: null, origem: "anotada" })), semExplicacaoMin,
  licao: { estado: "nao-precisa", frase: null, onde: null, motivo: null },
});

const TITULO_LONGO = "Lista de pedidos mostra quem está entregando, com o horário previsto de cada um e o aviso quando atrasa";
// acima do previsto: 93 + 80 + 15 + 98 = 286 min
const TAREFAS = [
  linha(312, "Trocar o texto do botão de compra", 5, 98, "muito-acima", [["vaga", 78], ["testes", 12]], 3),
  linha(298, "Aviso de estoque baixo chega no celular", 90, 188, "muito-acima", [["escopo", 88]], 10),
  linha(305, TITULO_LONGO, 45, 125, "muito-acima", [["testes", 46], ["vaga", 34]], 0),
  linha(309, "Endereço completa sozinho pelo CEP", 20, 35, "passou", [["vaga", 15]], 0),
];
/** Estimada depois: só entra no sem explicação quando a base é "depois". */
export const ESTIMADA_DEPOIS = { ...linha(320, "Cupom aceita letras minúsculas", 10, 70, "muito-acima", [], 60), quando: "depois" };

/** Lição no formato da folha 1: `licao` da causa, e o fato completo para as Lições. */
const causaLicao = (leitura: string, com: number, de: number, desde: string) => ({ leitura, com, de, desde, antesPct: 0, depoisPct: Math.round((com * 100) / de) });
const licao = (
  causa: string, texto: string, onde: string, desde: string, antesMin: number | null, depoisMin: number | null,
  leitura: string, antes: { com: number; de: number }, depois: { com: number; de: number },
) => ({
  causa, licao: texto, onde, desde, tarefa: 312, antesMin, depoisMin, forma: "texto", leitura,
  antes: { ...antes, minutos: antesMin }, depois: { ...depois, minutos: depoisMin }, voltouEm: [],
});

export const resposta = {
  // a causa do cartão não é a primeira da tabela: o cartão tem de abrir a dele
  numeros: { comparadas: 4, dentro: 0, minutosAcima: 286, causa: "vaga", base: "antes" },
  tarefas: TAREFAS,
  causas: [
    { causa: "vaga", tarefas: [312, 305, 309], minutos: 127, parte: 127 / 286, licao: causaLicao("voltou", 2, 4, "2026-12-20T15:00:00.000Z") },
    { causa: "escopo", tarefas: [298], minutos: 88, parte: 88 / 286, licao: causaLicao("cedo", 0, 1, "2026-12-16T15:00:00.000Z") },
    { causa: "testes", tarefas: [305, 312], minutos: 58, parte: 58 / 286, licao: causaLicao("nao-voltou", 0, 6, "2026-12-18T15:00:00.000Z") },
  ],
  licoes: [
    licao("vaga", "Mudança só de texto roda só o teste do arquivo.", "factory", "2026-12-20T15:00:00.000Z", 42, 15, "voltou", { com: 6, de: 15 }, { com: 2, de: 4 }),
    licao("testes", "Conferência não roda de novo se nenhum arquivo mudou.", "folha.py", "2026-12-18T15:00:00.000Z", 31, null, "nao-voltou", { com: 3, de: 18 }, { com: 0, de: 6 }),
    licao("escopo", "Parte que nasce no meio vira tarefa nova.", "factory", "2026-12-16T15:00:00.000Z", null, 21, "cedo", { com: 0, de: 0 }, { com: 0, de: 1 }),
    licao("juiz", "Tarefa sem risco segue sem JUIZ.", "folha.py", "2026-12-14T15:00:00.000Z", 12, 12, "ajudou", { com: 9, de: 16 }, { com: 1, de: 16 }),
  ],
  avisos: [],
  ciclo: {
    erro: { passaram: 4, de: 4, minutos: 286, passada: null },
    licoes: { escritas: 4, naSemana: 4, faltam: 0 },
    travas: { n: 0, soTexto: 4 },
    ganho: { ajudaram: 1, voltaram: 1, cedo: 1 },
  },
  pedidoEntrega: { atual: null, passada: null },
};
export const VAZIA = {
  numeros: { comparadas: 0, dentro: 0, minutosAcima: 0, causa: null, base: "depois" }, tarefas: [], causas: [], licoes: [], avisos: [],
  ciclo: { erro: { passaram: 0, de: 0, minutos: 0, passada: null }, licoes: { escritas: 0, naSemana: 0, faltam: 0 }, travas: { n: 0, soTexto: 0 }, ganho: { ajudaram: 0, voltaram: 0, cedo: 0 } },
  pedidoEntrega: { atual: null, passada: null },
};

/** Só a tarefa `n` na resposta, para quem chega pela página dela. */
export const soDaTarefa = (n: number) => ({ ...VAZIA, tarefas: [{ ...TAREFAS[0]!, tarefa: n }] });

/** Serve a resposta inventada; `corpo` pode ser trocado antes de um `reload`. */
export async function cena(page: Page, inicial: object = resposta) {
  const c = { corpo: inicial };
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: c.corpo }));
  return c;
}
