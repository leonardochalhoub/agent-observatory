import { PaginaDaFactory } from "@/components/Factories";

// Next 16: `params` chega como Promise
/** Página de uma factory, escolhida pelo id do endereço. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main>
      <PaginaDaFactory id={id} />
    </main>
  );
}
