// Tarefa 404: texto da aula Factory School, tirado de docs/factory-school.md. Só dados; o português é a chave de `t()`.

/** Uma parte da aula. `id` é a âncora; `titulo` e `frases` são texto em português. */
export type Parte = {
  id: string;
  titulo: string;
  frases: string[];
  /** 1 a 7 nas sete camadas; ausente nas outras partes. */
  camada?: number;
  /** A resposta curta da parte. */
  resposta?: string;
  /** O exemplo do filtro. */
  exemplo?: string;
  /** Fonte: página, minuto ou registro. */
  evidencia?: string;
};

export const VERSAO_AULA = "1.0";
export const DATA_AULA = "2026-12-30";

export const PERGUNTA = "Como um pedido de filtro de datas vira uma entrega e melhora a próxima tarefa?";

export const PARTES: Parte[] = [
  {
    id: "o-pedido",
    titulo: "O que a pessoa realmente pediu ao dizer “quero um filtro”?",
    resposta: "Datas claras precisam dizer qual relógio, fuso e regra de combinação valem.",
    exemplo: "O pedido é “filtre as execuções por data”. Uma execução é um trabalho registrado com hora de início, fim, agente e resultado.",
    frases: [
      "O contrato do exemplo escolhe a hora de início, no fuso de São Paulo.",
      "As datas inicial e final são inclusivas.",
      "Data inicial depois da final mostra um erro.",
      "O período combina por AND com factory e modelo.",
      "De 12 a 14 de dezembro de 2026, a consulta vai do início de 12/12 até, sem incluir, o início de 15/12.",
      "Em UTC, os limites são 12/12 03:00 e antes de 15/12 03:00.",
    ],
    evidencia: "Palestra, p. 23; Aula 3, 00:09:17–00:09:40; resumo local das Aulas 1–3.",
  },
  {
    id: "modelo",
    camada: 1,
    titulo: "O que é um modelo, e o que ele faria neste exemplo?",
    resposta: "Modelo sugere; a pessoa e a evidência decidem se a proposta serve.",
    exemplo: "O modelo recebe o pedido e sugere uma condição de consulta e os campos de data da interface.",
    frases: [
      "Modelo é o sistema de IA que interpreta texto e contexto e gera uma resposta, código ou chamada de ferramenta.",
      "A resposta é uma proposta: ela não altera o painel sozinha.",
      "Um agente de desenvolvimento usa o modelo com instruções, arquivos e ferramentas.",
      "Uma pessoa revisa o que será aplicado.",
      "O modelo não conhece por conta própria a coluna correta, o fuso do projeto nem a intenção da pessoa.",
    ],
    evidencia: "Palestra, p. 22 (modelo) e p. 23 (prompt); skill Factory, papéis de supervisão e execução.",
  },
  {
    id: "prompt",
    camada: 2,
    titulo: "Como um prompt muda o trabalho do filtro?",
    resposta: "Prompt limita a tarefa; não demonstra que a tarefa funcionou.",
    exemplo: "“Na lista de execuções, filtre pelo início. Para 12–14 de dezembro em São Paulo, inclua os três dias; combine período, factory e modelo com AND.”",
    frases: [
      "Prompt é a instrução imediata.",
      "Ele nomeia o resultado, as regras observáveis e o comportamento que deve continuar.",
      "O endereço guarda as escolhas, para a pessoa abrir ou enviar o mesmo filtro.",
      "Prompt específico reduz interpretações, mas não substitui fontes nem prova.",
    ],
    evidencia: "Palestra, p. 23.",
  },
  {
    id: "contexto",
    camada: 3,
    titulo: "Que contexto o filtro precisa receber?",
    resposta: "Contexto é útil quando é pertinente, atual e conferido na origem.",
    exemplo: "O agente recebe o contrato, a definição das colunas, o fuso, a consulta existente, os filtros de factory e modelo e os testes da lista.",
    frases: [
      "Contexto é o conjunto selecionado de fatos, regras e arquivos para resolver a tarefa.",
      "A pessoa responsável confirma a fonte e o significado dos campos.",
      "A consulta converte as datas locais nos limites UTC combinados.",
      "Um contexto antigo ou irrelevante pode levar a uma resposta errada com aparência segura.",
    ],
    evidencia: "Palestra, p. 24; lições da Factory, instruções de leitura.",
  },
  {
    id: "harness",
    camada: 4,
    titulo: "O que é um harness neste caso?",
    resposta: "Harness define o que o agente pode ver, fazer e registrar.",
    exemplo: "O agente lê a consulta e os testes, edita arquivos do projeto e roda a prova local; não recebe acesso amplo à produção.",
    frases: [
      "Harness é o ambiente em volta do modelo: contexto, agente, ferramentas, permissões, limites e registro.",
      "O painel abre só neste computador, em 127.0.0.1, e as fontes são lidas, não alteradas.",
      "A limpeza automática procura alguns padrões de segredo, mas não encontra tudo.",
      "O texto enviado ao provedor de modelo pode sair da máquina.",
      "O painel não tem login para publicação como está.",
    ],
    evidencia: "Palestra, p. 25; README, “Privacidade” e “Testes”.",
  },
  {
    id: "loop",
    camada: 5,
    titulo: "O que acontece no loop quando um teste falha?",
    resposta: "Toda repetição deve responder a uma falha diagnosticada.",
    exemplo: "Um teste revela que o limite final excluiu execuções do último dia. A equipe confere o contrato, corrige a comparação e roda o teste outra vez.",
    frases: [
      "Loop é a volta de implementar, observar, diagnosticar, corrigir e provar.",
      "A falha pode estar no código, no contrato, no teste ou no ambiente.",
      "Não peça repetição sem identificar a causa.",
      "A tarefa tem limite de escopo e condição para parar e pedir decisão humana.",
    ],
    evidencia: "Palestra, p. 26; lições sobre falha e relógio de execução.",
  },
  {
    id: "eval",
    camada: 6,
    titulo: "Como saber se o filtro está certo: o que é um eval?",
    resposta: "O eval deve reprovar um erro plausível, não só confirmar a solução desejada.",
    exemplo: "Execuções dentro do período, antes, depois e nos limites; depois, filtros combinados, período invertido e nenhum resultado.",
    frases: [
      "Eval é a avaliação dos casos definidos.",
      "O teste unitário confere os limites; o de integração confere a combinação dos filtros.",
      "Uma revisão humana verifica se a regra e a mensagem fazem sentido.",
      "O gabarito é definido antes de avaliar a implementação.",
      "Se todos os registros estiverem no período, a prova passa mesmo com o filtro desligado.",
    ],
    evidencia: "Palestra, p. 27; README, seção “Testes”.",
  },
  {
    id: "orquestracao",
    camada: 7,
    titulo: "Como a orquestração distribui trabalho?",
    resposta: "Orquestração deixa claro quem faz, quem confere e qual evidência passa adiante.",
    exemplo: "O SUPERVISOR passa o contrato ao especialista de interface e dados e acompanha a prova.",
    frases: [
      "SUPERVISOR organiza a tarefa; WORKER é o especialista que faz a mudança; JUIZ avalia quando é ligado.",
      "Mais agentes não resolvem uma regra ambígua.",
      "O JUIZ é opcional e está desligado por padrão nesta Factory.",
      "Sem juiz, o aceite diz qual teste ou revisão independente foi feita.",
      "O Orca coordena tarefas e sessões; Claude Code e Codex são ambientes de agente para código.",
    ],
    evidencia: "Palestra, pp. 28–29; skill Factory; documentação do Orca, Claude Code e Codex.",
  },
  {
    id: "modelo-e-esforco",
    titulo: "Qual modelo começa e quando o esforço sobe?",
    resposta: "Aumente o esforço só depois de diagnosticar o código e pare quando a escada terminar.",
    frases: [
      "Na política descrita nesta aula, o SUPERVISOR abre em GPT-6.2 Sol low.",
      "O WORKER começa em GPT-6 Luna high ou Claude Haiku 5.5 high, sempre especialista.",
      "Leia a falha antes de subir: contrato ou teste errado se corrige sem subir o esforço.",
      "Falha de código com regra clara sobe para xhigh e depois max, um nível por tentativa.",
      "Se max falhar, pare e informe a causa.",
      "O SUPERVISOR registra cada subida.",
    ],
    evidencia: "Skill Factory, “Modelo e escada”; lições 094, 104 e 105.",
  },
  {
    id: "caminho-completo",
    titulo: "O que a página 58 ensina sobre o caminho completo?",
    resposta: "Cada portão responde uma pergunta diferente sobre a mudança.",
    frases: [
      "A sequência é intenção, especificação, revisão humana, plano, implementação, verificação, evidência, entrega e aprendizado.",
      "Gate é um ponto de controle que bloqueia o avanço quando uma condição não foi atendida.",
      "Aprovar o plano não comprova o código.",
      "Teste verde não prova que a regra representa a intenção.",
    ],
    evidencia: "Palestra, p. 58 (fluxo) e p. 29 (gates).",
  },
  {
    id: "pratica-local",
    titulo: "O que a prática local faz depois da teoria?",
    resposta: "Sem prova do candidato num checkout limpo, a trava não libera a entrega.",
    frases: [
      "O preflight barra a tarefa se o contrato ou o ambiente não estiver pronto.",
      "O ciclo prepara a mudança, executa a tarefa e faz o aceite.",
      "Checkout limpo é uma cópia separada do mesmo commit, sem arquivos locais não registrados.",
      "A prova declarada é repetida ali.",
      "Isso não garante que todos os ambientes de produção sejam iguais.",
    ],
    evidencia: "Skill Factory e lições; README, seção “Testes”.",
  },
  {
    id: "licao-volta",
    titulo: "Como uma lição volta automaticamente no próximo filtro?",
    resposta: "Lição útil reaparece no contrato seguinte quando a mesma classe de problema volta.",
    exemplo: "A pessoa troca a data de “12–14/12” para “15–17/12” sem clicar em Aplicar. A tela mostra “alteração pendente” e “aplicado: 12–14/12”.",
    frases: [
      "A regra está numa lição versionada e no índice das lições.",
      "O sistema inclui automaticamente as lições que se aplicam à próxima tarefa.",
      "O agente confere se a tarefa atual tem edição pendente.",
    ],
    evidencia: "Lição 003 da Factory; índice das lições; automação licao_do_especialista.py.",
  },
  {
    id: "varias-factories",
    titulo: "Como muda a organização do trabalho com várias factories?",
    resposta: "Desenho de capacidade não é prova de equivalência de equipe ou produtividade.",
    exemplo: "Uma equipe de oito pessoas em atividades repetidas por x horas; ao lado, uma pessoa coordenando n factories.",
    frases: [
      "Cada factory tem z tarefas e y agentes; as letras são variáveis ilustrativas.",
      "O desenho não diz que uma pessoa substitui oito pessoas.",
      "Também não converte horas humanas em horas de agente.",
      "Escopo, especialidade, ferramenta, fila e qualidade da prova mudam o resultado.",
    ],
    evidencia: "Figura criada para esta aula; palestra, p. 58.",
  },
  {
    id: "painel-e-nuvem",
    titulo: "Como o painel, o acesso remoto e uma nuvem futura se relacionam?",
    resposta: "Banco local, chamada ao modelo e nuvem são caminhos de dados diferentes.",
    frases: [
      "Execuções mostra agentes e sequência; Traces mostra passos; Desempenho compara tempos.",
      "FinOps estima o custo equivalente de API; o Vigia observa execuções e pode propor ações.",
      "Proposta do Vigia não significa aprovação nem execução.",
      "O Claude Code Remote Control permite continuar de outro dispositivo uma sessão que roda no notebook.",
      "Levar banco e serviço para a nuvem seria um próximo passo, não a configuração atual.",
      "A latência precisa ser medida, e a nuvem exige autenticação e proteção de dados.",
    ],
    evidencia: "README; documentação do Orca, Claude Code Remote Control e Claude Duet.",
  },
  {
    id: "perguntas-de-revisao",
    titulo: "Quais cinco perguntas ajudam a revisar a aula?",
    resposta: "Revisão verifica se você consegue explicar a regra e a evidência.",
    frases: [
      "O que se define antes do filtro? Campo, fuso, limites, erro de intervalo inválido e AND com os filtros atuais.",
      "Modelo, prompt e contexto são o quê? Modelo responde; prompt instrui; contexto traz fatos, regras e arquivos.",
      "Por que só testar linhas dentro do período é fraco? A prova passa mesmo se ignorar o filtro.",
      "O que significa o juiz não executar? Não houve essa avaliação nem aprovação do juiz.",
      "Como ler p90? Cerca de 90% da amostra ficou nesse valor ou abaixo.",
    ],
    evidencia: "Definições e métricas desta aula; palestra, pp. 22–29 e 58.",
  },
  {
    id: "onde-a-pessoa-intervem",
    titulo: "Onde a pessoa intervém",
    resposta: "A Factory não roda sozinha.",
    frases: [
      "A pessoa ainda precisa conhecer os dados, conferir o resultado e responder pela entrega.",
      "Os três casos informam a data, a duração e a correção observada.",
      "A evidência vem das provas e notas registradas.",
    ],
    evidencia: "Medidor local, registros de 24/12 e 27/12.",
  },
  {
    id: "metricas",
    titulo: "O que mostram tempo, custo, lições e reuso nas cinco factories?",
    resposta: "Quantil descreve a amostra e não promete prazo.",
    frases: [
      "Há 2.081 ciclos, 1.451 folhas aceitas distintas e 1.462 ciclos aceitos.",
      "Mediana é o meio da amostra; p90 e p99 são os valores abaixo dos quais estão 90% e 99% dos tempos.",
      "De 1.285 tentativas identificadas, 1.123 tinham custo atribuível completo.",
      "Custo estimado por tentativa: mediana US$ 0,0547, p90 US$ 0,6702 e p99 US$ 1,4722.",
      "Haiku 5.5: 613 high, 175 medium, 70 xhigh, 18 low e 17 max.",
      "Sonnet 5.5: 194 medium, 62 low e 43 high.",
      "GPT-6 Luna: 51 high, 11 xhigh e 11 max. Opus 5.5: 5 medium.",
      "Em 15 tentativas, modelo e esforço estavam ausentes.",
      "Haiku high, com n=575: mediana US$ 0,0355, p90 US$ 0,3813 e p99 US$ 0,8691.",
      "Há 210 lições vigentes; no período, 1.610 entradas automáticas e 11.033 referências em 698 folhas.",
    ],
    evidencia: "Registros dos cinco projetos, lidos pelo Agent Observatory; tabela de preços; registro de lições.",
  },
  {
    id: "o-que-nao-sabemos",
    titulo: "O que ainda não sabemos?",
    resposta: "Junto do resultado, conte o que ficou fora da medição.",
    frases: [
      "Os registros não medem quanto valor cada mudança trouxe para quem usa os produtos.",
      "Há ciclos sem tentativa identificável e custos sem preço completo; não há custo atribuído a Luna.",
      "Preço de API e cobrança da assinatura são medidas distintas.",
      "Os números não comparam eficácia nem provam que subir o esforço causou o aceite.",
      "Nos três casos, a avaliação do juiz não rodou.",
      "Os números de lições contam reuso registrado, não leitura, efeito ou redução de defeitos.",
    ],
    evidencia: "Medidor do Agent Observatory; tabela de preços; registro de lições; README, Privacidade.",
  },
  {
    id: "creditos",
    titulo: "De onde vêm as ideias e qual é o crédito?",
    resposta: "Crédito localiza a ideia; fonte e método sustentam o fato.",
    frases: [
      "O Futuro da Engenharia é Agêntico, de Luan Moreno, foi apresentado no The Plumbers em 10/12/2026.",
      "Luan Moreno e Rafael Rodrigues são professores ligados à Engenharia de Dados Academy.",
      "O crédito reconhece contribuição formativa; a aula é adaptação didática, sem aprovação dos palestrantes.",
      "Aula 1: guardar lições num local central (00:29:08–00:29:12).",
      "Aula 2: revisão de código (00:07:57) e responsabilidade (00:08:44), sem atribuição individual segura.",
      "Aula 3: é preciso esclarecer o requisito (00:09:17–00:09:40).",
      "A transcrição automática pode errar.",
    ],
    evidencia: "Palestra, pp. 22–29 e 58; resumos locais das Aulas 1–3.",
  },
];

