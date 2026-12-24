// F58 desempenho-tela: resposta inventada de `/api/desempenho` (Factory Horta e Padaria). Nenhum texto é real.
import type { Causa, Desempenho, Linha } from "../../src/server/desempenho";

export const LONGO = "Pagamento por Pix com código que expira, aviso quinze minutos antes e recibo enviado por e-mail e pelo aplicativo de mensagens da loja";
const causa = (c: Causa, minutos: number, origem: "medida" | "anotada" = "medida") => ({
  causa: c, minutos, origem, de: origem === "medida" ? "2026-12-22T17:10:00.000Z" : null, ate: origem === "medida" ? "2026-12-22T18:28:00.000Z" : null,
});

function linha(tarefa: number, titulo: string, previstoMin: number | null, realMin: number, resultado: Linha["resultado"], resto: Partial<Linha> = {}): Linha {
  return {
    tarefa, titulo, factory: tarefa % 2 ? "padaria" : "horta", factoryNome: null, retomada: null, aberta: false,
    pontos: previstoMin === null ? null : 3, razao: previstoMin === null ? null : "uma tela e uma consulta", parecidas: [],
    previstoMin, tetoMin: previstoMin === null ? null : previstoMin * 2, quando: previstoMin === null ? null : "antes", revisoes: [],
    inicio: "2026-12-22T17:02:00.000Z", fim: "2026-12-22T19:06:00.000Z", relogioMin: realMin, realMin,
    vezes: previstoMin === null ? null : Math.round((realMin * 10) / previstoMin) / 10, resultado,
    partes: { escrevendo: 4, conferindo: 18, esperando: 0, preparando: 9, parada: Math.max(realMin - 31, 0) }, paradaMin: Math.max(realMin - 31, 0),
    testes: { minutos: 0, vezes: 0 }, juizes: 0, causas: [], semExplicacaoMin: resultado === "passou" || resultado === "muito-acima" ? 0 : null,
    licao: { estado: "nao-precisa", frase: null, onde: null, motivo: null },
    ...resto,
  };
}

/** Fora de ordem de propósito: quem ordena é a tela. */
export const TAREFAS: Linha[] = [
  linha(270, "Trocar a foto da capa", null, 40, null, { partes: { escrevendo: 10, conferindo: 20, esperando: null, preparando: 10, parada: 0 }, paradaMin: 0 }),
  linha(290, "Página do produto com fotos e prazo", 240, 225, "dentro"),
  linha(312, "Trocar o texto do botão de compra", 5, 124, "muito-acima", {
    pontos: 1, razao: "um texto, um arquivo", parecidas: [{ tarefa: 268, pontos: 1 }, { tarefa: 254, pontos: 2 }],
    partes: { escrevendo: 4, conferindo: 18, esperando: 0, preparando: 9, parada: 93 }, paradaMin: 93, testes: { minutos: 12, vezes: 3 }, juizes: 1,
    causas: [causa("ferramenta", 5), causa("vaga", 78), causa("parada", 15), causa("juiz", 6), causa("testes", 12)], semExplicacaoMin: 3,
    licao: { estado: "escrita", frase: "Mudança só de texto roda só o teste do arquivo.", onde: "factory", motivo: null },
  }),
  linha(280, "Corrigir o rodapé", 60, 20, "abaixo"),
  linha(305, "Lista de pedidos mostra quem está entregando", 45, 214, "muito-acima", {
    causas: [causa("vaga", 34), causa("parada", 15), causa("testes", 46), causa("preparo", 74)], testes: { minutos: 46, vezes: 4 },
    licao: { estado: "falta", frase: null, onde: null, motivo: null },
  }),
  linha(298, "Aviso de estoque baixo chega no celular", 90, 251, "muito-acima", {
    causas: [causa("parada", 26), causa("codigo", 47), causa("escopo", 88, "anotada")],
    licao: { estado: "escrita", frase: "Parte que nasce no meio vira tarefa nova.", onde: "factory", motivo: null },
  }),
  linha(316, "Mapa com a rota do entregador", 90, 205, null, { aberta: true, fim: null, vezes: null }),
  linha(301, "Relatório da semana em PDF", 90, 148, "passou", { quando: "depois", causas: [causa("codigo", 32), causa("parada", 26)] }),
  linha(309, "Endereço completa sozinho pelo CEP", 45, 81, "passou", { causas: [causa("vaga", 15), causa("testes", 21)] }),
  linha(307, "Busca encontra palavra sem acento", 45, 52, "dentro"),
  linha(311, "Corrigir a cor do preço riscado", 15, 19, "dentro"),
  linha(268, LONGO, 30, 33, "dentro"),
  linha(266, "Filtro por data nos pedidos", 25, 28, "dentro"),
  linha(264, "Ordenar produtos por nome", 20, 21, "dentro"),
];

/** F73: o ciclo e o pedido à entrega zerados, só para o tipo; a tela de Lições é da folha 2. */
export const CICLO_VAZIO: Desempenho["ciclo"] = {
  erro: { passaram: 0, de: 0, minutos: 0, passada: null },
  licoes: { escritas: 0, naSemana: 0, faltam: 0 },
  travas: { n: 0, soTexto: 0 },
  ganho: { ajudaram: 0, voltaram: 0, cedo: 0 },
};

/** A cena antiga: 4 de 11 passaram, 485 min a mais, nenhuma lição escrita e uma tarefa sem lição (folha 2). */
const CICLO_TELA: Desempenho["ciclo"] = {
  erro: { passaram: 4, de: 11, minutos: 485, passada: null },
  licoes: { escritas: 0, naSemana: 0, faltam: 1 },
  travas: { n: 0, soTexto: 0 },
  ganho: { ajudaram: 0, voltaram: 0, cedo: 0 },
};

export const RESPOSTA: Desempenho = {
  numeros: { comparadas: 11, dentro: 6, minutosAcima: 485, causa: "vaga", base: "antes" },
  tarefas: TAREFAS, causas: [], licoes: [], avisos: [],
  ciclo: CICLO_TELA, pedidoEntrega: { atual: null, passada: null },
};

/** A ordem de chegada da tela: muito acima, em andamento, passou, dentro, abaixo, sem estimativa. */
export const ORDEM = [305, 298, 312, 316, 301, 309, 307, 311, 268, 266, 264, 290, 280, 270];

/** Horas acima sem causa, nenhuma muito acima e estimativa sem "quando". */
export const SEM_CAUSA: Desempenho = {
  numeros: { comparadas: 1, dentro: 0, minutosAcima: 36, causa: null, base: "depois" },
  tarefas: [linha(309, "Endereço completa sozinho pelo CEP", 45, 81, "passou", { quando: null, semExplicacaoMin: 36 })],
  causas: [], licoes: [], avisos: [],
  ciclo: CICLO_VAZIO, pedidoEntrega: { atual: null, passada: null },
};
