import { LiveStatus } from "@/components/data";
import { Runs } from "@/components/Runs";
import { RunTabs } from "@/components/RunTabs";

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  // qualquer ?run= vai para as abas, que só buscam o id que a lista mostra
  const id = run === undefined ? null : String(run);
  // na execução o aviso "ao vivo" mora no cabeçalho (RunTabs), para não ocupar a faixa acima da caixa
  return <main>{id !== null ? <RunTabs run={id} /> : <><h1>Execuções</h1><LiveStatus /><Runs /></>}</main>;
}