/** As sete camadas, na ordem de 1 a 7. */
export const CAMADAS: Parte[] = PARTES.filter((p) => p.camada !== undefined);

/** As seis etapas do percurso, do pedido à lição. */
export const PERCURSO: { id: string; rotulo: string }[] = [
  { id: "pedido", rotulo: "Pedido" },
  { id: "spec", rotulo: "Spec e Task-Spec" },
  { id: "especialistas", rotulo: "SUPERVISOR e especialistas" },
  { id: "prova", rotulo: "Prova em checkout limpo" },
  { id: "entrega", rotulo: "Entrega e medição" },
  { id: "licao", rotulo: "Lição" },
];

/** Os rótulos da tela: cabeçalho, setas, cores, camadas, casos e métricas. */
export const ROTULOS = {
  nome: "Factory School",
  indice: "Nesta aula",
  versao: "Versão {versao}",
  data: "Data da aula",
  ampliar: "Ampliar imagem",
  percurso: "Percurso do pedido à lição",
  corrigir: "Corrigir",
  proximo: "Próximo pedido",
  avanco: "Avanço",
  decisao: "Aguardando decisão humana",
  validada: "Entrega validada",
  resposta: "Resposta curta",
  exemplo: "Exemplo do filtro",
  evidencia: "Evidência",
  problema: "Problema",
  correcao: "Correção",
  resultado: "Resultado medido",
  periodo: "Período",
  amostra: "Amostra",
  limites: "Limites",
  creditos: "Créditos",
  factory: "Factory (projeto)",
  ciclos: "Ciclos",
  folhas: "Folhas aceitas",
  aceitos: "Aceitos (n)",
  mediana: "Mediana (min)",
  p90: "p90 (min)",
  p99: "p99 (min)",
  total: "Total",
};

