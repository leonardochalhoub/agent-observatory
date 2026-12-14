import { Graph } from "@/components/Graph";
import { Runs } from "@/components/Runs";

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  // qualquer ?run= vai para o grafo, que só busca o id que a lista mostra
  const id = run === undefined ? null : String(run);
  return (
    <main>
      <h1>{id !== null ? "Arquitetura da execução" : "Execuções"}</h1>
      {id !== null ? (
        <>
          <p><a href="/">← Execuções</a></p>
          {/* uma aba só: sem estado nem setas; entram quando houver a segunda */}
          <div role="tablist" aria-label="Detalhe da execução">
            <button type="button" role="tab" id="tab-arquitetura" data-testid="tab-arquitetura" aria-selected="true" aria-controls="painel-arquitetura">
              Arquitetura
            </button>
          </div>
          <div role="tabpanel" id="painel-arquitetura" aria-labelledby="tab-arquitetura">
            <Graph run={id} />
          </div>
        </>
      ) : <Runs />}
    </main>
  );
}
