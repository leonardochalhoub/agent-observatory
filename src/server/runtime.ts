// Um banco e um vigia por processo. No globalThis porque instrumentation e cada rota são empacotados à parte.
import { loadConfig, type Config } from "./config";
import { openDb, type Db } from "./db";
import { lerDeclaracao } from "./factories";
import { aquece, BASE, criaProntas, type Corpo, type Prontas, type Pronta } from "./prontas";
import { caminhoDoArquivo, gravaArquivo, leArquivo, versaoDoBuild } from "./respostas-arquivo";
import { basename, dirname, join } from "node:path";
import { Worker } from "node:worker_threads";

type Listener = (runIds: number[]) => void;
interface Runtime {
  db: Db;
  config: Config;
  listeners: Set<Listener>;
  /** só no processo do servidor: dentro da linha à parte não há (ver `aquiMesmo`) */
  prontas?: Prontas;
  /** as da aba Desempenho e a tabela da lista de Traces, com fila e linha próprias */
  naHora?: Prontas;
  /** a página de cada tarefa (`/api/tarefas/<n>`) e a Tempo e custo dela (`/composicao`), com fila e linha próprias: não espera as contas das outras telas */
  tarefas?: Prontas;
  /** a Tokenomics com recorte e as factories com período, com fila e linha próprias: uma conta presa na fila comum não as segura */
  tokenomics?: Prontas;
  /** os pedidos leves da página (spec e árvore), com fila e linha próprias: não esperam conta pesada nem travam a linha principal */
  leves?: Prontas;
  /** faixa, siglas e caminho, do topo de toda página: fila e linha próprias, e a guardada sai na hora */
  topo?: Prontas;
  /** a comparação de tempo de todas as tarefas: fila e linha próprias, guardada também num arquivo que sobrevive à troca de versão */
  comparacao?: Prontas;
}

const store = globalThis as typeof globalThis & { observatory?: Runtime };

/** As contas aquecidas ao ligar, nesta ordem. A tabela de Traces e as de DA_HORA têm a fila da hora. */
const DESEMPENHO = "/api/desempenho";
const AGILE = "/api/agile";
const AGILE_TRABALHO = "/api/agile/trabalho";
/** A página de uma tarefa não depende do número: toda `?tarefa=<n>` válida usa esta mesma resposta pronta. */
export const PAGINA_DA_TAREFA = `${AGILE}?tarefa=0`;
const CAMADAS = "/api/tokenomics/camadas";
const DA_HORA = [DESEMPENHO, AGILE, AGILE_TRABALHO, CAMADAS];
const TRACES = "/interno/traces";
/** Quem trabalha agora, no topo de toda página. */
const FAIXA = "/api/faixa";
const SIGLAS = "/api/siglas";
/** O que o topo da página pede. */
const DO_TOPO = [FAIXA, SIGLAS, "/api/caminho"];
/** Sobe quando a forma do JSON de faixa, siglas ou caminho muda: o arquivo de outra forma não é lido. */
const FORMATO_DO_TOPO = "topo-1";
/** O topo guardado em arquivo vale um dia, também de um build para o outro; a hora dele vai junto na resposta. */
const VALE_TOPO_MS = 24 * 60 * 60_000;
/** As rotas cuja resposta leva no JSON, em `dadosDe`, a hora real dela. */
const COM_HORA = [...DO_TOPO, "/api/comparacao-tempo"];
/** A conta geral da comparação de tempo: só a linha à parte conhece este endereço. */
export const COMPARACAO_GERAL = "/interno/comparacao";
/** Sobe quando a forma ou a regra da conta geral muda: o arquivo de outra forma não é lido. */
const FORMATO_DA_COMPARACAO = "comparacao-1";
/** A comparação guardada em arquivo vale um dia; a hora dela vai junto na resposta. */
const VALE_COMPARACAO_MS = 24 * 60 * 60_000;
/** Ao ligar, a conta da comparação espera este tempo: ela leva minutos, e as telas vêm primeiro. */
const ESPERA_DA_COMPARACAO_MS = 5 * 60_000;
/** O que a página da Tokenomics pede: o recorte e as factories de cada período. Vêm primeiro no aquecimento e na volta. */
const DA_PAGINA = ["semana", "dia", "mes"].flatMap((periodo) => [`/api/tokenomics?periodo=${periodo}&recorte=1`, `/api/factories?periodo=${periodo}`]);
const OITO = [
  ...DA_PAGINA,
  FAIXA,
  "/api/dashboard?periodo=semana",
  TRACES,
  "/api/quadro?periodo=semana",
  "/api/finops?period=mes",
  "/api/runs?limit=50",
  `${DESEMPENHO}?periodo=mes`,
  AGILE,
  AGILE_TRABALHO,
  "/api/tokenomics",
  PAGINA_DA_TAREFA,
];

