import { CabecaDaLista } from "@/components/CabecaDaLista";
import { Runs } from "@/components/Runs";

// a lista de execuções tem endereço próprio; a raiz segue com a lista até a folha do Dashboard
export default function Page() {
  return (
    <main>
      <CabecaDaLista titulo="Execuções" naFaixa />
      <Runs />
    </main>
  );
}
