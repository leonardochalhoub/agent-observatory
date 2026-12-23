import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { RunTabs } from "@/components/RunTabs";
import { lePeriodo } from "@/lib/indicadores";

// a raiz abre o Dashboard; ?run= segue abrindo a execução e ?tarefa= (endereço antigo) leva à lista de Execuções filtrada
export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string; tarefa?: string; periodo?: string }> }) {
  const { run, tarefa, periodo } = await searchParams;
  if (tarefa !== undefined) redirect(`/execucoes?tarefa=${encodeURIComponent(String(tarefa))}`);
  // qualquer ?run= vai para as abas, que só buscam o id que a lista mostra
  if (run !== undefined) return <main><RunTabs run={String(run)} /></main>;
  return <main><Dashboard inicial={lePeriodo(periodo)} /></main>;
}
