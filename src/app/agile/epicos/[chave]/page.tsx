import { PaginaDoEpico } from "@/components/PaginaDoEpico";

export default async function Page({ params }: { params: Promise<{ chave: string }> }) {
  const { chave } = await params;
  return (
    <main>
      <PaginaDoEpico key={chave} chave={chave} />
    </main>
  );
}
