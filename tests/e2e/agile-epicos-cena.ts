// F72 agile-epicos: resposta inventada de `GET /api/agile` (formato B do anexo). Nenhum nome, tarefa, bot ou texto é real.
// Agora de referência: 2026-12-24 12:00 em São Paulo (15:00Z). Todo número de cá tem a conta ao lado, nos testes.

export interface Pontos {
  valor: number;
  origem: "medido" | "estimado";
  porque: string | null;
  etapas: { xs: number; s: number; minutos: number } | null;
}
export interface Historia {
  numero: number;
  chave: string;
  titulo: string;
  epico: string | null;
  factory: string;
  coluna: "planejada" | "andamento" | "esperando" | "erro" | "concluida" | null;
  esperaVoce: boolean;
  bot: string;
  pontos: Pontos | null;
  comentarios: number;
  comecouEm: string | null;
  mexidaEm: string | null;
  terminadaEm: string | null;
}
export interface Epico {
  chave: string;
  factory: string;
  nome: string;
  objetivo: string;
  cor: "terracota" | "petroleo" | "ocre" | "ameixa" | "oliva" | "ardosia" | "rosa" | "pedra";
}
export interface Agile {
  factories: { id: string; nome: string; sigla: string }[];
  epicos: Epico[];
  historias: Historia[];
  avisos: ({ tipo: "sem-registro" } | { tipo: "linha-ilegivel"; n: number })[];
}

const pt = (valor: number, origem: "medido" | "estimado", porque = "uma tela com regra", etapas: Pontos["etapas"] = null): Pontos => ({ valor, origem, porque, etapas });

/** Seis factories inventadas e "Sem factory" no fim. Ordem das histórias: a de D8 (Padaria 6, Correio 2, Horta 2, Oficina 2, Ateliê 1, Biblioteca 1). */
export const FACTORIES: Agile["factories"] = [
  { id: "padaria", nome: "Padaria", sigla: "PAD" },
  { id: "horta", nome: "Horta", sigla: "HOR" },
  { id: "oficina", nome: "Oficina", sigla: "OFI" },
  { id: "biblioteca", nome: "Biblioteca", sigla: "BIB" },
  { id: "correio", nome: "Correio", sigla: "COR" },
  { id: "atelie", nome: "Ateliê", sigla: "ATE" },
  { id: "sem-factory", nome: "Sem factory", sigla: "AVU" },
];

export const EPICOS: Epico[] = [
  { chave: "EP-1", factory: "padaria", nome: "Pão quente na hora certa", objetivo: "O forno avisa quando a fornada sai.", cor: "terracota" },
  { chave: "EP-2", factory: "padaria", nome: "Estoque sem pressa", objetivo: "Conta o que falta antes de faltar.", cor: "ocre" },
  { chave: "EP-3", factory: "horta", nome: "Rega por horário", objetivo: "A rega segue a previsão do dia.", cor: "oliva" },
  { chave: "EP-4", factory: "oficina", nome: "Ferramenta na mão", objetivo: "Cada peça tem dono e prazo.", cor: "ardosia" },
  { chave: "EP-5", factory: "biblioteca", nome: "Empréstimo com aviso", objetivo: "O prazo aparece antes de vencer.", cor: "ameixa" },
  { chave: "EP-6", factory: "correio", nome: "Entrega sem susto", objetivo: "Cada pacote tem um acompanhamento.", cor: "petroleo" },
  { chave: "EP-7", factory: "atelie", nome: "Vitrine de outono", objetivo: "A vitrine muda a cada estação.", cor: "rosa" },
];

const h = (numero: number, chave: string, titulo: string, epico: string | null, factory: string, coluna: Historia["coluna"], bot: string, pontos: Pontos | null, comentarios: number, comecouEm: string | null, mexidaEm: string | null, terminadaEm: string | null = null, esperaVoce = false): Historia =>
  ({ numero, chave, titulo, epico, factory, coluna, esperaVoce, bot, pontos, comentarios, comecouEm, mexidaEm, terminadaEm });

/**
 * Contas da cena (sem canceladas; cada história conta uma vez):
 * - 15 contam: Padaria 6, Correio 2, Horta 2, Oficina 2, Ateliê 1, Biblioteca 1, Sem factory 1. Prontas: 3 (PAD-13, HOR-21, COR-51) = 20%.
 * - Pontos: 59 no total (Padaria 19, Correio 11, Horta 13, Oficina 2, Ateliê 13, Biblioteca 1, Sem factory 0); prontos 16 (3 + 8 + 5) = 27%.
 * - Sem pontos: 3 (PAD-15, OFI-32, SEM-70).
 * - Canceladas: 2 (PAD-19 e PAD-20, as duas do EP-1).
 * - Por situação (quem conta): concluída 3, em andamento 3 (PAD-12, HOR-22, COR-52), planejada 4 (PAD-14, OFI-32, ATE-61, SEM-70),
 *   esperando 4 (PAD-15, PAD-16, OFI-31, BIB-41; destas, 2 esperam você: PAD-16 e BIB-41), com erro 1 (PAD-17). 3+3+4+4+1 = 15.
 */
