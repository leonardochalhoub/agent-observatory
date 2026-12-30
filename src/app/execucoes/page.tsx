import { CabecaDaLista } from "@/components/CabecaDaLista";
import { PeriodoNoEndereco } from "@/components/Periodo";
import { Runs } from "@/components/Runs";

// a lista de execuções tem endereço próprio; a raiz segue com a lista até a folha do Dashboard
// o período vem antes do cabeçalho: é o primeiro bloco da página, e de 900 px para cima sobe para a faixa
/** Tela Execuções: o período, o cabeçalho e a lista de execuções. */
export default function Page() {
  return (
    <main>
      <PeriodoNoEndereco />
      <CabecaDaLista titulo="Execuções" naFaixa />
      <Runs />
    </main>
  );
}
