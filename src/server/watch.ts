// Varredura periódica das fontes. Simplificação deliberada: só polling (sem fs.watch, que no Linux segue symlinks
// ao observar recursivamente). Se a varredura pesar com muitos arquivos, somar fs.watch para acordar o ciclo.
import type { Config } from "./config";
import type { Db } from "./db";
import { ingestAll } from "./ingest";

/**
 * Dois laços independentes: o dos arquivos (~1 s) nunca espera o do Orca, que é uma CLI e pode demorar ou travar.
 * Rodam juntos sem conflito porque toda escrita no banco é síncrona. Devolve quem para os laços.
 */
export function watch(db: Db, config: Config, changed: (runIds: number[]) => void, every = { scan: 1_000, orca: 10_000 }, deriveEvery = 20_000) {
  let stopped = false;
  // uma aresta nova não muda a execução: comparar o grafo avisa as duas pontas
  const edges = () =>
    new Set(
      (db.raw.prepare("SELECT from_id, to_id, kind, evidence, inferred, origin_removed FROM edge").all() as any[]).map((e) =>
        JSON.stringify([e.from_id, e.to_id, e.kind, e.evidence, e.inferred, e.origin_removed]),
      ),
    );
  // quem está acima de uma execução: a página dela mostra a árvore da raiz, que sobe pelas mesmas arestas
  const above = db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ?");
  const loop = (cfg: Config, ms: number) => {
    const run = async () => {
      if (stopped) return;
      try {
        const before = edges();
        const report = await ingestAll(db, cfg, undefined, { deriveEvery });
        const after = edges();
        const ids = new Set(report.runIds);
        for (const edge of [...before, ...after])
          if (!before.has(edge) || !after.has(edge)) for (const id of (JSON.parse(edge) as number[]).slice(0, 2)) ids.add(id);
        // um Set percorrido enquanto cresce não repete: ciclo de arestas não trava
        for (const id of ids) for (const e of above.all(id) as { from_id: number }[]) ids.add(e.from_id);
        if (ids.size) changed([...ids]);
      } catch (e) {
        // só o código: a mensagem pode carregar conteúdo ou caminho
        if (!stopped) console.error(`ingestão falhou (${(e as NodeJS.ErrnoException).code ?? "erro"}); nova tentativa no próximo ciclo`);
      }
      setTimeout(run, ms).unref();
    };
    void run();
  };
  loop({ ...config, orca_bin: null }, every.scan);
  if (config.orca_bin) loop(config, every.orca);
  return () => {
    stopped = true;
  };
}
