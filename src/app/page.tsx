import { LiveStatus } from "@/components/data";
import { Runs } from "@/components/Runs";
import { RunTabs } from "@/components/RunTabs";

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  // qualquer ?run= vai para as abas, que só buscam o id que a lista mostra
  const id = run === undefined ? null : String(run);
  return (
    <main>
      <h1>{id !== null ? "Arquitetura da execução" : "Execuções"}</h1>
      <LiveStatus />
      {id !== null ? (
        <>
          <p><a href="/">← Execuções</a></p>
          <RunTabs run={id} />
        </>
      ) : <Runs />}
    </main>
  );
}