/**
 * Os endereços da tela das camadas: o nível `tudo` dos três períodos e, em `semana` e `mes`, o de cada factory, na ordem dada.
 * `periodo` vem antes de `camada` e não há `factory`: é a forma que a tela pede (src/components/tokenomics/camadas.tsx).
 */
export function urlsDeCamadas(ids: string[]): string[] {
  const endereco = (periodo: string, camada: string) => `${CAMADAS}?periodo=${periodo}&camada=${camada}`;
  const urls = [
    ...["dia", "semana", "mes"].map((periodo) => endereco(periodo, "tudo")),
    ...ids.flatMap((id) => ["semana", "mes"].map((periodo) => endereco(periodo, `f${id}`))),
  ];
  return [...new Set(urls)];
}

/** O detalhe de uma tarefa e a Tempo e custo dela (`/composicao`): a lista e as outras subrotas ficam de fora. */
const ehDeTarefa = (alvo: string): boolean => /^\/api\/tarefas\/\d+(\/composicao)?(\?|$)/.test(alvo);

/** A fila que `aquece` usa para um endereço: a da hora (Traces e as de DA_HORA), a das tarefas, a da Tokenomics ou a normal. */
const ehDaHora = (alvo: string): boolean => alvo === TRACES || DA_HORA.some((p) => alvo.startsWith(p));
/** A Tokenomics com `recorte` (a rota só vê se o parâmetro existe) e as factories com `periodo`: fila própria que responde a guardada na hora. */
const ehDaTokenomics = (alvo: string): boolean => {
  const { pathname, searchParams } = new URL(alvo, BASE);
  return (pathname === "/api/tokenomics" && searchParams.has("recorte")) || (pathname === "/api/factories" && searchParams.has("periodo"));
};

/** Os pedidos leves da página de uma tarefa ou de uma execução: spec e árvore. A comparação de tempo é conta pesada e fica fora. */
const ehDaPagina = (alvo: string): boolean => /^\/api\/(tarefas\/\d+\/spec|runs\/\d+\/tree)(\?|$)/.test(alvo);

/** Faixa, siglas e caminho: a fila do topo, que responde a guardada na hora. */
const ehDoTopo = (alvo: string): boolean => DO_TOPO.includes(new URL(alvo, BASE).pathname);

/**
 * As sete filas. Cada resposta 200 guardada regrava o arquivo ao lado do banco com as respostas delas; a do topo e a da
 * comparação têm o arquivo delas, que não muda com a versão do build. `gravou()` diz se a última gravação deu certo.
 */
function criaFilas(dbPath: string, avisa: () => void) {
  const caminho = caminhoDoArquivo(dbPath);
  const versao = versaoDoBuild(process.cwd());
  let gravado = false;
  /** Regrava o arquivo com as respostas guardadas das filas, menos a da comparação. */
  const grava = () => {
    gravado = gravaArquivo(caminho, versao, [...prontas.guardadas(), ...naHora.guardadas(), ...tarefas.guardadas(), ...tokenomics.guardadas(), ...leves.guardadas()]);
  };
  const prontas = criaProntas(linhaPesada(dbPath), avisa, Date.now, false, grava);
  const naHora = criaProntas(linhaPesada(dbPath), avisa, Date.now, true, grava);
  const tarefas = criaProntas(linhaPesada(dbPath), avisa, Date.now, false, grava);
  // responde com a guardada de qualquer idade, como as da hora: a página não espera a conta nova
  const tokenomics = criaProntas(linhaPesada(dbPath), avisa, Date.now, true, grava);
  const leves = criaProntas(linhaPesada(dbPath), avisa, Date.now, false, grava);
  const arquivoDoTopo = join(dirname(caminho), `topo-${basename(caminho)}`);
  const topo = criaProntas(linhaPesada(dbPath), avisa, Date.now, true, () => {
    gravado = gravaArquivo(arquivoDoTopo, FORMATO_DO_TOPO, topo.guardadas());
  });
  const arquivoDaComparacao = join(dirname(caminho), `comparacao-${basename(caminho)}`);
  // sem aviso às telas: a página pede a comparação uma vez, e a próxima visita leva a conta nova
  const comparacao = criaProntas(linhaPesada(dbPath), () => {}, Date.now, true, () => {
    gravaArquivo(arquivoDaComparacao, FORMATO_DA_COMPARACAO, comparacao.guardadas());
  });
  return { caminho, versao, arquivoDoTopo, arquivoDaComparacao, prontas, naHora, tarefas, tokenomics, leves, topo, comparacao, gravou: () => gravado };
}

