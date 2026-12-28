// F73 aprendeu-tela: resposta inventada de `/api/desempenho` com os campos novos do anexo A. Nenhum texto é real.
// As 13 lições cobrem as quatro leituras; a causa "ferramenta" não tem lição; a tarefa 298 tem parte sem explicação.
// As contas das lições usam seis meses; a lista de tarefas é só o período (15 comparadas). Tipos: os da produção.
import type { Causa, Desempenho, Linha, LinhaCausa, LinhaLicao } from "../../src/server/desempenho";
import type { Forma, Leitura, Lado } from "../../src/server/aprendeu";

/** Os tipos são os da produção (folha 1): a cena não tem formato próprio. */
export type LicaoAprendida = LinhaLicao;
export type CausaAprendida = LinhaCausa;
export type DesempenhoAprendeu = Desempenho;

const partes = { escrevendo: 4, conferindo: 18, esperando: 0, preparando: 9, parada: 0 };

/** `causas`: [causa, minutos] na ordem da tela; `sem`: minutos sem explicação. */
function linha(
  tarefa: number, titulo: string, factory: string, previstoMin: number, realMin: number, resultado: Linha["resultado"],
  inicio: string, causas: [Causa, number][], sem: number | null, licao: Linha["licao"],
): Linha {
  const fim = new Date(Date.parse(inicio) + realMin * 60_000).toISOString();
  return {
    tarefa, titulo, factory, factoryNome: null, retomada: null, aberta: false,
    pontos: 3, razao: "uma tela e uma consulta", parecidas: [], previstoMin, tetoMin: previstoMin * 2, quando: "antes", revisoes: [],
    inicio, fim, relogioMin: realMin, realMin, vezes: Math.round((realMin * 10) / previstoMin) / 10, resultado,
    partes: { ...partes, parada: Math.max(realMin - 31, 0) }, paradaMin: Math.max(realMin - 31, 0),
    testes: { minutos: 0, vezes: 0 }, juizes: 0,
    causas: causas.map(([causa, minutos]) => ({ causa, minutos, de: null, ate: null, origem: "anotada" })),
    semExplicacaoMin: sem,
    licao,
  };
}
const SEM = { estado: "nao-precisa", frase: null, onde: null, motivo: null } as const;
const FALTA = { estado: "falta", frase: null, onde: null, motivo: null } as const;

/** Quinze comparadas do período: sete passaram do previsto (453 min a mais), seis dentro, duas abaixo. */
export const TAREFAS: Linha[] = [
  linha(301, "Relatório da semana em PDF", "horta", 90, 120, "passou", "2026-12-15T13:00:00.000Z", [["codigo", 18], ["parada", 12]], 0, FALTA),
  linha(305, "Lista de pedidos mostra quem está entregando", "padaria", 45, 125, "muito-acima", "2026-12-11T13:00:00.000Z", [["testes", 46], ["vaga", 34]], 0, FALTA),
  linha(312, "Trocar o texto do botão de compra", "padaria", 5, 98, "muito-acima", "2026-12-17T13:00:00.000Z", [["vaga", 78], ["testes", 12], ["ferramenta", 3]], 0,
    { estado: "escrita", frase: "Mudança só de texto roda só o teste do arquivo.", onde: "factory", motivo: null }),
  linha(298, "Aviso de estoque baixo chega no celular", "horta", 90, 188, "muito-acima", "2026-12-11T13:00:00.000Z", [["parada", 26], ["preparo", 60]], 12, SEM),
  linha(309, "Endereço completa sozinho pelo CEP", "padaria", 45, 66, "passou", "2026-12-18T13:00:00.000Z", [["vaga", 12], ["juiz", 6]], 3, SEM),
  linha(320, "Pagamento por Pix com código que expira", "horta", 60, 131, "muito-acima", "2026-12-19T13:00:00.000Z", [["preparo", 40], ["codigo", 31]], 0, SEM),
  linha(316, "Mapa com a rota do entregador", "horta", 90, 150, "muito-acima", "2026-12-14T13:00:00.000Z", [["escopo", 60]], 0, SEM),
  linha(307, "Busca encontra palavra sem acento", "padaria", 45, 40, "dentro", "2026-12-06T13:00:00.000Z", [], null, SEM),
  linha(311, "Corrigir a cor do preço riscado", "horta", 15, 14, "dentro", "2026-12-07T13:00:00.000Z", [], null, SEM),
  linha(268, "Filtro por data nos pedidos", "padaria", 30, 33, "dentro", "2026-12-08T13:00:00.000Z", [], null, SEM),
  linha(266, "Ordenar produtos por nome", "horta", 25, 25, "dentro", "2026-12-09T13:00:00.000Z", [], null, SEM),
  linha(264, "Cupom aceita letras minúsculas", "padaria", 20, 21, "dentro", "2026-12-10T13:00:00.000Z", [], null, SEM),
  linha(292, "Ficha do cliente com histórico", "horta", 40, 38, "dentro", "2026-12-12T13:00:00.000Z", [], null, SEM),
  linha(280, "Corrigir o rodapé", "padaria", 60, 20, "abaixo", "2026-12-16T13:00:00.000Z", [], null, SEM),
  linha(287, "Exportar pedidos para planilha", "horta", 120, 70, "abaixo", "2026-12-20T13:00:00.000Z", [], null, FALTA),
];

