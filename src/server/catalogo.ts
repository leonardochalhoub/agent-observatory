// O porquê de cada tabela e coluna do banco e de cada campo dos arquivos json e jsonl que o painel grava. Só texto: nada aqui muda dado.
// Fica no código porque o SQLite não tem comentário de coluna e um CREATE TABLE novo não chega a banco já criado.
// O que o painel calcula é `Derivado`: `de` cita o arquivo que escreve e `para` o que lê; sem leitor, `para` começa com "ninguém".

export interface Derivado {
  porque: string;
  de: string;
  para: string;
}
/** Texto simples = o porquê de um dado copiado da fonte ou dado por quem usa. */
export type Campo = string | Derivado;
export interface Catalogo {
  banco: Record<string, { porque: string; colunas: Record<string, Campo> }>;
  arquivos: Record<string, { porque: string; tipos: Record<string, Record<string, Campo>> }>;
}

/** `usd` é dólar como a fonte escreve: nenhuma coluna grava nano dólar, essa conta é feita na leitura. */
export const UNIDADES = ["nenhuma", "data_iso_utc", "milissegundos", "bytes", "tokens", "usd", "linha", "contagem", "sim_nao_0_1", "json"] as const;
export const ORIGENS = ["sessao_agente", "registro_fabrica", "orca", "calculado_pelo_painel", "gerado_pelo_banco"] as const;
export const TAGS = ["identificacao", "ligacao", "tempo", "custo", "consumo", "categoria", "texto_livre", "dado_pessoal_possivel", "caminho", "procedencia", "controle", "derivado"] as const;
export interface Atributo {
  unidade: (typeof UNIDADES)[number];
  origem: (typeof ORIGENS)[number][];
  tags: (typeof TAGS)[number][];
}

/** Unidade, origem e tags de cada coluna; o que ela guarda está no `porque` dela, em `CATALOGO.banco`. */
export const ATRIBUTOS: Record<string, Record<string, Atributo>> = {
  run: {
    id: { unidade: "nenhuma", origem: ["gerado_pelo_banco"], tags: ["identificacao"] },
    external_id: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["identificacao"] },
    source: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "procedencia"] },
    kind: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "orca", "calculado_pelo_painel"], tags: ["categoria"] },
    name: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["identificacao", "texto_livre", "dado_pessoal_possivel"] },
    title: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["texto_livre", "dado_pessoal_possivel"] },
    role: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "orca", "calculado_pelo_painel"], tags: ["categoria"] },
    project: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["categoria", "dado_pessoal_possivel"] },
    cwd: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["caminho", "dado_pessoal_possivel"] },
    branch: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["identificacao", "texto_livre", "dado_pessoal_possivel"] },
    task_id: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["identificacao", "ligacao"] },
    parent_ext: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["identificacao", "ligacao"] },
    tool_use_id: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["identificacao", "ligacao"] },
    billing: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["custo", "categoria", "derivado"] },
    observed_billing: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["custo", "categoria"] },
    started_at: { unidade: "data_iso_utc", origem: ["sessao_agente", "registro_fabrica"], tags: ["tempo"] },
    ended_at: { unidade: "data_iso_utc", origem: ["sessao_agente", "registro_fabrica"], tags: ["tempo"] },
    start_path: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia", "caminho", "dado_pessoal_possivel"] },
    start_line: { unidade: "linha", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia"] },
    start_read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["procedencia", "tempo"] },
    end_path: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia", "caminho", "dado_pessoal_possivel"] },
    end_line: { unidade: "linha", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia"] },
    end_read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["procedencia", "tempo"] },
    outcome: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["categoria"] },
    inferred: { unidade: "sim_nao_0_1", origem: ["gerado_pelo_banco", "sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["procedencia"] },
    src_path: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia", "caminho", "dado_pessoal_possivel"] },
    src_line: { unidade: "linha", origem: ["sessao_agente", "registro_fabrica"], tags: ["procedencia"] },
    read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["procedencia", "tempo"] },
    mtime: { unidade: "milissegundos", origem: ["sessao_agente", "registro_fabrica"], tags: ["tempo", "controle"] },
    origin_removed: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel"], tags: ["procedencia", "controle", "derivado"] },
    papel: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "derivado"] },
    especialista: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["categoria", "derivado"] },
    catalogo: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "derivado"] },
    fontes: { unidade: "json", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho", "dado_pessoal_possivel", "derivado"] },
    declarado: { unidade: "json", origem: ["registro_fabrica"], tags: ["categoria", "texto_livre"] },
    agente_aberto: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria"] },
    aberto_por: { unidade: "json", origem: ["sessao_agente"], tags: ["ligacao"] },
  },
  event: {
    id: { unidade: "nenhuma", origem: ["gerado_pelo_banco"], tags: ["identificacao"] },
    run_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["ligacao"] },
    ts: { unidade: "data_iso_utc", origem: ["sessao_agente", "registro_fabrica"], tags: ["tempo"] },
    type: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria"] },
    name: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "calculado_pelo_painel"], tags: ["categoria", "caminho"] },
    body: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["texto_livre", "dado_pessoal_possivel", "caminho"] },
    truncated: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    ref: { unidade: "nenhuma", origem: ["sessao_agente", "calculado_pelo_painel"], tags: ["ligacao"] },
    error: { unidade: "sim_nao_0_1", origem: ["sessao_agente"], tags: ["categoria"] },
    mark: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["procedencia", "derivado"] },
    src_path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho"] },
    src_line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["procedencia"] },
    read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["tempo", "procedencia"] },
    key: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "controle"] },
  },
  usage: {
    id: { unidade: "nenhuma", origem: ["gerado_pelo_banco"], tags: ["identificacao"] },
    source: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "procedencia"] },
    message_id: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["identificacao"] },
    run_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["ligacao"] },
    ts: { unidade: "data_iso_utc", origem: ["sessao_agente"], tags: ["tempo"] },
    provider: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "custo"] },
    model: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria", "custo"] },
    input: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo", "custo"] },
    output: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo", "custo"] },
    cache_write_short: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo", "custo"] },
    cache_write_long: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo", "custo"] },
    cache_read: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo", "custo"] },
    reasoning: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo"] },
    speed: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria", "custo"] },
    geo: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria", "custo"] },
    effort: { unidade: "nenhuma", origem: ["sessao_agente", "calculado_pelo_painel"], tags: ["categoria"] },
    request_id: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["identificacao", "controle"] },
    purpose: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria"] },
    src_path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho", "dado_pessoal_possivel"] },
    src_line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["procedencia"] },
    read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["procedencia", "tempo"] },
    origins: { unidade: "json", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho", "dado_pessoal_possivel", "derivado"] },
  },
  decision: {
    id: { unidade: "nenhuma", origem: ["gerado_pelo_banco"], tags: ["identificacao"] },
    run_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["ligacao"] },
    task_id: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["ligacao"] },
    who: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["categoria", "dado_pessoal_possivel"] },
    what: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["categoria"] },
    why: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["texto_livre", "dado_pessoal_possivel"] },
    evidence_ref: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["procedencia", "caminho"] },
    ts: { unidade: "data_iso_utc", origem: ["registro_fabrica"], tags: ["tempo"] },
    src_path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho"] },
    src_line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["procedencia"] },
    read_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["tempo", "procedencia"] },
    key: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "controle", "caminho"] },
  },
  judgment: {
    run_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "ligacao"] },
    verdict: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica"], tags: ["categoria"] },
    passes: { unidade: "contagem", origem: ["registro_fabrica"], tags: ["consumo"] },
    judge_type: { unidade: "nenhuma", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["categoria"] },
    judge_temperature: { unidade: "nenhuma", origem: ["registro_fabrica"], tags: ["categoria"] },
  },
  edge: {
    from_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["ligacao", "derivado"] },
    to_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["ligacao", "derivado"] },
    kind: { unidade: "nenhuma", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["categoria", "ligacao", "derivado"] },
    evidence: { unidade: "nenhuma", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["procedencia", "texto_livre", "derivado"] },
    inferred: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel", "registro_fabrica"], tags: ["procedencia", "derivado"] },
    origin: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria", "procedencia", "derivado"] },
    origin_removed: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel", "orca"], tags: ["procedencia", "controle", "derivado"] },
  },
  cost_state: {
    run_id: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["ligacao"] },
    model: { unidade: "nenhuma", origem: ["sessao_agente"], tags: ["categoria"] },
    input: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo"] },
    output: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo"] },
    cache_write: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo"] },
    cache_read: { unidade: "tokens", origem: ["sessao_agente"], tags: ["consumo"] },
    cost_usd: { unidade: "usd", origem: ["sessao_agente"], tags: ["custo"] },
    src_path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["procedencia", "caminho"] },
    src_line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["procedencia"] },
  },
  cursor: {
    path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "caminho"] },
    inode: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    size: { unidade: "bytes", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    mtime: { unidade: "milissegundos", origem: ["calculado_pelo_painel"], tags: ["controle", "tempo"] },
    offset: { unidade: "bytes", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    state: { unidade: "json", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    updated_at: { unidade: "data_iso_utc", origem: ["calculado_pelo_painel"], tags: ["tempo", "controle"] },
    removed: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel"], tags: ["controle", "procedencia"] },
    tail: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["controle"] },
    side: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["controle"] },
  },
  ingest_issue: {
    path: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "caminho", "dado_pessoal_possivel"] },
    line: { unidade: "linha", origem: ["calculado_pelo_painel"], tags: ["procedencia"] },
    reason: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["categoria"] },
    ignored: { unidade: "sim_nao_0_1", origem: ["calculado_pelo_painel"], tags: ["categoria", "controle"] },
  },
  meta: {
    key: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["identificacao", "controle"] },
    value: { unidade: "nenhuma", origem: ["sessao_agente", "registro_fabrica", "orca", "calculado_pelo_painel"], tags: ["controle", "texto_livre", "dado_pessoal_possivel"] },
  },
  item_evento: {
    item: { unidade: "nenhuma", origem: ["orca"], tags: ["identificacao", "ligacao"] },
    numero: { unidade: "nenhuma", origem: ["orca"], tags: ["identificacao"] },
    evento: { unidade: "nenhuma", origem: ["orca"], tags: ["identificacao", "controle"] },
    ordem: { unidade: "nenhuma", origem: ["calculado_pelo_painel"], tags: ["derivado", "controle"] },
    em: { unidade: "data_iso_utc", origem: ["orca"], tags: ["tempo"] },
    tipo: { unidade: "nenhuma", origem: ["orca"], tags: ["categoria"] },
    quem: { unidade: "nenhuma", origem: ["orca"], tags: ["categoria", "identificacao"] },
    dados: { unidade: "json", origem: ["orca"], tags: ["texto_livre", "dado_pessoal_possivel", "caminho"] },
  },
  mudanca_situacao: {
    item: { unidade: "nenhuma", origem: ["orca"], tags: ["identificacao", "ligacao"] },
    numero: { unidade: "nenhuma", origem: ["orca"], tags: ["identificacao"] },
    evento: { unidade: "nenhuma", origem: ["orca"], tags: ["procedencia", "controle"] },
    anterior: { unidade: "nenhuma", origem: ["orca", "calculado_pelo_painel"], tags: ["categoria", "derivado"] },
    nova: { unidade: "nenhuma", origem: ["orca", "calculado_pelo_painel"], tags: ["categoria", "derivado"] },
    em: { unidade: "data_iso_utc", origem: ["orca"], tags: ["tempo"] },
    origem: { unidade: "nenhuma", origem: ["orca"], tags: ["categoria"] },
  },
};