export const HISTORIAS: Historia[] = [
  h(12, "PAD-12", "Avisar quando a fornada sair", "EP-1", "padaria", "andamento", "Mestre Padeiro", pt(8, "medido", "trabalho medido até agora", { xs: 1, s: 3, minutos: 40 }), 4, "2026-12-23T09:00:00-03:00", "2026-12-24T11:22:00-03:00"),
  h(13, "PAD-13", "Aquecer a forma na véspera", "EP-1", "padaria", "concluida", "Mestre Padeiro", pt(3, "medido", "trabalho medido", { xs: 2, s: 1, minutos: 55 }), 0, "2026-12-18T10:00:00-03:00", "2026-12-20T16:30:00-03:00", "2026-12-20T16:30:00-03:00"),
  h(14, "PAD-14", "Trocar a etiqueta do pão de centeio", "EP-1", "padaria", "planejada", "Aprendiz", pt(2, "estimado", "um texto e um arquivo"), 1, null, "2026-12-22T09:00:00-03:00"),
  h(19, "PAD-19", "Desligar o forno velho", "EP-1", "padaria", null, "Mestre Padeiro", null, 0, null, "2026-12-10T08:00:00-03:00"),
  h(20, "PAD-20", "Trocar o fornecedor de sal", "EP-1", "padaria", null, "Caixa", null, 2, null, "2026-12-11T08:00:00-03:00"),
  h(15, "PAD-15", "Contar as bandejas do dia", "EP-2", "padaria", "esperando", "Mestre Padeiro", null, 0, "2026-12-22T08:00:00-03:00", "2026-12-23T18:05:00-03:00"),
  h(16, "PAD-16", "Confirmar a entrega do trigo", "EP-2", "padaria", "esperando", "Caixa", pt(5, "estimado", "duas telas"), 2, "2026-12-21T14:00:00-03:00", "2026-12-24T08:00:00-03:00", null, true),
  h(17, "PAD-17", "Limpar a câmara de fermentação", null, "padaria", "erro", "Zelador", pt(1, "estimado", "uma tarefa curta"), 3, "2026-12-24T09:50:00-03:00", "2026-12-24T10:10:00-03:00"),
  h(21, "HOR-21", "Regar o canteiro da esquina", "EP-3", "horta", "concluida", "Irrigador", pt(5, "medido", "uma tela e uma regra", { xs: 1, s: 2, minutos: 70 }), 1, "2026-12-10T10:00:00-03:00", "2026-12-12T17:00:00-03:00", "2026-12-12T17:00:00-03:00"),
  h(22, "HOR-22", "Trocar a bomba", "EP-3", "horta", "andamento", "Irrigador", pt(8, "estimado", "uma tela com regra e um teste"), 0, "2026-12-23T13:00:00-03:00", "2026-12-24T09:00:00-03:00"),
  h(31, "OFI-31", "Afiar as serras", "EP-4", "oficina", "esperando", "Ferreiro", pt(2, "estimado", "um equipamento"), 0, "2026-12-20T09:00:00-03:00", "2026-12-23T10:00:00-03:00"),
  h(32, "OFI-32", "Organizar o armário de parafusos", "EP-4", "oficina", "planejada", "Ferreiro", null, 0, null, "2026-12-21T09:00:00-03:00"),
  h(41, "BIB-41", "Lembrar o prazo do livro", "EP-5", "biblioteca", "esperando", "Bibliotecário", pt(1, "estimado", "um aviso"), 1, "2026-12-23T16:00:00-03:00", "2026-12-24T07:30:00-03:00", null, true),
  h(51, "COR-51", "Acompanhar a rota da caixa azul", "EP-6", "correio", "concluida", "Carteiro", pt(8, "medido", "uma tela e uma integração", { xs: 2, s: 3, minutos: 45 }), 2, "2026-12-15T09:00:00-03:00", "2026-12-23T15:00:00-03:00", "2026-12-23T15:00:00-03:00"),
  h(52, "COR-52", "Conferir o cartão da caixa", "EP-6", "correio", "andamento", "Carteiro", pt(3, "estimado", "uma tela"), 0, "2026-12-24T10:00:00-03:00", "2026-12-24T10:40:00-03:00"),
  h(61, "ATE-61", "Escolher o tom da vitrine", "EP-7", "atelie", "planejada", "Desenhista", pt(13, "estimado", "muitas telas"), 0, null, "2026-12-19T09:00:00-03:00"),
  h(70, "SEM-70", "Lembrar do aniversário do forno", null, "sem-factory", "planejada", "Aprendiz", null, 0, null, "2026-12-01T09:00:00-03:00"),
];

/** A resposta do dia da cena. `variante` troca só o que o teste mexe. */
export function resposta(variante: Partial<Agile> = {}): Agile {
  return { factories: FACTORIES, epicos: EPICOS, historias: HISTORIAS, avisos: [], ...variante };
}

/** Sem o registro: todas as tarefas sem épico, com o aviso (A-7). */
export const SEM_REGISTRO: Agile = {
  factories: FACTORIES,
  epicos: [],
  historias: HISTORIAS.map((x) => ({ ...x, epico: null })),
  avisos: [{ tipo: "sem-registro" }],
};

/** Uma linha estragada no registro: o resto continua e o aviso diz 2 (A-7). */
export const LINHA_RUIM: Agile = resposta({ avisos: [{ tipo: "linha-ilegivel", n: 2 }] });