/**
 * A volta antes da troca (`OBS_SO_CONTAS=1`): sem ingestão, vigia nem `aquece`. Pede uma conta nova para cada endereço, uma por vez,
 * na fila que `aquece` usaria; a conta que falha é pulada. Sai com 0 se alguma saiu e a última gravação deu certo; senão, com 1.
 */
async function voltaDasContas(alvos: string[], filaDo: (alvo: string) => Prontas, gravou: () => boolean): Promise<void> {
  let saiu = 0;
  for (const alvo of alvos) {
    try {
      if ((await filaDo(alvo).atualiza(BASE + alvo)).status === 200) saiu++;
    } catch {
      // a conta que falha é pulada; sem o erro: pode citar caminho ou conteúdo
    }
  }
  process.exit(saiu > 0 && gravou() ? 0 : 1);
}

/** O banco, as filas e o vigia do processo, criados na primeira chamada. */
export function runtime(): Runtime {
  if (!store.observatory) {
    const volta = process.env.OBS_SO_CONTAS === "1";
    const dbPath = process.env.OBS_DB || "data/obs.db";
    let config: Config;
    let db: Db;
    try {
      config = loadConfig();
      db = openDb(dbPath, { readOnly: volta });
    } catch (e) {
      if (!volta) throw e;
      // a volta sem banco sai com 1; sem o erro: pode citar caminho
      process.exit(1);
    }
    const listeners = new Set<Listener>();
    const avisa = () => listeners.forEach((l) => l([]));
    const { caminho, versao, arquivoDoTopo, arquivoDaComparacao, prontas, naHora, tarefas, tokenomics, leves, topo, comparacao, gravou } = criaFilas(dbPath, avisa);
    store.observatory = { db, config, listeners, prontas, naHora, tarefas, tokenomics, leves, topo, comparacao };
    // as camadas vêm depois das dez de OITO; os ids saem da declaração (`lerDeclaracao`, só o arquivo, sem banco) ao ligar. Se ela lançar, sobe só com OITO
    let camadas: string[] = [];
    try {
      camadas = urlsDeCamadas(lerDeclaracao().declaradas.map((d) => d.id));
    } catch {
      // sem o erro: pode citar caminho
      camadas = [];
    }
    const alvos = [...OITO, ...camadas];
    /** A fila de cada endereço, a mesma que o pedido e o aquecimento usam. */
    const filaDo = (alvo: string): Prontas => (ehDaHora(alvo) ? naHora : ehDeTarefa(alvo) ? tarefas : ehDaTokenomics(alvo) ? tokenomics : ehDoTopo(alvo) ? topo : ehDaPagina(alvo) ? leves : prontas);
    if (volta) {
      void voltaDasContas(alvos, filaDo, gravou);
      return store.observatory;
    }
    // o arquivo da mesma versão entra nas filas antes de aquecer: cada resposta vai para a fila que `aquece` usaria
    for (const g of leArquivo(caminho, versao, Date.now())) {
      if (g.url.startsWith(`${BASE}/`)) filaDo(g.url.slice(BASE.length)).semeia([g]);
    }
    // o topo vale de uma versão para outra: depois de atualizar o site, a primeira visita não espera a conta
    for (const g of leArquivo(arquivoDoTopo, FORMATO_DO_TOPO, Date.now(), VALE_TOPO_MS)) {
      if (g.url.startsWith(`${BASE}/`) && ehDoTopo(g.url)) topo.semeia([g], VALE_TOPO_MS);
    }
    // a comparação vale de uma versão para outra: a conta dela leva minutos, e a guardada sai com a hora dela
    const gerais = leArquivo(arquivoDaComparacao, FORMATO_DA_COMPARACAO, Date.now(), VALE_COMPARACAO_MS);
    comparacao.semeia(gerais.filter((g) => g.url === BASE + COMPARACAO_GERAL), VALE_COMPARACAO_MS);
    let ending = false;
    process.once("exit", () => (ending = true));
    /** Liga a linha da ingestão, que envelhece as respostas a cada mudança e religa se cair. */
    const start = () => {
      const worker = new Worker(new URL("./ingest-worker.ts", import.meta.url), { workerData: { dbPath, config } });
      worker.on("message", (ids: number[]) => {
        // a mudança entra antes do aviso: quem pedir por causa dele já não recebe a resposta velha
        prontas.mudou();
        naHora.mudou();
        tarefas.mudou();
        tokenomics.mudou();
        leves.mudou();
        topo.mudou();
        comparacao.mudou();
        listeners.forEach((l) => l(ids));
      });
      worker.unref();
      let restarted = false;
      const again = () => {
        if (restarted || ending) return;
        restarted = true;
        // sem a mensagem do erro: pode citar caminho
        console.error("ingestão parou; reiniciando");
        setTimeout(start, 1_000).unref();
      };
      worker.on("error", again);
      worker.on("exit", again);
    };
    start();
    // já ao ligar: a 1ª conta de tarefa de uma linha lê os pedidos de todas as execuções. A tarefa 0 não existe (404, nada é guardado)
    tarefas.atualiza(`${BASE}/api/tarefas/0`).catch(() => {});
    // o mesmo para a spec: sem isto a 1ª spec de uma tarefa paga a leitura fria da linha das leves
    leves.atualiza(`${BASE}/api/tarefas/0/spec`).catch(() => {});
    aquece(alvos.map((alvo) => ({ fila: filaDo(alvo), url: BASE + alvo })));
    // à parte e depois: a comparação não disputa a máquina com o aquecimento das telas
    setTimeout(() => aquece([{ fila: comparacao, url: BASE + COMPARACAO_GERAL }]), ESPERA_DA_COMPARACAO_MS).unref();
  }
  return store.observatory;
}