/** Os três casos medidos de onde a Factory precisou de correção. */
export const CASOS: { id: string; titulo: string; problema: string; decisao: string; resultado: string }[] = [
  {
    id: "atividade-do-vigia",
    titulo: "Medir atividade do Vigia, 24/12/2026",
    problema: "Uma medição não achava a unidade de trabalho e a indicava falsamente como parada. A tentativa seguinte mostrou um relógio de teste com regra incompleta.",
    decisao: "A correção ajustou o relógio; a prova cobriu o processo real, um simulador do Orca e a medição comparada com os registros.",
    resultado: "Rodadas: 20:37 + 28:37 + 11:54 = 61:08; tempo decorrido: 1:06:18.",
  },
  {
    id: "custo-de-chamada",
    titulo: "Registrar custo de chamada do Vigia, 24/12/2026",
    problema: "Uma tentativa estourou o limite e quebrou três testes; a seguinte parou por uma checagem final incompleta.",
    decisao: "Na terceira, Haiku subiu de high para xhigh; a bateria completa rodou e uma chamada real foi conferida.",
    resultado: "Rodadas: 53:42 + 05:25 + 22:30 = 1:21:37; tempo decorrido: 1:21:56.",
  },
  {
    id: "liberar-evento",
    titulo: "Liberar evento medido, 27/12/2026",
    problema: "A primeira prova comparava a entrada crua com a linha padronizada. A segunda achou uma linha longa que recebia sucesso apesar da recusa inicial.",
    decisao: "A correção passou a exigir prova do histórico de versões e a validar a própria linha antes de liberar o evento.",
    resultado: "Rodadas: 07:19 + 08:07 + 08:47 = 24:13; tempo decorrido: 45:34.",
  },
];

