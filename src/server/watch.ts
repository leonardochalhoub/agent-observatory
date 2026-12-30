// Varredura periódica das fontes. Simplificação deliberada: só polling (sem fs.watch, que no Linux segue symlinks
// ao observar recursivamente). Se a varredura pesar com muitos arquivos, somar fs.watch para acordar o ciclo.
import { lerConversas } from "./agile/conversas";
import { avisoDoOrca } from "./adapters/orca";
import type { Config } from "./config";
import type { Db } from "./db";
import { ingestAll, leituraLeveDoOrca } from "./ingest";

/** Teto de cada volta para reler conversas marcadas, e para cada arquivo: a passada não segura as leituras do Orca. */
const RELER_MS = 1_000;

/** Espera até a próxima leitura completa do Orca: 60 s quando os arquivos dele avisam; 10 s sem aviso ou com o Orca fora do ar. */
export function esperaDoOrca(aviso: string, foraDoAr: boolean): number {
  return aviso && !foraDoAr ? 60_000 : 10_000;
}

/**
 * Três laços independentes: o dos arquivos (~1 s), o do Orca (leitura completa, pelo aviso) e o do aviso (leitura leve das tarefas).
 * Nenhum espera o outro: o Orca é uma CLI e pode demorar ou travar. Rodam juntos sem conflito porque toda escrita no banco é síncrona.
 * A leitura das conversas é uma tarefa à parte: a leitura completa e a leve a chamam, sem esperar por ela. Só uma volta por vez; uma chamada
 * durante a volta faz mais uma no fim. Quando entra algo, avisa a tela.
 * Devolve quem para os laços.
 */
export function watch(db: Db, config: Config, changed: (runIds: number[]) => void, every: { scan: number; orca?: number; aviso?: number } = { scan: 1_000 }, deriveEvery = 20_000) {
  let stopped = false;
  // uma aresta nova não muda a execução: comparar o grafo avisa as duas pontas
  /** O conjunto das arestas atuais, em texto, para comparar antes e depois. */
  const edges = () =>
    new Set(
      (db.raw.prepare("SELECT from_id, to_id, kind, evidence, inferred, origin_removed FROM edge").all() as any[]).map((e) =>
        JSON.stringify([e.from_id, e.to_id, e.kind, e.evidence, e.inferred, e.origin_removed]),
      ),
    );
  // quem está acima de uma execução: a página dela mostra a árvore da raiz, que sobe pelas mesmas arestas
  const above = db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ?");
  /** Diz se há erro do Orca anotado no banco. */
  const foraDoAr = () => db.raw.prepare("SELECT 1 FROM meta WHERE key = 'orca_error_since'").get() !== undefined;
  /** O aviso atual do Orca; vazio se não se lê. */
  const avisoAgora = (): string => {
    try {
      return avisoDoOrca(config.orca_dados);
    } catch (e) {
      // só o código: o caminho da pasta de dados não vai para o log
      console.error(`aviso do Orca falhou (${(e as NodeJS.ErrnoException).code ?? "erro"}); a leitura completa segue no ritmo sem aviso`);
      return "";
    }
  };
  // as conversas do Orca: uma volta por vez; uma chamada durante a volta faz mais uma no fim. Quem chama não espera.
  const bin = config.orca_bin;
  let lendo = false;
  let outra = false;
  /** Dispara a leitura das conversas sem esperar; só uma por vez. */
  const conversas = () => {
    if (!bin || stopped) return;
    if (lendo) {
      outra = true;
      return;
    }
    lendo = true;
    void (async () => {
      try {
        do {
          outra = false;
          if (await lerConversas(db, bin, () => stopped)) changed([]);
        } while (outra && !stopped);
      } catch (e) {
        // só o código: a mensagem pode carregar conteúdo ou caminho
        if (!stopped) console.error(`leitura das conversas falhou (${(e as NodeJS.ErrnoException).code ?? "erro"})`);
      } finally {
        lendo = false;
      }
    })();
  };
  /** Repete a ingestão no intervalo pedido e avisa a tela do que mudou. */
  const loop = (cfg: Config, ms: () => number) => {
    /** Uma volta da ingestão, que agenda a próxima em ms. */
    const run = async () => {
      if (stopped) return;
      try {
        const before = edges();
        const report = await ingestAll(db, cfg, undefined, { deriveEvery, relerMs: RELER_MS, parteMs: RELER_MS });
        if (cfg.orca_bin) conversas();
        const after = edges();
        const ids = new Set(report.runIds);
        for (const edge of [...before, ...after])
          if (!before.has(edge) || !after.has(edge)) for (const id of (JSON.parse(edge) as number[]).slice(0, 2)) ids.add(id);
        // um Set percorrido enquanto cresce não repete: ciclo de arestas não trava
        for (const id of ids) for (const e of above.all(id) as { from_id: number }[]) ids.add(e.from_id);
        // mudança só do Orca (tarefa, conversa ou pasta) também avisa a tela, mesmo sem execução
        if (ids.size || report.orca) changed([...ids]);
      } catch (e) {
        // só o código: a mensagem pode carregar conteúdo ou caminho
        if (!stopped) console.error(`ingestão falhou (${(e as NodeJS.ErrnoException).code ?? "erro"}); nova tentativa no próximo ciclo`);
      }
      setTimeout(run, ms()).unref();
    };
    void run();
  };
  loop({ ...config, orca_bin: null }, () => every.scan);
  if (bin) {
    loop(config, () => every.orca ?? esperaDoOrca(avisoAgora(), foraDoAr()));
    // o aviso do Orca: quando muda, relê só as tarefas dos bots que importam; depois de uma leitura, espera quatro intervalos
    const avisoMs = every.aviso ?? 1_000;
    let visto = "";
    /** Relê de forma leve o Orca quando o aviso dele muda e se reagenda. */
    const olhaAviso = async () => {
      if (stopped) return;
      let espera = avisoMs;
      try {
        const aviso = avisoAgora();
        if (aviso !== visto) {
          visto = aviso; // falhou a leitura: a próxima mudança tenta de novo
          if (await leituraLeveDoOrca(db, bin)) changed([]);
          conversas();
          espera = 4 * avisoMs;
        }
      } catch (e) {
        if (!stopped) console.error(`leitura leve do Orca falhou (${(e as NodeJS.ErrnoException).code ?? "erro"})`);
      }
      setTimeout(olhaAviso, espera).unref();
    };
    void olhaAviso();
  }
  return () => {
    stopped = true;
  };
}
