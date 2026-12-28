"use client";
import { useParams, useSearchParams } from "next/navigation";
import { Lista } from "@/components/Lista";

/** A lista de um cartão: `/lista/<tipo>` com o período e a factory no endereço; `parte` só nas horas. */
export default function Page() {
  const { tipo } = useParams<{ tipo: string }>();
  const parte = useSearchParams().get("parte");
  return (
    <main>
      <Lista tipo={String(tipo)} parte={parte} />
    </main>
  );
}