/** Tempo dos ciclos aceitos, em minutos, por factory. */
export type Medida = { factory: string; ciclos: number; folhas: number; aceitos: number; mediana: number; p90: number; p99: number };

/** As métricas das cinco factories: período, amostra, limites, tabela e total. */
export const METRICAS: { periodo: string; amostra: string; limites: string; linhas: Medida[]; total: Omit<Medida, "factory"> } = {
  periodo: "De 12/12/2026 00h até antes de 27/12/2026 05h28, fuso -03.",
  amostra: "Ciclo é registro único por factory, tarefa e início; n é o número de ciclos aceitos usados na duração.",
  limites: "Tempos não foram controlados por tamanho, risco, ambiente, especialidade, qualidade do pedido ou espera.",
  linhas: [
    { factory: "Agent Observatory", ciclos: 982, folhas: 579, aceitos: 586, mediana: 18.88, p90: 48.51, p99: 108.17 },
    { factory: "um app de finanças pessoais", ciclos: 523, folhas: 438, aceitos: 442, mediana: 6.77, p90: 19.76, p99: 31.89 },
    { factory: "um projeto de educação", ciclos: 268, folhas: 219, aceitos: 219, mediana: 4.18, p90: 13.56, p99: 32.25 },
    { factory: "Principal", ciclos: 239, folhas: 153, aceitos: 153, mediana: 8.53, p90: 24.31, p99: 54.2 },
    { factory: "um buscador de vagas", ciclos: 69, folhas: 62, aceitos: 62, mediana: 3.79, p90: 8.05, p99: 18.65 },
  ],
  total: { ciclos: 2081, folhas: 1451, aceitos: 1462, mediana: 9.82, p90: 32, p99: 74.24 },
};