/** De que linha da fonte veio cada chamada, evento e decisão. */
const PROCEDENCIA = {
  src_path: {
    porque: "Arquivo da fonte de onde o dado veio, com o caminho já redigido: sem ele o número não teria prova que se abre.",
    de: "src/server/ingest.ts, que troca o caminho quando o arquivo antigo some e o mesmo dado aparece em outro",
    para: "src/server/metrics.ts, na procedência, e src/server/detail.ts",
  },
  src_line: {
    porque: "Linha do arquivo que prova o dado. Negativa quer dizer que a linha já não está lá: o arquivo foi reescrito e o dado ficou como histórico.",
    de: "src/server/ingest.ts",
    para: "src/server/metrics.ts, na procedência, e src/server/detail.ts",
  },
  read_at: {
    porque: "Quando o painel leu a linha, em UTC: separa a hora do fato da hora em que ele foi conhecido.",
    de: "src/server/ingest.ts, pelo relógio do servidor",
    para: "src/server/metrics.ts, na procedência, e src/server/gastos.ts, que mede em quanto tempo a chamada chega",
  },
} satisfies Record<string, Derivado>;

/** O que toda linha de `painel.jsonl` tem. `id` e `em` ficam em cada tipo, porque o uso muda. */
const DO_PAINEL = {
  v: "Versão do formato da linha, para um formato futuro não ser lido como este. Hoje é 1; outra é pulada.",
  tipo: "O que a linha registra: diz quais são os outros campos.",
  quem: {
    porque: "Autor da mudança, para auditoria. É sempre `dono`, salvo o rascunho, que é `supervisor`.",
    de: "src/server/painel-arquivo.ts, fixo",
    para: "ninguém lê: fica para auditoria, se um dia outra pessoa também gravar",
  },
} satisfies Record<string, Campo>;
const ID_SEM_LEITOR = {
  porque: "Identidade única da linha, para citar uma mudança sem depender da posição no arquivo.",
  de: "src/server/painel-arquivo.ts, sorteado a cada linha",
  para: "ninguém lê neste tipo de linha: fica para auditoria",
} satisfies Derivado;
const EM_SEM_LEITOR = {
  porque: "Quando o dono fez a mudança, em UTC. A ordem que vale é a das linhas no arquivo, não esta hora.",
  de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
  para: "ninguém lê neste tipo de linha: fica para auditoria",
} satisfies Derivado;

/** O que toda linha de `sprints.jsonl` tem. `em` fica em cada tipo, porque o uso muda. */
const DA_SPRINT = {
  v: "Versão do formato da linha, para um formato futuro não ser lido como este. Hoje é 1; outra conta como ilegível.",
  tipo: "O que aconteceu com a sprint ou com a história: a vida da sprint é refeita pela ordem destas linhas.",
  factory: "De qual factory é a sprint: cada factory tem as suas, no mesmo arquivo.",
  ano: {
    porque: "Ano da sprint. Junto com o número identifica a sprint, porque o número recomeça a cada ano.",
    de: "src/server/agile/sprints.ts, pelo calendário de São Paulo e pela última sprint fechada",
    para: "src/server/agile/sprints.ts e src/lib/sprint-pertenca.ts",
  },
  numero: {
    porque: "Número da sprint dentro do ano.",
    de: "src/server/agile/sprints.ts, pelo calendário de São Paulo e pela última sprint fechada",
    para: "src/server/agile/sprints.ts e src/lib/sprint-pertenca.ts",
  },
} satisfies Record<string, Campo>;

/** O que toda linha de `rituais.jsonl` tem. */
const DO_RITUAL = {
  v: "Versão do formato da linha, para um formato futuro não ser lido como este. Hoje é 1; outra conta como ilegível.",
  tipo: "A ação do dono sobre o cartão. As ações formam uma pilha por cartão, e desfazer tira a última.",
  factory: "De qual factory é a agenda: cada factory tem a sua, no mesmo arquivo.",
  ano: {
    porque: "Ano da sprint da agenda: a ação vale só para o cartão daquela sprint, não para as seguintes.",
    de: "src/server/agile/rituais.ts, da sprint aberta ou da próxima",
    para: "src/server/agile/rituais.ts, que junta as ações da sprint",
  },
  numero: {
    porque: "Número da sprint da agenda, dentro do ano.",
    de: "src/server/agile/rituais.ts, da sprint aberta ou da próxima",
    para: "src/server/agile/rituais.ts, que junta as ações da sprint",
  },
  chave: {
    porque: "Qual cartão da agenda a ação muda. É calculada do ritual padrão, para continuar a mesma depois de o cartão mudar de dia.",
    de: "src/lib/rituais.ts, que monta a chave, e src/server/agile/rituais.ts, que a grava",
    para: "src/server/agile/rituais.ts, que empilha as ações de cada cartão",
  },
  em: {
    porque: "Quando o dono agiu, em UTC. A ordem que vale é a das linhas no arquivo, não esta hora.",
    de: "src/server/agile/rituais.ts, pelo relógio do servidor",
    para: "ninguém usa o valor: a leitura só confere que é texto; fica para auditoria",
  },
} satisfies Record<string, Campo>;

/** Relatório que o painel não relê: só quem roda o comando e os testes o abrem. */
const SEM_LEITOR_NO_PAINEL = "ninguém no painel: quem roda o comando abre o arquivo, e os testes o conferem";

