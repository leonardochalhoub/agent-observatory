import { Graph } from "@/components/Graph";
import { Runs } from "@/components/Runs";

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  const id = run && /^\d{1,15}$/.test(run) ? run : null;
  return (
    <main>
      <h1>{id ? "Arquitetura da execução" : "Execuções"}</h1>
      {id ? (
        <>
          <p><a href="/">← Execuções</a></p>
          <Graph run={id} />
        </>
      ) : <Runs />}
    </main>
  );
}
