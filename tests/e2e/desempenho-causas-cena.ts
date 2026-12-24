// F58 desempenho-causas: resposta inventada de /api/desempenho (turma da Horta e da Padaria). Nenhum dado é real.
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
const licao = (causa: string, texto: string, onde: string, desde: string, antesMin: number | null, depoisMin: number | null) => ({ causa, licao: texto, onde, desde, tarefa: 312, antesMin, depoisMin });

export const resposta = {
  // a causa do cartão não é a primeira da tabela: o cartão tem de abrir a dele
  numeros: { comparadas: 4, dentro: 0, minutosAcima: 286, causa: "escopo", base: "antes" },
  tarefas: TAREFAS,
  causas: [
    { causa: "vaga", tarefas: [312, 305, 309], minutos: 127, parte: 127 / 286 },
    { causa: "escopo", tarefas: [298], minutos: 88, parte: 88 / 286 },
    { causa: "testes", tarefas: [305, 312], minutos: 58, parte: 58 / 286 },
  ],
  licoes: [
    licao("vaga", "Mudança só de texto roda só o teste do arquivo.", "factory", "2026-12-20T15:00:00.000Z", 42, 15),
    licao("testes", "Conferência não roda de novo se nenhum arquivo mudou.", "folha.py", "2026-12-18T15:00:00.000Z", 31, null),
    licao("escopo", "Parte que nasce no meio vira tarefa nova.", "factory", "2026-12-16T15:00:00.000Z", null, 21),
    licao("juiz", "Tarefa sem risco segue sem JUIZ.", "folha.py", "2026-12-14T15:00:00.000Z", 12, 12),
  ],
  avisos: [],
};
export const VAZIA = { numeros: { comparadas: 0, dentro: 0, minutosAcima: 0, causa: null, base: "depois" }, tarefas: [], causas: [], licoes: [], avisos: [] };

/** Só a tarefa `n` na resposta, para quem chega pela página dela. */
export const soDaTarefa = (n: number) => ({ ...VAZIA, tarefas: [{ ...TAREFAS[0]!, tarefa: n }] });

/** Serve a resposta inventada; `corpo` pode ser trocado antes de um `reload`. */
export async function cena(page: Page, inicial: object = resposta) {
  const c = { corpo: inicial };
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: c.corpo }));
  return c;
}