export const CATALOGO = {
  banco: {
    run: {
      porque: "Uma linha por execução de agente (sessão, subagente ou papel que a Fábrica registra): é a que as chamadas, os eventos e as ligações se prendem.",
      colunas: {
        id: "Número interno da execução: as outras tabelas apontam para ele, e os endereços da tela também.",
        external_id: "O nome da execução na fonte (id da sessão, do subagente ou do papel na Fábrica). É único: reler o arquivo não cria outra execução.",
        source: "Qual fonte trouxe a execução (`claude-code`, `codex` ou `fabrica`), porque cada uma prova o fim e o custo de um jeito.",
        kind: {
          porque: "Natureza da execução (`main`, `subagent`, `bot` ou `fabrica_role`): a lista abre as principais, e a linha da Fábrica não conta como sessão. Começa em `main` e nunca é nulo.",
          de: "src/server/adapters/claude-code.ts e src/server/adapters/fabrica.ts; src/server/derive.ts marca `bot` pela pasta do Orca",
          para: "src/server/metrics.ts e src/server/papel.ts",
        },
        name: {
          porque: "Nome curto para reconhecer a execução na lista. Nulo quando nem a fonte nem a derivação lhe dão um.",
          de: "src/server/adapters/claude-code.ts (o nome dado à sessão), src/server/adapters/fabrica.ts (o papel) e src/server/derive.ts (executor do loop, com a folha e o ciclo)",
          para: "src/server/metrics.ts, que monta o rótulo",
        },
        title: "Título que a fonte deu à conversa, à folha ou ao pedido do subagente, redigido: é o texto humano quando não há nome. Nulo quando a fonte não deu título.",
        role: {
          porque: "Papel que a fonte ou uma prova dá à execução (`judge`, `supervisor` e `executor` da Fábrica, tipo do subagente, nome do bot): separa o juiz de quem trabalha. Nulo na sessão comum, sem papel declarado nem provado.",
          de: "src/server/adapters/claude-code.ts e src/server/adapters/fabrica.ts; src/server/derive.ts marca o juiz e o bot",
          para: "src/server/metrics.ts e src/server/papel.ts",
        },
        project: {
          porque: "Projeto a que o gasto pertence, para somar por projeto. Nunca é nulo: fica vazio enquanto nenhuma linha da própria execução o disse.",
          de: "src/server/ingest.ts, da pasta da sessão ou do repositório; src/server/derive.ts troca o do executor pelo do supervisor dele",
          para: "src/server/metrics.ts e src/server/gastos.ts",
        },
        cwd: "Pasta em que a execução rodou, redigida: liga a execução ao repositório, à factory, ao bot e à cópia temporária do loop. Nulo quando a fonte não informa a pasta.",
        branch: "Branch do git naquela hora: ajuda a achar a execução na busca e, muitas vezes, traz o id da tarefa. Nulo quando a fonte não informa o branch, como no registro da Fábrica.",
        task_id: {
          porque: "Id da folha da Fábrica, para juntar as execuções da mesma tarefa. Nulo quando nada o cita.",
          de: "src/server/ingest.ts, com o id que src/server/adapters/types.ts acha na branch ou na pasta e o que src/server/adapters/fabrica.ts lê do registro",
          para: "src/server/metrics.ts, src/server/derive.ts e src/server/papel.ts",
        },
        parent_ext: "Id externo de quem criou a execução, quando a própria fonte diz: é a prova direta da ligação, mesmo que o pai ainda não tenha sido lido. Nulo na sessão principal e quando a fonte não diz quem criou.",
        tool_use_id: "Id da chamada de ferramenta que criou o subagente: casa o filho com a chamada exata do pai. Nulo quando a fonte não informa essa chamada, como na sessão principal.",
        billing: {
          porque: "Como a execução é paga (`subscription`, `api` ou `unknown`): o custo em dólar é estimativa, e só na API é cobrado assim.",
          de: "src/server/derive.ts, na ordem: a troca por projeto da configuração, o observado, o da sessão que criou o subagente",
          para: "src/server/metrics.ts, no FinOps",
        },
        observed_billing: {
          porque: "O modo de pagamento que a fonte mostrou, guardado à parte para `billing` poder ser refeito quando a configuração muda. Nulo quando a fonte não mostrou nenhum.",
          de: "src/server/ingest.ts, com o que src/server/adapters/claude-code.ts vê na credencial e src/server/adapters/codex.ts no plano",
          para: "src/server/derive.ts, que calcula `billing`",
        },
        started_at: {
          porque: "Início da execução, em UTC: a menor hora entre as linhas dela. Nulo quando nenhuma linha traz hora.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts e src/server/derive.ts",
        },
        ended_at: {
          porque: "Última hora vista na execução, em UTC. Não prova que ela terminou: quem diz isso é `outcome`. Nulo quando nenhuma linha traz hora.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts e src/server/derive.ts",
        },
        start_path: {
          porque: "Arquivo que prova o início, porque ele pode estar em outro arquivo que não o do fim. Nulo enquanto não há início.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do início",
        },
        start_line: {
          porque: "Número da linha que prova o início; negativo quando já não está no arquivo, nulo enquanto não há início.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do início",
        },
        start_read_at: {
          porque: "Quando o painel leu a linha do início, em UTC. Nulo enquanto não há início.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do início",
        },
        end_path: {
          porque: "Arquivo que prova a última hora da execução. Nulo enquanto não há hora nenhuma.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do fim",
        },
        end_line: {
          porque: "Número da linha que prova a última hora; negativo quando já não está no arquivo, nulo enquanto não há hora.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do fim",
        },
        end_read_at: {
          porque: "Quando o painel leu a linha da última hora, em UTC. Nulo enquanto não há hora.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência do fim",
        },
        outcome: {
          porque: "Como a execução acabou (`done` ou `failed`). Nulo é sem prova de fim, e a tela não inventa um.",
          de: "src/server/ingest.ts, com o que cada adapter conclui da fonte; src/server/derive.ts, para o subagente, pelo resultado da ferramenta",
          para: "src/server/metrics.ts, src/server/quadro.ts e src/server/factories.ts",
        },
        inferred: {
          porque: "1 quando o desfecho é deduzido e 0 quando a fonte o afirma: a tela avisa o que é dedução.",
          de: "src/server/adapters/codex.ts, src/server/adapters/fabrica.ts e src/server/derive.ts gravam 0; sem eles fica 1",
          para: "src/server/metrics.ts",
        },
        src_path: {
          porque: "Arquivo da última linha que falou da execução: é por ele que se sabe se a origem ainda existe. Nulo enquanto a execução só foi citada por outra linha (chamada, evento ou ligação).",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts (marca `origin_removed`), src/server/papel.ts e src/server/metrics.ts",
        },
        src_line: {
          porque: "Número da linha da última menção à execução; negativo quando já não está no arquivo, nulo junto com `src_path`.",
          de: "src/server/ingest.ts",
          para: "src/server/papel.ts, src/server/metrics.ts e scripts/reconcile.ts",
        },
        read_at: {
          porque: "Quando o painel leu essa última menção, em UTC. Nulo junto com `src_path`.",
          de: "src/server/ingest.ts",
          para: "src/server/papel.ts e src/server/metrics.ts",
        },
        mtime: {
          porque: "A mudança mais nova do arquivo da execução, em milissegundos: arquivo mexido há menos de um minuto quer dizer que ela está trabalhando agora. Nulo enquanto nenhuma linha da própria execução foi lida.",
          de: "src/server/ingest.ts, pela data do arquivo no disco",
          para: "src/server/metrics.ts, src/server/factories.ts e src/server/estados.ts",
        },
        origin_removed: {
          porque: "1 quando o arquivo de origem sumiu: a execução fica como histórico, e a conferência não a cobra.",
          de: "src/server/ingest.ts, no fim de cada leitura",
          para: "src/server/metrics.ts, que a entrega à tela e a scripts/reconcile.ts",
        },
        papel: {
          porque: "`supervisor` ou `worker` quando há prova disso; nulo deixa a posição no grafo decidir. Existe porque um supervisor ainda sem workers pareceria uma sessão comum.",
          de: "src/server/papel.ts, a cada derivação",
          para: "src/server/metrics.ts, src/server/traces.ts e src/server/tokenomics.ts",
        },
        especialista: {
          porque: "A especialidade com que a execução trabalhou, para somar gasto e tempo por especialista. Nulo quando nenhuma fonte a declara.",
          de: "src/server/papel.ts, que escolhe a fonte pela ordem de src/lib/papel.ts",
          para: "src/server/metrics.ts, src/server/agentes.ts e src/server/gastos.ts",
        },
        catalogo: {
          porque: "De qual catálogo de agentes veio o especialista, porque o mesmo nome pode existir em mais de um. Nulo quando não há especialista.",
          de: "src/server/papel.ts, junto com o especialista",
          para: "src/server/metrics.ts e src/server/agentes.ts",
        },
        fontes: {
          porque: "A prova do especialista em JSON: qual fonte venceu, com arquivo, linha e hora. Também guarda a marca de quem foi despachado sem declarar especialidade. Nulo quando não há especialista nem essa marca.",
          de: "src/server/papel.ts",
          para: "src/server/metrics.ts, na procedência e no aviso de abertura",
        },
        declarado: "Os agentes que a linha do registro da Fábrica declara, em JSON e sem interpretar: guardados crus para o especialista poder ser recalculado. Nulo fora do registro e quando a linha não traz agentes.",
        agente_aberto: "O agente com que a sessão foi aberta, como o transcript diz: é uma das fontes do especialista. Nulo quando o transcript não o diz.",
        aberto_por: "De quais sessões esta derivou e por qual via, em JSON, como o transcript diz: liga a sessão aberta por subprocesso à origem. Nulo quando o transcript não traz derivação.",
      },
    },
    event: {
      porque: "O que aconteceu dentro de cada execução (mensagens, ferramentas, contexto e marcas da Fábrica): é a história que a tela mostra e a prova das ligações.",
      colunas: {
        id: "Número interno do evento, dado pelo banco e nunca nulo: endereça o passo na tela e desempata eventos da mesma hora. Pode mudar quando um arquivo lido inteiro é relido.",
        run_id: "Número da execução em que o evento aconteceu, nunca nulo. Recibos, lições e decisões de arquitetura da Fábrica ficam no supervisor da folha.",
        ts: "Hora do fato, em UTC no formato ISO 8601. Nula quando a fonte não traz hora válida com fuso; uma releitura que ache a hora preenche a linha.",
        type: "Espécie do evento, nunca nula: `message`, `tool_call`, `tool_result`, `context`, `end_turn` (fim de turno no Claude Code), `gate` ou `registro`.",
        name: "Completa o tipo: quem falou na mensagem, a ferramenta na chamada, a origem do contexto ou o caminho do documento, `com-texto` ou `sem-texto` no fim de turno, `run` ou `registro` nas linhas do registro da Fábrica. Nulo no resultado de ferramenta.",
        body: "Conteúdo redigido, sem base64 longo e cortado no tamanho da configuração (em bytes). Vazio no fim de turno e no pensamento sem texto. É sensível.",
        truncated: {
          porque: "1 quando o conteúdo foi cortado no tamanho da configuração e 0 quando está inteiro, nunca nulo: a tela avisa que é só um pedaço.",
          de: "src/server/ingest.ts, ao cortar",
          para: "src/server/detail.ts, src/server/spans.ts, src/server/trace-passos.ts e src/server/metrics.ts",
        },
        ref: "O que liga eventos entre si: o id da ferramenta une chamada e resultado, e o da mensagem une o pensamento do Claude à chamada. Na mensagem do usuário, `automatico` diz que não foi uma pessoa. Nulo nos demais.",
        error: "1 só quando o Claude Code marca o resultado da ferramenta como erro, e 0 no resto, nunca nulo. O Codex não é marcado: 0 não prova que deu certo.",
        mark: {
          porque: "Prova de criação lida do texto inteiro, antes do corte: `codex-exec` numa chamada de terminal, ou no resultado os ids de sessão do Codex separados por vírgula. Nula sem prova.",
          de: "src/server/ingest.ts",
          para: "src/server/derive.ts, que liga a sessão Claude à do Codex",
        },
        ...PROCEDENCIA,
        src_path: {
          porque: "Caminho redigido do arquivo de onde o evento veio, nunca nulo. Troca quando o antigo some e o mesmo evento aparece em outro.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência, src/server/papel.ts, src/server/spans.ts e src/server/trace-passos.ts",
        },
        src_line: {
          porque: "Número da linha que prova o evento, nunca nulo; é 1 em arquivo lido inteiro. Negativo quer dizer que a linha já não está lá e o dado ficou como histórico.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência, src/server/estados.ts, src/server/papel.ts, src/server/spans.ts e src/server/trace-passos.ts",
        },
        read_at: {
          porque: "Hora em UTC em que o painel leu a linha, nunca nula; arquivo movido com o mesmo conteúdo mantém a hora antiga.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência, e src/server/papel.ts",
        },
        key: {
          porque: "Chave única e nunca nula contra repetição: no Claude Code, id da linha e posição do bloco (no contexto, sessão e resumo do conteúdo); no Codex, resumo da sessão com a linha; na Fábrica, arquivo, linha ou resumo do conteúdo, e folha.",
          de: "src/server/adapters/claude-code.ts, src/server/adapters/codex.ts e src/server/adapters/fabrica.ts",
          para: "src/server/ingest.ts, que evita repetir, e src/server/derive.ts, que acha as sessões recusadas",
        },
      },
    },
    usage: {
      porque: "Uma linha por chamada de modelo, com os tokens: é daqui que saem todos os totais e o custo estimado.",
      colunas: {
        id: "Número interno da chamada: o endereço do passo do modelo na tela.",
        source: "A fonte da chamada. Com `message_id`, é o que a identifica.",
        message_id: "Id da chamada na fonte: a mesma resposta aparece em várias linhas e só pode contar uma vez. Começa com `count:` quando vem do acumulado das versões antigas do Codex.",
        run_id: "A execução que fez a chamada, a quem o gasto pertence.",
        ts: "Quando a chamada aconteceu, em UTC: decide o dia do gasto e o preço em vigor. Nulo quando a linha não traz hora válida.",
        provider: "Empresa do modelo (`anthropic` ou `openai`), porque a tabela de preços é por empresa.",
        model: "Modelo que respondeu, como a fonte escreve. Nulo quando ela não diz, e então não há preço.",
        input: "Tokens de entrada novos, sem os do cache, que têm outro preço. Nulo é sem dado, não zero.",
        output: "Tokens de saída, já com os de raciocínio. Nulo é sem dado, não zero.",
        cache_write_short: "Tokens escritos no cache de 5 minutos. No Codex, toda a escrita de cache fica aqui. Nulo é sem dado.",
        cache_write_long: "Tokens escritos no cache de 1 hora, separados porque custam mais. Zero quando a fonte só dá o total; nulo é sem dado.",
        cache_read: "Tokens relidos do cache, separados porque custam menos. Nulo é sem dado.",
        reasoning: "Tokens de raciocínio. Já estão dentro da saída: servem para mostrar, nunca para somar ao total. Nulo quando a fonte não os detalha.",
        speed: "Modo de velocidade que a fonte informa, porque pode mudar o preço. Nulo quando ela não informa, como no Codex.",
        geo: "Região de processamento que a fonte informa, porque pode mudar o preço. Nulo quando ela não informa, como no Codex.",
        effort: {
          porque: "Esforço de raciocínio da chamada, para comparar gasto e resultado. Nulo quando nada o diz.",
          de: "src/server/adapters/claude-code.ts (a linha da chamada) e src/server/adapters/codex.ts (o turno); src/server/derive.ts completa o do executor pelo registro de nascimento",
          para: "src/server/metrics.ts e src/server/detail.ts",
        },
        request_id: "Id do pedido na API: reconhece a mesma chamada no transcript e no registro de chamadas, para não a contar duas vezes. Nulo no Codex e quando o transcript não o traz.",
        purpose: "Para que serviu a chamada interna, como o registro de chamadas escreve. Nulo quando ela veio do transcript.",
        ...PROCEDENCIA,
        origins: {
          porque: "Para cada campo, o arquivo, a linha e a hora da leitura que sustentam o valor, em JSON: a chamada repetida junta valores de linhas diferentes. Linha negativa já não está no arquivo.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência de cada número, e src/server/ingest.ts, na releitura",
        },
      },
    },
    decision: {
      porque: "Quem decidiu o quê e com que prova (assinatura, aceite, veredito): responde por que uma tarefa seguiu ou parou.",
      colunas: {
        id: "Número interno da decisão, dado pelo banco e nunca nulo, para abrir a procedência; pode mudar quando o arquivo inteiro é relido.",
        run_id: "Número da execução em que a decisão aparece na tela (supervisor, juiz ou executor), nunca nulo.",
        task_id: "Identificador da folha da Fábrica sobre a qual se decidiu. O esquema aceita nulo, mas o único gravador sempre preenche.",
        who: "Quem decidiu, nunca nulo: nome de quem assinou ou aceitou (pode ser dado pessoal), nome do juiz, ou `gate` quando não houve juiz.",
        what: "O que se decidiu, nunca nulo: `signed_off`, `accepted` ou o veredito da conferência como a linha do registro escreve.",
        why: "Motivo anotado na linha do registro, redigido e cortado. Nulo em assinatura, em aceite e em veredito sem anotação.",
        evidence_ref: "Arquivo que prova a decisão, em caminho relativo ao repositório (contrato, aceite ou registro da Fábrica), nunca nulo.",
        ts: "Hora da decisão, em UTC no formato ISO 8601. Nula só em veredito cuja linha não traz hora.",
        ...PROCEDENCIA,
        src_path: {
          porque: "Caminho redigido do arquivo lido, que pode ser o de um worktree, nunca nulo.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência",
        },
        src_line: {
          porque: "Número da linha que prova a decisão, nunca nulo; negativo quer dizer que a linha já não está no arquivo.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência",
        },
        read_at: {
          porque: "Hora em UTC em que o painel leu a decisão, nunca nula; mantida enquanto quem e o motivo não mudam.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na procedência",
        },
        key: {
          porque: "Chave única e nunca nula, montada de arquivo, decisão, hora, folha e execução: reler, ou achar o veredito em outro worktree, não repete.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts, que evita repetir e atualiza a procedência",
        },
      },
    },
    judgment: {
      porque: "O veredito de cada juiz, uma linha por execução de juiz: separado da decisão porque traz também o tipo do juiz, as rodadas e a temperatura.",
      colunas: {
        run_id: {
          porque: "Número da execução do juiz, nunca nulo. É a chave, porque vale só o último veredito dela.",
          de: "src/server/derive.ts (sessão do juiz) e src/server/ingest.ts (linha da Fábrica)",
          para: "src/server/metrics.ts e src/server/trace-passos.ts",
        },
        verdict: {
          porque: "Veredito em texto: `UPHELD` ou `REFUTED` na sessão do juiz (só com motivo) e, na Fábrica, o resultado da conferência como veio. Nulo quando a linha tem juiz e não tem resultado.",
          de: "src/server/derive.ts, da última resposta do juiz, e src/server/ingest.ts, do registro da Fábrica",
          para: "src/server/metrics.ts e src/server/trace-passos.ts",
        },
        passes: {
          porque: "Contagem de passadas copiada da linha do registro da Fábrica. Nula na sessão do juiz, que não informa, e sem número inteiro válido.",
          de: "src/server/adapters/fabrica.ts",
          para: "src/server/metrics.ts",
        },
        judge_type: {
          porque: "Tipo do juiz: na sessão, de código ou de fidelidade dos números, deduzido do pedido (sem a marca vale código); na Fábrica, o que a linha diz, ou nulo.",
          de: "src/server/derive.ts, pelo pedido que o juiz recebeu, e src/server/adapters/fabrica.ts, pelo registro",
          para: "src/server/metrics.ts",
        },
        judge_temperature: {
          porque: "Temperatura do juiz declarada na linha da Fábrica, número sem unidade. Nula na sessão do juiz ou sem número. Sai no JSON da API, mas nenhuma tela a mostra.",
          de: "src/server/adapters/fabrica.ts",
          para: "src/server/metrics.ts e src/server/spans.ts",
        },
      },
    },
    edge: {
      porque: "As ligações entre execuções (quem criou, passou trabalho ou participou): formam a árvore e dizem a quem somar o gasto. As que não são da Fábrica são refeitas a cada derivação.",
      colunas: {
        from_id: {
          porque: "A execução de onde a ligação sai: quem criou ou passou o trabalho.",
          de: "src/server/derive.ts e src/server/ingest.ts",
          para: "src/server/metrics.ts, src/server/papeis.ts e src/server/factories.ts",
        },
        to_id: {
          porque: "A execução aonde a ligação chega: quem foi criado ou recebeu o trabalho.",
          de: "src/server/derive.ts e src/server/ingest.ts",
          para: "src/server/metrics.ts, src/server/papeis.ts e src/server/factories.ts",
        },
        kind: {
          porque: "Que ligação é (`spawn`, `handoff` ou `participated`): só a de criação faz de uma execução filha da outra.",
          de: "src/server/derive.ts e src/server/ingest.ts",
          para: "src/server/metrics.ts, src/server/papeis.ts e src/server/traces.ts",
        },
        evidence: {
          porque: "A frase que diz o que prova a ligação, para o dono conferir em vez de acreditar.",
          de: "src/server/derive.ts e src/server/adapters/fabrica.ts",
          para: "src/server/metrics.ts, que a mostra na ligação",
        },
        inferred: {
          porque: "1 quando a ligação é deduzida e não provada: a tela avisa.",
          de: "src/server/derive.ts e src/server/adapters/fabrica.ts",
          para: "src/server/metrics.ts e src/server/bots.ts",
        },
        origin: {
          porque: "Qual prova criou a ligação (`subagent`, `codex`, `orca`, `dispatch`, `conversa`, `derived-from`, `loop`, `nascimento`, `juiz`, `tarefa`, `worker-show` ou `fabrica`): a derivação apaga e refaz todas, menos as da Fábrica.",
          de: "src/server/derive.ts e src/server/ingest.ts",
          para: "src/server/derive.ts, src/server/papel.ts e scripts/reconcile.ts",
        },
        origin_removed: {
          porque: "1 quando o Orca já não mostra o que provava a ligação: ela fica como histórico e a conferência não a cobra.",
          de: "src/server/derive.ts",
          para: "src/server/metrics.ts, src/server/watch.ts e scripts/reconcile.ts",
        },
      },
    },
    cost_state: {
      porque: "O custo que o próprio Claude Code anotou por sessão e modelo: não entra nos totais, serve para conferir a conta do painel.",
      colunas: {
        run_id: "Número da sessão do Claude Code que anotou o custo, nunca nulo; com o modelo, é único e a anotação nova substitui a anterior.",
        model: "Nome do modelo a que o valor se refere, como o Claude Code escreve, nunca nulo: a sessão pode ter usado vários.",
        input: "Tokens de entrada que o Claude Code anotou. Nulo sem número válido. Só é lido somado aos outros três, e pode divergir das chamadas.",
        output: "Tokens de saída que o Claude Code anotou. Nulo sem número válido. Só é lido somado aos outros três.",
        cache_write: "Tokens escritos no cache, sem separar a duração porque a fonte não separa. Nulo sem número válido. Só é lido somado.",
        cache_read: "Tokens relidos do cache que o Claude Code anotou. Nulo sem número válido. Só é lido somado aos outros três.",
        cost_usd: "Custo estimado em dólar (US$) que a própria fonte calculou. Nulo quando não veio número: a linha fica fora da conferência. Não entra nos totais.",
        src_path: {
          porque: "Caminho redigido do arquivo em que a fonte anotou o custo, nunca nulo.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na conferência do custo",
        },
        src_line: {
          porque: "Número da linha da última anotação de custo da sessão para o modelo, nunca nulo nem marcado como negativo.",
          de: "src/server/ingest.ts",
          para: "src/server/metrics.ts, na conferência do custo",
        },
      },
    },
    cursor: {
      porque: "Até onde cada arquivo da fonte já foi lido: a leitura seguinte pega só o que é novo, em vez de reler tudo.",
      colunas: {
        path: {
          porque: "Caminho redigido do arquivo a que o ponto de leitura pertence, a chave da linha, nunca nulo.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts, src/server/fontes.ts e src/server/etapas.ts",
        },
        inode: {
          porque: "Número do arquivo no disco na última leitura: outro arquivo com o mesmo nome é relido do começo. A ingestão sempre preenche.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts",
        },
        size: {
          porque: "Tamanho do arquivo em bytes na última leitura. -1 pede releitura: migração do banco ou leitura interrompida no meio. A ingestão sempre preenche.",
          de: "src/server/ingest.ts; src/server/db.ts grava -1 quando uma versão nova do banco precisa reler",
          para: "src/server/ingest.ts e src/server/fontes.ts",
        },
        mtime: {
          porque: "Data de mudança do arquivo na última leitura, em milissegundos desde 1970: pega a regravação que não mudou o tamanho. A ingestão sempre preenche.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts e src/server/fontes.ts",
        },
        offset: {
          porque: "Até onde o arquivo já foi lido, em bytes, nunca nulo: logo após a última linha completa (a pela metade espera a próxima leitura) ou, no arquivo lido inteiro, o tamanho dele.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts; src/server/tarefas.ts e src/server/agentes.ts, só para perceber que o cursor mudou",
        },
        line: {
          porque: "Contagem de linhas completas já lidas, nunca nula, para numerar as novas. Fica 0 em arquivo lido inteiro.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts e src/server/fontes.ts",
        },
        state: {
          porque: "Memória do leitor entre uma leitura e outra do mesmo arquivo (sessão, modelo do turno), em JSON redigido, nunca nula.",
          de: "src/server/ingest.ts, com o que src/server/adapters/codex.ts e src/server/adapters/claude-code.ts guardam",
          para: "src/server/ingest.ts, que o devolve ao leitor",
        },
        updated_at: {
          porque: "Hora em UTC em que o ponto de leitura foi gravado, nunca nula. O valor não aparece em tela: só entra na marca que percebe mudança.",
          de: "src/server/ingest.ts",
          para: "src/server/tarefas.ts e src/server/agentes.ts, só para perceber que o cursor mudou",
        },
        removed: {
          porque: "1 quando o arquivo já não existe na fonte e 0 no resto, nunca nulo: o que veio dele fica como histórico.",
          de: "src/server/ingest.ts, no fim de cada leitura",
          para: "src/server/metrics.ts, src/server/fontes.ts e src/server/etapas.ts",
        },
        tail: {
          porque: "Dois resumos do que já foi lido, o do fim e o de tudo, sem guardar o conteúdo: dizem se o arquivo só cresceu. Vazio pede releitura.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts e src/server/agentes.ts",
        },
        side: {
          porque: "Resumo do que o arquivo vizinho do subagente trouxe: se muda, ele é relido. Vazio sem vizinho ou enquanto a execução ainda não existe.",
          de: "src/server/ingest.ts",
          para: "src/server/ingest.ts",
        },
      },
    },
    ingest_issue: {
      porque: "Cada linha ou arquivo que a leitura não aproveitou: falha de leitura aparece e é contada, nunca some em silêncio.",
      colunas: {
        path: {
          porque: "Caminho do arquivo com o problema, nunca nulo e redigido, salvo na falha ao abrir, que guarda o caminho cru para conferir se ainda existe.",
          de: "src/server/ingest.ts",
          para: "src/server/fontes.ts, src/server/dashboard.ts e src/server/metrics.ts",
        },
        line: {
          porque: "Número da linha com o problema, nunca nulo; 1 quando o arquivo inteiro não abriu. Cada arquivo e linha guarda só o último motivo.",
          de: "src/server/ingest.ts",
          para: "src/server/fontes.ts e src/server/metrics.ts",
        },
        reason: {
          porque: "Motivo em texto, nunca nulo e sem o conteúdo da linha, com o nome do tipo desconhecido ou o código do erro quando há: agrupa os avisos iguais.",
          de: "src/server/ingest.ts, com o texto que cada adapter dá",
          para: "src/server/fontes.ts e src/server/metrics.ts",
        },
        ignored: {
          porque: "1 quando a linha foi pulada e 0 quando o problema pode mexer nos números, nunca nulo: só o segundo vira alerta no início.",
          de: "src/server/ingest.ts",
          para: "src/server/fontes.ts, src/server/dashboard.ts e src/server/metrics.ts",
        },
      },
    },
    meta: {
      porque: "Estados únicos do painel, que não são de nenhuma execução: um valor por chave, para não criar uma tabela para cada um.",
      colunas: {
        key:
          "O nome do estado. Existem: `orca` (cópia do que o Orca mostra), `orca_error_since` (desde quando ele falha), `orca_ausente` (o programa não existe), " +
          "`orca_proven` (criações que ele provou), `orca_worker_show_proofs` (provas lidas do `worker-show` do Orca), `soltos` (executores sem ligação e o motivo), `recusadas` (sessões que a Fábrica recusou), " +
          "`last_ingest` (última leitura), `derived_config` e `nascimentos_sha` (resumos do que já entrou na derivação), " +
          "`tokenomics_queued_v1` (releitura única já feita), `codigo_por_dia` (linhas de código por dia), `factory_home` (repositório que usa o id curto) " +
          "e `factory_first:` com o resumo da folha (a primeira tentativa vista).",
        value: "O valor do estado: texto simples, hora em UTC ou JSON, conforme a chave. Nunca é nulo: estado que não existe não tem linha.",
      },
    },
    item_evento: {
      porque: "Cópia só para leitura de cada acontecimento das tarefas do Orca: a conversa e o tempo em cada situação saem daqui, sem perguntar ao Orca a cada tela.",
      colunas: {
        item: "Identificador único da tarefa no Orca, nunca nulo: é ele que vale, porque o número é só o que se vê.",
        numero: "Número da tarefa que aparece na tela, nunca nulo, guardado junto para as contas por tarefa.",
        evento: "Identificador do acontecimento no Orca, nunca nulo: com a tarefa impede repetir a linha, e é de onde a próxima leitura continua.",
        ordem: {
          porque: "A parte numérica do identificador do acontecimento, nunca nula: ordena sem comparar texto, em que 10 viria antes de 9.",
          de: "src/server/adapters/orca.ts, que a calcula, e src/server/agile/conversas.ts, que a grava",
          para: "src/server/agile/conversas.ts, src/server/agile/trabalho.ts e src/server/composicao.ts",
        },
        em: "Hora em que aconteceu, em UTC, segundo o Orca, nunca nula: acontecimento sem hora válida não é gravado.",
        tipo: "Espécie do acontecimento como o Orca escreve (made, commented, status, edited, linked, wait_ended), nunca nula: diz como ler `dados`.",
        quem: "Quem fez, nunca nulo: `owner` é a pessoa, `orca` é o sistema, o id é o bot; vazio quando o Orca não diz.",
        dados: "Conteúdo do acontecimento em JSON, nunca nulo (`{}` sem nada), redigido por padrões. Ainda pode ter dado pessoal, por isso nunca sai do computador.",
      },
    },
    mudanca_situacao: {
      porque: "Cada mudança de situação de uma tarefa do Orca, sem nenhum texto do evento: serve de auditoria e diz desde quando uma vaga está livre.",
      colunas: {
        item: {
          porque: "Identificador único da tarefa no Orca, nunca nulo. Com o evento, é a chave.",
          de: "src/server/db.ts, por um gatilho a cada linha nova de `item_evento`",
          para: "src/server/vagas.ts",
        },
        numero: {
          porque: "Número da tarefa que aparece na tela, nunca nulo. Ninguém no painel o lê desta tabela.",
          de: "src/server/db.ts, copiado de `item_evento`",
          para: "ninguém no painel: fica para auditoria",
        },
        evento: {
          porque: "Identificador do acontecimento do Orca de onde a mudança veio, nunca nulo: leva à origem e desempata mudanças na mesma hora.",
          de: "src/server/db.ts, copiado de `item_evento`",
          para: "src/server/vagas.ts, na ordem das mudanças",
        },
        anterior: {
          porque: "Situação antes da mudança. Nula na criação da tarefa e quando o acontecimento não a informa. Ninguém no painel a lê.",
          de: "src/server/db.ts, tirada do conteúdo do evento",
          para: "ninguém no painel: fica para auditoria",
        },
        nova: {
          porque: "Situação depois da mudança, como o Orca escreve, nunca nula: diz quando uma tarefa ocupou ou soltou a vaga.",
          de: "src/server/db.ts, tirada do conteúdo do evento",
          para: "src/server/vagas.ts",
        },
        em: {
          porque: "Hora da mudança em UTC, copiada do acontecimento, nunca nula.",
          de: "src/server/db.ts, copiada de `item_evento`",
          para: "src/server/vagas.ts, que dá a hora em que a vaga ficou livre",
        },
        origem: {
          porque: "Quem mudou, nunca nulo: `owner` é a pessoa, `orca` é o sistema, o id é o bot. Ninguém no painel o lê.",
          de: "src/server/db.ts, copiado da coluna `quem` de `item_evento`",
          para: "ninguém no painel: fica para auditoria",
        },
      },
    },
  },

  arquivos: {
    "painel.jsonl": {
      porque: "O que o dono decide no quadro e o Orca não guarda (ordem, revisão, pontos, épicos e comentários), e o rascunho do supervisor com a decisão do dono sobre ele. Só cresce: a decisão antiga continua lá.",
      tipos: {
        ordem: {
          ...DO_PAINEL,
          id: ID_SEM_LEITOR,
          em: EM_SEM_LEITOR,
          moveu: {
            porque: "A tarefa que o dono arrastou, porque a lista sozinha não diz qual foi. Nulo quando ele voltou à ordem automática.",
            de: "src/server/painel-arquivo.ts, a última do trecho que subiu",
            para: "ninguém lê: fica para auditoria",
          },
          lista: {
            porque: "A ordem inteira depois da mudança, em números de tarefa: vale a da última linha, sem refazer as anteriores.",
            de: "src/lib/ordem.ts, que a calcula, e src/server/painel-arquivo.ts, que a grava",
            para: "src/server/quadro.ts e src/server/agile/arvore.ts",
          },
          coluna: {
            porque: "A coluna do quadro em que a pessoa agiu (planejada, andamento, esperando, erro ou concluida). Nulo quando o pedido não disse; a linha antiga pode vir sem o campo e segue a regra de antes.",
            de: "src/server/painel-arquivo.ts, que grava a coluna que a rota recebeu, ou nula quando o pedido não traz",
            para: "src/server/quadro.ts, que decide por coluna se a ordem é da pessoa",
          },
        },
        tag: {
          ...DO_PAINEL,
          id: ID_SEM_LEITOR,
          em: {
            porque: "Quando o dono pôs ou tirou a marca, em UTC: a tarefa em revisão mostra desde quando saiu do quadro.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/painel-arquivo.ts, que a entrega a src/server/tarefas.ts",
          },
          tarefa: "Número da tarefa marcada.",
          tag: "Qual marca. Hoje só existe `revisao`; o nome fica na linha para caber outra sem mudar o formato.",
          posta: "Verdadeiro quando a marca foi posta e falso quando foi tirada: tirar também é uma linha, nada é apagado.",
        },
        pontos: {
          ...DO_PAINEL,
          id: ID_SEM_LEITOR,
          em: {
            porque: "Quando o dono deu os pontos, em UTC: põe a mudança no lugar certo da conversa da tarefa.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/agile/arvore.ts e src/server/agile/conversas.ts",
          },
          tarefa: "Número da tarefa pontuada.",
          valor: "Os pontos que o dono deu. Nulo cancela a escolha, e volta a valer a conta da Fábrica.",
          escala: "A escala em que o valor foi dado, porque o mesmo número muda de sentido entre escalas. Nula no cancelamento; linha antiga não tem e vale Fibonacci.",
          antes: {
            porque: "Os pontos que a tela mostrava antes: a conversa diz de quanto para quanto sem refazer o passado.",
            de: "src/server/painel-arquivo.ts, com o valor que a tela manda e a rota confere",
            para: "src/server/agile/conversas.ts",
          },
          depois: {
            porque: "Os pontos que passaram a valer. No cancelamento, são os da Fábrica, por isso difere de `valor`.",
            de: "src/server/painel-arquivo.ts, com o valor que a tela manda e a rota confere",
            para: "src/server/agile/conversas.ts",
          },
        },
        "epico-da-tarefa": {
          ...DO_PAINEL,
          id: ID_SEM_LEITOR,
          em: {
            porque: "Quando o dono trocou o épico, em UTC: põe a mudança no lugar certo da conversa da tarefa.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/agile/arvore.ts e src/server/agile/conversas.ts",
          },
          tarefa: "Número da tarefa que mudou de épico.",
          valor: "A chave do épico escolhido. Nulo cancela a escolha, e volta a valer o do registro da Factory.",
          antes: {
            porque: "O épico que a tela mostrava antes: a conversa diz de qual para qual.",
            de: "src/server/painel-arquivo.ts, com a chave que a tela manda e a rota confere",
            para: "src/server/agile/conversas.ts",
          },
          depois: {
            porque: "O épico que passou a valer. No cancelamento, é o do registro, por isso difere de `valor`.",
            de: "src/server/painel-arquivo.ts, com a chave que a tela manda e a rota confere",
            para: "src/server/agile/conversas.ts",
          },
        },
        epico: {
          ...DO_PAINEL,
          id: ID_SEM_LEITOR,
          em: EM_SEM_LEITOR,
          chave: {
            porque: "O nome fixo do épico (`EP-7`), que as tarefas citam: o título pode se repetir entre factories.",
            de: "src/server/painel-arquivo.ts, o maior número entre os épicos do registro e os do painel, mais um",
            para: "src/server/painel-arquivo.ts e src/server/agile/arvore.ts",
          },
          factory: "De qual factory é o épico: uma tarefa só aceita épico da própria factory.",
          nome: "O nome que o dono deu, de até 70 letras, para caber no cartão.",
          objetivo: "Para que o épico existe, nas palavras do dono: aparece na página dele.",
          cor: "A cor do épico, pelo nome de uma lista fechada: a tela escolhe o tom do tema claro ou escuro.",
        },
        comentario: {
          ...DO_PAINEL,
          id: {
            porque: "Identidade única do comentário, para citá-lo sem depender da posição no arquivo.",
            de: "src/server/painel-arquivo.ts, sorteado a cada linha",
            para: "ninguém usa o valor: a leitura só confere que existe, e a conversa numera pela posição",
          },
          em: {
            porque: "Quando o dono comentou, em UTC: põe o comentário entre os do Orca, na ordem certa.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/agile/conversas.ts",
          },
          tarefa: "Número da tarefa comentada.",
          texto: {
            porque: "O que o dono escreveu, sem espaços nas pontas e já redigido: o painel guarda porque não escreve no Orca.",
            de: "src/server/comentarios.ts, que redige, e src/server/painel-arquivo.ts, que grava",
            para: "src/server/agile/conversas.ts",
          },
        },
        rascunho: {
          ...DO_PAINEL,
          quem: {
            porque: "Autor do rascunho: o supervisor, não o dono. Só essa linha tem outro autor.",
            de: "src/server/painel-arquivo.ts, fixo em `supervisor`",
            para: "src/server/painel-arquivo.ts, que só aceita o rascunho com quem = supervisor",
          },
          id: {
            porque: "Identidade única do rascunho: a decisão do dono cita este id para dizer qual rascunho decidiu.",
            de: "src/server/painel-arquivo.ts, sorteado a cada linha",
            para: "src/server/agile/conversas.ts, que junta a decisão ao rascunho pelo id",
          },
          em: {
            porque: "Quando o supervisor deixou o rascunho, em UTC: é a hora em que ele aparece como aguardando.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/agile/conversas.ts",
          },
          tarefa: "Número da tarefa do rascunho.",
          texto: {
            porque: "O que o supervisor propõe ao dono, já redigido antes de gravar: não vira fala do supervisor sem o ok do dono.",
            de: "scripts/rascunho.ts, que redige e confere, e src/server/painel-arquivo.ts, que grava",
            para: "src/server/agile/conversas.ts, que mostra o rascunho como aguardando ou, com o ok, como fala",
          },
        },
        decisao: {
          ...DO_PAINEL,
          id: {
            porque: "Identidade única da decisão, para citá-la sem depender da posição no arquivo.",
            de: "src/server/painel-arquivo.ts, sorteado a cada linha",
            para: "ninguém usa o valor: a leitura só confere que existe",
          },
          em: {
            porque: "Quando o dono decidiu, em UTC: a fala publicada entra na conversa depois do último acontecimento do Orca com hora menor ou igual.",
            de: "src/server/painel-arquivo.ts, pelo relógio do servidor",
            para: "src/server/agile/conversas.ts",
          },
          tarefa: "Número da tarefa do rascunho decidido.",
          rascunho: {
            porque: "O id do rascunho que a decisão responde: é ele que liga a decisão ao texto certo.",
            de: "src/server/painel-arquivo.ts, com o id que a rota recebe e confere",
            para: "src/server/agile/conversas.ts, que junta a decisão ao rascunho pelo id",
          },
          decisao: {
            porque: "Publicar ou não publicar, como o dono disse: só `publicar` põe o rascunho na conversa como fala do supervisor.",
            de: "src/server/painel-arquivo.ts, com o valor que a rota recebe e confere",
            para: "src/server/agile/conversas.ts, que põe a fala só quando vale `publicar`",
          },
        },
      },
    },
    "sprints.jsonl": {
      porque: "A vida das sprints de cada factory (início, entradas, saídas e revisão). Só cresce: a revisão fechada fica como era no dia.",
      tipos: {
        "sprint-iniciou": {
          ...DA_SPRINT,
          em: {
            porque: "Quando a sprint começou de verdade, em UTC: história que entra depois disso é marcada como entrada no meio.",
            de: "src/server/agile/sprints.ts, pelo relógio do servidor",
            para: "src/server/agile/sprints.ts, que a passa a src/lib/sprint-pertenca.ts",
          },
        },
        "historia-entrou": {
          ...DA_SPRINT,
          em: {
            porque: "Quando a história entrou, em UTC: comparada com o início, diz se entrou no meio da sprint.",
            de: "src/server/agile/sprints.ts, pelo relógio do servidor",
            para: "src/lib/sprint-pertenca.ts",
          },
          historia: "Número da tarefa que entrou na sprint.",
        },
        "historia-saiu": {
          ...DA_SPRINT,
          em: {
            porque: "Quando a história saiu, em UTC. A ordem que vale é a das linhas no arquivo, não esta hora.",
            de: "src/server/agile/sprints.ts, pelo relógio do servidor",
            para: "ninguém usa o valor: a leitura só confere que é uma hora; fica para auditoria",
          },
          historia: "Número da tarefa que saiu da sprint.",
        },
        "sprint-fechou": {
          ...DA_SPRINT,
          em: {
            porque: "Quando a sprint foi fechada, em UTC: é a data da revisão.",
            de: "src/server/agile/sprints.ts, pelo relógio do servidor",
            para: "src/server/agile/sprints.ts, que a entrega como a hora do fechamento",
          },
          feitas: {
            porque: "As histórias concluídas no dia do fechamento, copiadas: a revisão não muda se a tarefa mudar depois.",
            de: "src/server/agile/sprints.ts, as da coluna `concluida`",
            para: "src/components/Agile.tsx e src/lib/projeto.ts",
          },
          "feitas[].numero": "Número da tarefa concluída.",
          "feitas[].titulo": "Título da tarefa no dia, porque ele pode mudar depois.",
          "feitas[].pontos": "Pontos da tarefa no dia, para o total entregue não mudar. Nulo quando não tinha.",
          naoTerminadas: {
            porque: "As histórias que não acabaram, com o destino de cada uma: a próxima sprint começa pelas que passam adiante.",
            de: "src/server/agile/sprints.ts, as de qualquer outra coluna, menos as canceladas",
            para: "src/lib/sprint-pertenca.ts e src/components/Agile.tsx",
          },
          "naoTerminadas[].numero": "Número da tarefa que não terminou.",
          "naoTerminadas[].titulo": "Título da tarefa no dia, porque ele pode mudar depois.",
          "naoTerminadas[].pontos": "Pontos da tarefa no dia, para saber quanto ficou por fazer. Nulo quando não tinha.",
          "naoTerminadas[].coluna": "Em que coluna do quadro a tarefa estava: diz se parou no começo ou quase no fim.",
          "naoTerminadas[].destino": "Para onde o dono a mandou: `proxima` leva à sprint seguinte e `backlog` a devolve à fila.",
        },
      },
    },
    "rituais.jsonl": {
      porque: "O que o dono mudou na agenda de cada sprint. Guarda só as mudanças: os rituais padrão são calculados. Só cresce, para poder desfazer.",
      tipos: {
        "ritual-aceito": DO_RITUAL,
        "ritual-cancelado": DO_RITUAL,
        "ritual-apagado": DO_RITUAL,
        "ritual-desfeito": DO_RITUAL,
        "ritual-editado": {
          ...DO_RITUAL,
          campos: "Só o que o dono mudou no cartão: o que não está aqui continua no padrão.",
          "campos.dia": "O novo dia do ritual, no formato AAAA-MM-DD.",
          "campos.inicio": "A nova hora de começo, em minutos desde a meia-noite de São Paulo.",
          "campos.duracao": "A nova duração, em minutos.",
          "campos.titulo": "O título que o dono deu no lugar do padrão. Nulo volta ao padrão.",
          "campos.pauta": "O que o dono quer tratar no ritual. Nulo quando não há pauta.",
        },
      },
    },
    "subtarefas.jsonl": {
      porque: "Os passos menores que o dono cria dentro de uma história e o Orca não tem. Só cresce: cada linha é a subtarefa inteira, e vale a última de cada número.",
      tipos: {
        linha: {
          id: {
            porque: "Número da subtarefa: diz de qual delas a linha é a versão mais nova.",
            de: "src/server/agile/subtarefas.ts, o maior já usado mais um",
            para: "src/server/agile/subtarefas.ts e src/app/api/agile/subtarefas/route.ts",
          },
          historia: "Número da tarefa a que a subtarefa pertence. Não muda depois de criada.",
          nome: "O que há para fazer, nas palavras do dono.",
          prazo: "O dia combinado, no formato AAAA-MM-DD. Nulo quando não há prazo.",
          pontos: "O tamanho dado à subtarefa. Não soma no épico, para não contar duas vezes os da história. Nulo quando não foi dado.",
          escala: "A escala em que os pontos foram dados. Nula junto com eles.",
          situacao: "Em que pé está: `planejada`, `andamento` ou `concluida`.",
          pessoa: "Número do cadastro de quem cuida. Só o número: o nome fica em `pessoas.json`. Nulo quando ninguém cuida.",
        },
      },
    },
    "esperas.jsonl": {
      porque: "Por que cada tarefa encerrada levou o tempo que levou, já calculado, para a tela não esperar a conta. Só cresce, e leva só números, horas e listas fechadas.",
      tipos: {
        linha: {
          v: "Versão do formato da linha, para um formato futuro não ser lido como este. Hoje é 1.",
          conta: {
            porque: "Versão da conta que gerou a linha: conta nova deixa a linha antiga sem valer, e a tarefa é refeita.",
            de: "src/server/esperas-guardadas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          tarefa: "Número da tarefa analisada. Vale a última linha de cada uma.",
          fechadaEm: {
            porque: "O fechamento que a linha analisou: reaberta e fechada de novo, a linha deixa de valer.",
            de: "src/server/esperas-guardadas.ts, do closedAt do item do Orca",
            para: "src/server/esperas-guardadas.ts",
          },
          em: {
            porque: "Quando a linha foi gravada, em UTC.",
            de: "src/server/esperas-guardadas.ts, pelo relógio do servidor",
            para: "src/server/esperas-guardadas.ts",
          },
          inicio: "Começo do relógio da tarefa, em UTC. Nulo sem relógio.",
          fim: "Fim do relógio da tarefa, em UTC. Nulo sem relógio.",
          totalMs: {
            porque: "Tempo total da tarefa em milissegundos. Nulo sem relógio, nunca zero.",
            de: "src/server/esperas-guardadas.ts, com a conta de src/server/esperas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          porMotivo: {
            porque: "Quanto do tempo cada motivo levou, em milissegundos; a soma é o total.",
            de: "src/server/esperas-guardadas.ts, com a conta de src/server/esperas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          "porMotivo.agente": "Tempo com agente trabalhando.",
          "porMotivo.conversa-com-bot": "Tempo em conversa com o bot.",
          "porMotivo.pessoa": "Tempo esperando a resposta da pessoa responsável.",
          "porMotivo.pausa": "Tempo em pausa pedida.",
          "porMotivo.outra-tarefa": "Tempo esperando outra tarefa.",
          "porMotivo.vaga": "Tempo esperando vaga na máquina.",
          "porMotivo.sem-motivo": "Tempo que os registros não explicam.",
          causaMaior: {
            porque: "A maior espera, fora o trabalho e a conversa. Nula quando não houve.",
            de: "src/server/esperas-guardadas.ts, com a conta de src/server/esperas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          melhoriaMs: {
            porque: "Quanto tempo a causa que ganha sugestão levou. Nulo sem sugestão.",
            de: "src/server/esperas-guardadas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          melhoriaTarefa: "A tarefa esperada por mais tempo, quando a sugestão é sobre ela. Nulo nos outros casos.",
          intervalos: {
            porque: "A linha do tempo da tarefa, sem buraco nem sobreposição.",
            de: "src/server/esperas-guardadas.ts, com a conta de src/server/esperas.ts",
            para: "src/server/esperas-guardadas.ts",
          },
          "intervalos[].inicio": "Começo do trecho, em UTC.",
          "intervalos[].fim": "Fim do trecho, em UTC.",
          "intervalos[].motivo": "O motivo do trecho, de uma lista fechada.",
          "intervalos[].esperado": "O papel de quem era esperado, de uma lista fechada. Nulo quando não se esperava ninguém.",
          "intervalos[].tarefa": "Número da tarefa esperada, só no trecho de outra tarefa.",
          nanoUsd: "Custo da análise em nano dólar. É sempre zero: nenhuma chamada de modelo entra na conta.",
        },
      },
    },
    "pessoas.json": {
      porque: "Cadastro das pessoas das histórias. É dado pessoal: fica fora do repositório e é reescrito inteiro, para que apagar alguém o tire mesmo do arquivo.",
      tipos: {
        linha: {
          proximo: {
            porque: "O número do próximo cadastro: o de quem foi apagado não volta, e uma subtarefa antiga não passa para outra pessoa.",
            de: "src/app/api/agile/pessoas/route.ts, que soma um a cada cadastro",
            para: "src/server/agile/pessoas.ts e src/app/api/agile/pessoas/route.ts",
          },
          pessoas: "Os cadastros, na ordem em que foram feitos.",
          "pessoas[].id": {
            porque: "Número da pessoa: as subtarefas a citam por ele, sem repetir dado pessoal.",
            de: "src/app/api/agile/pessoas/route.ts, com o valor de `proximo`",
            para: "src/app/api/agile/subtarefas/route.ts e src/server/agile/pessoas.ts",
          },
          "pessoas[].nome": "Dado pessoal: como a pessoa é chamada na tela.",
          "pessoas[].papel": "Dado pessoal: o que a pessoa faz no trabalho, para saber a quem procurar.",
          "pessoas[].contato": "Dado pessoal: como falar com ela. É opcional: nulo quando não há.",
        },
      },
    },
    "ligado.json": {
      porque: "A chave do Vigia: o painel grava a cada clique e o agente obedece. Sem o arquivo, ele fica desligado.",
      tipos: {
        linha: {
          ligado: "Se o dono quer o Vigia trabalhando. Só o valor verdadeiro liga.",
          desde: {
            porque: "Quando foi o último clique, em UTC: a tela diz há quanto tempo está ligado e separa ligando de sem sinal.",
            de: "src/server/vigia.ts, pelo relógio do servidor",
            para: "src/server/vigia.ts e src/components/Vigia.tsx",
          },
        },
      },
    },
    "reconcile.json": {
      porque: "O resultado da conferência do banco com um segundo leitor, escrito à parte: mostra onde os dois discordam. Cada rodada substitui a anterior.",
      tipos: {
        linha: {
          ok: {
            porque: "Verdadeiro quando os dois leitores concordam em tudo. As fontes externas não mudam este valor.",
            de: "scripts/reconcile.ts",
            para: SEM_LEITOR_NO_PAINEL,
          },
          diffs: {
            porque: "Cada discordância entre o banco e o segundo leitor: é a lista do que investigar.",
            de: "scripts/reconcile.ts, com o que tests/oracle/reconcile.py leu",
            para: SEM_LEITOR_NO_PAINEL,
          },
          "diffs[].externalId": "A execução em que os dois discordam.",
          "diffs[].field": "O que difere: um campo, a sessão inteira (`session`) ou uma ligação (`edge.` e o tipo).",
          "diffs[].app": "O que o banco do painel tem. Nulo quando não tem.",
          "diffs[].oracle": "O que o segundo leitor achou na fonte. Nulo quando não achou.",
          external: {
            porque: "As comparações com fontes externas que não bateram ou não puderam ser feitas: informam, sem reprovar.",
            de: "scripts/reconcile.ts, as de `checked` com diferença que não é zero",
            para: SEM_LEITOR_NO_PAINEL,
          },
          "external[].externalId": "A execução comparada.",
          "external[].source": "Qual fonte externa: `cost-state`, do Claude Code, ou `codex-state`, do Codex.",
          "external[].app": "O valor do painel: dólares em `cost-state`, tokens em `codex-state`. Nulo quando ele não tem dado, nunca zero.",
          "external[].reference": "O valor que a fonte externa anotou, na mesma unidade. Nulo quando ela não anotou.",
          "external[].diff": {
            porque: "A diferença entre os dois valores. Nula quando falta um deles, para não parecer que bateu.",
            de: "scripts/reconcile.ts; a do Claude Code vem de src/server/metrics.ts",
            para: SEM_LEITOR_NO_PAINEL,
          },
          "external[].missing": "Quantas chamadas ficaram sem dado: a soma do painel é parcial. Ausente quando não falta nenhuma.",
          checked: {
            porque: "Todas as comparações com fontes externas, também as que bateram: prova o que foi conferido.",
            de: "scripts/reconcile.ts",
            para: SEM_LEITOR_NO_PAINEL,
          },
          "checked[].externalId": "A execução comparada.",
          "checked[].source": "Qual fonte externa: `cost-state`, do Claude Code, ou `codex-state`, do Codex.",
          "checked[].app": "O valor do painel: dólares em `cost-state`, tokens em `codex-state`. Nulo quando ele não tem dado, nunca zero.",
          "checked[].reference": "O valor que a fonte externa anotou, na mesma unidade. Nulo quando ela não anotou.",
          "checked[].diff": {
            porque: "A diferença entre os dois valores. Zero é que bateu; nula, que faltou um deles.",
            de: "scripts/reconcile.ts; a do Claude Code vem de src/server/metrics.ts",
            para: SEM_LEITOR_NO_PAINEL,
          },
          "checked[].missing": "Quantas chamadas ficaram sem dado: a soma do painel é parcial. Ausente quando não falta nenhuma.",
        },
      },
    },
    "horas.json": {
      porque: "O total de horas da factory do painel na última versão: os README mostram o mesmo número, e um teste confere que não ficou velho.",
      tipos: {
        linha: {
          versao: {
            porque: "A versão do painel a que as horas se referem: versão nova sem horas novas reprova.",
            de: "scripts/horas.ts, lida do pacote",
            para: "tests/unit/docs.spec.ts, que a compara com os README",
          },
          horas: {
            porque: "Horas de trabalho somadas da factory, como número: a formatação fica para cada idioma.",
            de: "scripts/horas.ts, com a conta de src/server/horas.ts",
            para: "tests/unit/docs.spec.ts, que as compara com os README",
          },
          data: {
            porque: "O dia da conta, no calendário de São Paulo e no formato AAAA-MM-DD.",
            de: "scripts/horas.ts",
            para: "tests/unit/docs.spec.ts, que a compara com os README",
          },
        },
      },
    },
    "planos/<impressao>.jsonl": {
      porque: "Cada plano aceito da aba Agile: a proposta conferida de novo e gravada inteira, um arquivo por conteúdo. Quem grava é o serviço de planos (src/server/agile/planos.ts), e só ele. Só cresce: cada plano vira um arquivo novo, e um arquivo já gravado nunca é trocado nem apagado pelo painel.",
      tipos: {
        linha: {
          id: {
            porque: "Impressão do conteúdo (sha256 da spec e dos itens): a mesma proposta aceita de novo tem o mesmo id, e é o nome do arquivo. Por isso o aceite repetido não cria outro plano.",
            de: "src/server/agile/planos.ts, pelo hash do conteúdo no aceite",
            para: "src/server/agile/planos.ts, na listagem, e src/app/api/agile/planos/route.ts, que a devolve no GET",
          },
          itens: {
            porque: "Os itens do plano, na ordem da proposta conferida. Cada item guarda: tipo (`epico`, `historia` ou `sub-historia`), id, titulo, resumo, pontos, prontoQuando, pai (nulo quando não tem), dependeDe, ordem, motivo e referencias (trechos literais da spec). Nada além destes campos entra.",
            de: "src/server/agile/planos.ts, com a proposta que a rota recebe e que src/server/agile/proposta.ts confere antes de gravar",
            para: "src/server/agile/planos.ts, na listagem, e src/app/api/agile/planos/route.ts, que a devolve no GET",
          },
          em: {
            porque: "Quando o aceite gravou o plano, em UTC. Um aceite repetido devolve esta mesma hora, e a listagem ordena por ela.",
            de: "src/server/agile/planos.ts, pelo relógio do servidor",
            para: "src/server/agile/planos.ts, que ordena a listagem",
          },
          origem: {
            porque: "Dentro de origem, só `impressaoSpec`: a impressão (sha256) da spec. O texto da spec não é guardado, para o plano não carregar o pedido inteiro.",
            de: "src/server/agile/planos.ts, pelo hash da spec no aceite",
            para: "src/server/agile/planos.ts, que confere a forma na leitura e a devolve no GET",
          },
        },
      },
    },
    "factory-toolkit/": {
      porque: "Cópia auditável de uma tag da Factory. O roteiro scripts/factory-toolkit.mjs prepara a pasta a partir da tag e de um manifesto; verify confere a cópia. A fonte é lida com Git, sem executar conteúdo da fonte.",
      tipos: {},
    },
  },
} satisfies Catalogo;
