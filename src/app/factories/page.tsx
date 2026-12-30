import { redirect } from "next/navigation";
import { ListaDeFactories } from "@/components/Factories";

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// a factory escolhida na faixa chega aqui como ?factory=: vai para a página dela
/** Lista de factories; um `?factory=` com id bem formado leva direto à página dela, e qualquer outro valor é ignorado. */
export default async function Page({ searchParams }: { searchParams: Promise<{ factory?: string | string[] }> }) {
  const { factory } = await searchParams;
  if (typeof factory === "string" && factory.length <= 64 && ID.test(factory)) redirect(`/factories/${factory}`);
  return (
    <main>
      <ListaDeFactories />
    </main>
  );
}
