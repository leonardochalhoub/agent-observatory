import { PaginaDoEpico } from "@/components/PaginaDoEpico";

/** Página de um épico, escolhido pela chave do endereço; trocar de chave remonta a tela. */
export default async function Page({ params }: { params: Promise<{ chave: string }> }) {
  const { chave } = await params;
  return (
    <main>
      <PaginaDoEpico key={chave} chave={chave} />
    </main>
  );
}