/** Dentro da linha à parte: só o banco. Sem respostas prontas e sem vigia, senão a linha abriria outro vigia e se chamaria em círculo. */
export function aquiMesmo(db: Db, config: Config = loadConfig()): void {
  store.observatory = { db, config, listeners: new Set<Listener>() };
}

// A linha à parte: um Worker que faz as contas pesadas, uma mensagem por vez, com a própria conexão do banco.
interface Feita {
  id: number;
  status: number;
  corpo: string;
}
/** Cada chamada é uma linha independente: a queda ou a demora de uma não chega à outra. */
function linhaPesada(dbPath: string): (url: string) => Promise<Corpo> {
  const aguardam = new Map<number, { ok: (c: Corpo) => void; falha: (e: unknown) => void }>();
  let linha: Worker | undefined;
  let seq = 0;

  const criaLinha = (): Worker => {
    const worker = new Worker(new URL("./respostas-worker.ts", import.meta.url), { workerData: { dbPath } });
    worker.unref();
    worker.on("message", ({ id, status, corpo }: Feita) => {
      const quem = aguardam.get(id);
      aguardam.delete(id);
      quem?.ok({ status, corpo });
    });
    let caiu = false;
    // se a linha sai no meio, as contas em curso falham (quem pediu faz a sua ali) e a próxima abre outra linha
    const cai = () => {
      if (caiu) return;
      caiu = true;
      if (linha === worker) linha = undefined;
      for (const quem of aguardam.values()) quem.falha(new Error("linha das contas pesadas saiu"));
      aguardam.clear();
    };
    worker.on("error", () => {
      // sem a mensagem do erro: pode citar caminho ou conteúdo
      console.error("linha das contas pesadas falhou; a conta segue na linha de sempre");
      cai();
    });
    worker.on("exit", cai);
    return worker;
  };

  return (url) =>
    new Promise<Corpo>((ok, falha) => {
      const worker = (linha ??= criaLinha());
      const id = ++seq;
      aguardam.set(id, { ok, falha });
      worker.postMessage({ id, url });
    });
}

/** A ordem ou a Revisão foi gravada: as respostas prontas ficam velhas e cada tela aberta é avisada. */
export function avisaGravacao(): void {
  const { prontas, naHora, tarefas, tokenomics, leves, topo, comparacao, listeners } = runtime();
  prontas?.mudou();
  naHora?.mudou();
  tarefas?.mudou();
  tokenomics?.mudou();
  leves?.mudou();
  topo?.mudou();
  comparacao?.mudou();
  listeners.forEach((l) => l([]));
}

