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
          <Graph run={id} />
        </>
      ) : <Runs />}
    </main>
  );
}