/** Legenda e texto alternativo das três imagens. */
export const IMAGENS: { id: "kanban" | "trace" | "tokenomics"; legenda: string; alt: string }[] = [
  { id: "kanban", legenda: "O cartão da tarefa no Quadro Kanban.", alt: "Recorte do Quadro Kanban com o cartão de uma tarefa." },
  { id: "trace", legenda: "Um passo aberto em Traces.", alt: "Recorte da tela Traces com um passo aberto." },
  { id: "tokenomics", legenda: "A escolha do período na Tokenomics.", alt: "Recorte da tela Tokenomics com o seletor de período." },
];

/** Créditos do rodapé, com o endereço que já está no documento. */
export const CREDITOS = {
  texto: "Créditos a Luan Moreno e Rafael Rodrigues, da Engenharia de Dados Academy.",
  nome: "Engenharia de Dados Academy",
  url: "https://meuscursos.engenhariadedadosacademy.com.br/",
};

/** Todo texto da aula que passa por `t()`, sem repetir: partes, percurso, rótulos, casos, métricas, imagens e créditos. */
export function textosDaAula(): string[] {
  return [...new Set([
    PERGUNTA,
    ...PARTES.flatMap((p) => [p.titulo, p.resposta, p.exemplo, ...p.frases, p.evidencia]),
    ...PERCURSO.map((p) => p.rotulo),
    ...Object.values(ROTULOS),
    ...CASOS.flatMap((c) => [c.titulo, c.problema, c.decisao, c.resultado]),
    METRICAS.periodo, METRICAS.amostra, METRICAS.limites,
    ...METRICAS.linhas.map((l) => l.factory),
    ...IMAGENS.flatMap((i) => [i.legenda, i.alt]),
    CREDITOS.texto,
  ])].filter((s): s is string => s !== undefined);
}
