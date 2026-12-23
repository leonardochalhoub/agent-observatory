import { LiveStatus } from "@/components/data";
import { Runs } from "@/components/Runs";

// a lista de execuções tem endereço próprio; a raiz segue com a lista até a folha do Dashboard
export default function Page() {
  return (
    <main>
      <h1>Execuções</h1>
      <LiveStatus />
      <Runs />
    </main>
  );
}
