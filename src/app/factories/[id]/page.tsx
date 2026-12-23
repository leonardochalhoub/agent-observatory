import { PaginaDaFactory } from "@/components/Factories";

// Next 16: `params` chega como Promise
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main>
      <PaginaDaFactory id={id} />
    </main>
  );
}
