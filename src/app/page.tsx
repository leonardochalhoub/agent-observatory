import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { RunTabs } from "@/components/RunTabs";
import { doEndereco } from "@/components/tokenomics/filtro";

// a raiz abre o Dashboard; ?run= segue abrindo a execução e ?tarefa= (endereço antigo) leva à lista de Execuções filtrada
/** Raiz: o Dashboard do período do endereço (entrada ruim cai em Semana, com aviso). `?tarefa=` redireciona para Execuções e, sem ele, `?run=` abre a execução. */
export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string; tarefa?: string; periodo?: string; de?: string; ate?: string }> }) {
  const { run, tarefa, periodo, de, ate } = await searchParams;
  if (tarefa !== undefined) redirect(`/execucoes?tarefa=${encodeURIComponent(String(tarefa))}`);
  // qualquer ?run= vai para as abas, que só buscam o id que a lista mostra
  if (run !== undefined) return <main><RunTabs run={String(run)} /></main>;
  // o mesmo endereço das outras abas: entrada ruim cai em Semana, e o aviso diz isso (B-7)
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries({ periodo, de, ate })) if (valor !== undefined) busca.set(chave, valor);
  const inicial = doEndereco(`?${busca}`, []);
  const linkInvalido = periodo !== undefined && periodo !== "" && periodo !== "semana" && inicial.p === "semana";
  return <main><Dashboard inicial={inicial} linkInvalido={linkInvalido} /></main>;
}