/** Lista de tarefa para a lição: título e fim vêm da própria linha. */
const volta = (tarefa: number, minutos: number) => {
  const l = TAREFAS.find((t) => t.tarefa === tarefa)!;
  return { tarefa, titulo: l.titulo, minutos, fim: l.fim! };
};

const lic = (
  causa: Causa, licao: string, onde: string, desde: string, tarefa: number, forma: Forma, leitura: Leitura,
  antes: Lado, depois: Lado, voltouEm: LicaoAprendida["voltouEm"] = [],
): LicaoAprendida => ({ causa, licao, onde, desde, tarefa, forma, leitura, antes, depois, voltouEm, antesMin: antes.minutos, depoisMin: depois.minutos });

/** 13 lições: voltou 5, cedo 4, nao-voltou 3, ajudou 1. Fora de ordem de propósito: quem ordena é a tela. */
export const LICOES: LicaoAprendida[] = [
  lic("vaga", "Mudança só de texto roda só o teste do arquivo.", "factory", "2026-12-03T15:00:00.000Z", 312, "regra", "voltou",
    { com: 6, de: 15, minutos: 14.2 }, { com: 2, de: 9, minutos: 21.0 }, [volta(305, 34), volta(309, 12)]),
  lic("vaga", "Conferir a vaga antes de começar a tela.", "factory", "2026-12-22T13:00:00.000Z", 262, "texto", "cedo",
    { com: 2, de: 11, minutos: 17.0 }, { com: 0, de: 4, minutos: 2.0 }),
  lic("testes", "Conferência não roda de novo se nenhum arquivo mudou.", "folha.py", "2026-11-20T15:00:00.000Z", 261, "trava", "nao-voltou",
    { com: 3, de: 18, minutos: 13.5 }, { com: 0, de: 17, minutos: 3.5 }),
  lic("testes", "Rodar o teste do módulo antes do e2e.", "factory", "2026-12-08T15:00:00.000Z", 260, "receita", "ajudou",
    { com: 9, de: 16, minutos: 22.0 }, { com: 1, de: 16, minutos: 6.5 }, [volta(305, 46)]),
  lic("escopo", "Parte que nasce no meio vira tarefa nova.", "factory", "2026-12-13T15:00:00.000Z", 259, "regra", "voltou",
    { com: 3, de: 10, minutos: 31.0 }, { com: 1, de: 6, minutos: 12.0 }, [volta(316, 60)]),
  lic("juiz", "Tarefa sem risco segue sem JUIZ.", "folha.py", "2026-12-21T15:00:00.000Z", 258, "texto", "cedo",
    { com: 1, de: 12, minutos: 12.0 }, { com: 0, de: 2, minutos: 3.0 }),
  lic("preparo", "Preparar o ambiente uma vez por lote.", "factory", "2026-12-10T15:00:00.000Z", 257, "receita", "voltou",
    { com: 7, de: 20, minutos: 24.0 }, { com: 2, de: 14, minutos: 15.5 }, [volta(298, 60), volta(320, 40)]),
  lic("preparo", "Cache do preparo fica na pasta da factory.", "factory", "2026-12-16T15:00:00.000Z", 256, "receita", "voltou",
    { com: 5, de: 12, minutos: 19.0 }, { com: 1, de: 9, minutos: 9.0 }, [volta(320, 40)]),
  lic("preparo", "Preparo sem mudança de dependência é pulado.", "folha.py", "2026-12-23T15:00:00.000Z", 255, "texto", "cedo",
    { com: 4, de: 13, minutos: 16.0 }, { com: 0, de: 1, minutos: 4.0 }),
  lic("codigo", "Trecho repetido vai para um módulo só.", "factory", "2026-11-02T15:00:00.000Z", 254, "trava", "nao-voltou",
    { com: 2, de: 9, minutos: 9.0 }, { com: 0, de: 18, minutos: 2.0 }),
  lic("pressa", "Pedido urgente não pula o teste de tela.", "factory", "2026-12-22T15:00:00.000Z", 253, "texto", "cedo",
    { com: 1, de: 8, minutos: 6.0 }, { com: 0, de: 3, minutos: 1.0 }),
  lic("parada", "Espera de vaga aparece no início da tarefa.", "factory", "2026-12-04T15:00:00.000Z", 252, "trava", "voltou",
    { com: 6, de: 14, minutos: 35.0 }, { com: 2, de: 10, minutos: 22.5 }, [volta(298, 26), volta(301, 12)]),
  lic("partes", "Tarefa grande é dividida antes de começar.", "factory", "2026-11-18T15:00:00.000Z", 251, "texto", "nao-voltou",
    { com: 2, de: 16, minutos: 11.0 }, { com: 0, de: 15, minutos: 3.0 }),
];