export const now = () => new Date(process.env.OBS_NOW || Date.now());

/** A resposta de hoje da rota. Erro inesperado nunca leva mensagem, que pode citar caminho ou conteúdo. */
function responde(make: (db: Db) => unknown): Response {
  try {
    const body = make(runtime().db);
    return body === undefined ? Response.json({ erro: "não encontrado" }, { status: 404 }) : Response.json(body);
  } catch {
    return Response.json({ erro: "falha interna" }, { status: 500 });
  }
}

/** A resposta guardada, com a hora dela no cabeçalho; `corpo` troca o texto guardado. */
const pronta = (p: Pronta, corpo = p.corpo): Response =>
  new Response(corpo, { status: p.status, headers: { "content-type": "application/json", "x-dados-de": new Date(p.em).toISOString() } });

/** O corpo (um objeto JSON) com a hora dele em `dadosDe`; o que não é objeto sai como está. */
function comHora(corpo: string, em: number): string {
  if (!corpo.startsWith("{")) return corpo;
  const campo = `{"dadosDe":"${new Date(em).toISOString()}"`;
  return corpo === "{}" ? `${campo}}` : `${campo},${corpo.slice(1)}`;
}

/** A resposta guardada de uma rota de COM_HORA: a 200 leva a hora também no JSON. */
const prontaComHora = (p: Pronta): Response => (p.status === 200 ? pronta(p, comHora(p.corpo, p.em)) : pronta(p));

/**
 * Resposta de rota. Com `pesada` (a Request da rota) e respostas prontas, a resposta é a última conta pronta, com a hora dela em `x-dados-de`;
 * se essa via falhar, a conta é feita aqui mesmo. Sem `pesada`, a conta é feita aqui, como antes.
 */
export function reply(make: (db: Db) => unknown, pesada?: Request): Response | Promise<Response> {
  if (!pesada) return responde(make);
  const { pathname, search } = new URL(pesada.url);
  const daHora = DA_HORA.includes(pathname);
  const prontas = daHora ? runtime().naHora : ehDeTarefa(pathname) ? runtime().tarefas : ehDaTokenomics(pathname + search) ? runtime().tokenomics : ehDoTopo(pathname) ? runtime().topo : ehDaPagina(pathname) ? runtime().leves : runtime().prontas;
  if (!prontas) return responde(make);
  const em = Date.now();
  const datada = COM_HORA.includes(pathname);
  return prontas.pede(BASE + pathname + search).then(datada ? prontaComHora : (p) => pronta(p), async () => {
    let r = responde(make);
    if (datada && r.status === 200) r = new Response(comHora(await r.text(), em), r);
    r.headers.set("x-dados-de", new Date(em).toISOString());
    return r;
  });
}

/**
 * Rota que monta a própria resposta (status e corpo dela): vai para a linha das leves da página quando há uma; sem ela
 * (dentro da própria linha, ou em teste) ou se a linha falha, `fazer` roda aqui mesmo.
 */
export function replyDaPagina(request: Request, fazer: () => Response): Response | Promise<Response> {
  const { leves } = runtime();
  if (!leves) return fazer();
  const { pathname, search } = new URL(request.url);
  return leves.pede(BASE + pathname + search).then((p) => pronta(p), fazer);
}

/**
 * Resposta tirada da conta geral da comparação, com a hora dela em `x-dados-de`; a conta nova corre na fila dela. Sem a fila
 * (dentro da linha à parte, ou em teste), `fazer` roda aqui. Se a conta falha, responde a falha: ela não se refaz na linha principal.
 */
export function replyDaComparacao(tirar: (corpo: string) => unknown, fazer: () => Response | Promise<Response>): Response | Promise<Response> {
  const { comparacao } = runtime();
  if (!comparacao) return fazer();
  return comparacao.pede(BASE + COMPARACAO_GERAL).then(
    (p) => (p.status === 200 ? pronta(p, comHora(JSON.stringify(tirar(p.corpo)), p.em)) : pronta(p)),
    () => Response.json({ erro: "falha interna" }, { status: 500 }),
  );
}

export const badRequest = () => Response.json({ erro: "parâmetro inválido" }, { status: 400 });

/** Só dígitos; nenhum parâmetro vira caminho nem SQL. */
export const runId = (raw: string | null) => (raw && /^\d{1,15}$/.test(raw) ? Number(raw) : null);