/** Uma linha por causa do período; a lição mostrada é a de pior leitura (voltou, cedo, nao-voltou, ajudou; empate: mais tarefas depois). */
const pct = (com: number, de: number) => Math.round((com * 100) / de);
const CAUSA_LICAO = (l: LicaoAprendida): CausaAprendida["licao"] => ({
  leitura: l.leitura, com: l.depois.com, de: l.depois.de, desde: l.desde, antesPct: pct(l.antes.com, l.antes.de), depoisPct: pct(l.depois.com, l.depois.de),
});
const TOTAL_ACIMA = 453;
const causa = (c: Causa, tarefas: number[], minutos: number, licao: CausaAprendida["licao"]): CausaAprendida =>
  ({ causa: c, tarefas, minutos, parte: minutos / TOTAL_ACIMA, licao });

export const CAUSAS: CausaAprendida[] = [
  causa("vaga", [305, 312, 309], 124, CAUSA_LICAO(LICOES[0]!)),
  causa("preparo", [298, 320], 100, CAUSA_LICAO(LICOES[6]!)),
  causa("escopo", [316], 60, CAUSA_LICAO(LICOES[4]!)),
  causa("testes", [305, 312], 58, CAUSA_LICAO(LICOES[2]!)),
  causa("codigo", [301, 320], 49, CAUSA_LICAO(LICOES[9]!)),
  causa("parada", [301, 298], 38, CAUSA_LICAO(LICOES[11]!)),
  causa("juiz", [309], 6, CAUSA_LICAO(LICOES[5]!)),
  causa("ferramenta", [312], 3, null),
];

/** Resposta inteira. "Sem explicação" (15 min: 12 na 298, 3 na 309) é `semExplicacaoMin`; não é uma causa, a tela monta a linha. */
export const RESPOSTA: DesempenhoAprendeu = {
  numeros: { comparadas: 15, dentro: 6, minutosAcima: TOTAL_ACIMA, causa: "vaga", base: "antes" },
  tarefas: TAREFAS,
  causas: CAUSAS,
  licoes: LICOES,
  avisos: [],
  ciclo: {
    erro: { passaram: 7, de: 15, minutos: TOTAL_ACIMA, passada: { passaram: 4, de: 9 } },
    licoes: { escritas: 13, naSemana: 4, faltam: 2 },
    travas: { n: 3, soTexto: 5 },
    ganho: { ajudaram: 1, voltaram: 5, cedo: 4 },
  },
  pedidoEntrega: { atual: 95, passada: 212 },
};

/** Sem nenhuma factory ou sem nada no período: "0 de 0" e a frase de nada passou. */
export const VAZIA: DesempenhoAprendeu = {
  numeros: { comparadas: 0, dentro: 0, minutosAcima: 0, causa: null, base: "depois" },
  tarefas: [], causas: [], licoes: [], avisos: [],
  ciclo: {
    erro: { passaram: 0, de: 0, minutos: 0, passada: null },
    licoes: { escritas: 0, naSemana: 0, faltam: 0 },
    travas: { n: 0, soTexto: 0 },
    ganho: { ajudaram: 0, voltaram: 0, cedo: 0 },
  },
  pedidoEntrega: { atual: null, passada: null },
};
