import { atendeGravacao } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";
import { gravaLigado, leVigia } from "@/server/vigia";

/** A leitura de agora do Vigia. */
export function GET(_request: Request) {
  return Response.json(leVigia(new Date()));
}

/** `{"ligado": boolean}` exato: grava a chave e o painel avisa as telas. */
export function POST(request: Request) {
  return atendeGravacao(
    request,
    (corpo) => {
      const chaves = Object.keys(corpo);
      const { ligado } = corpo;
      if (chaves.length !== 1 || typeof ligado !== "boolean") return null;
      // a versão devolvida é a hora da gravação, em ms: o `ligado.json` não guarda número de versão
      return () => {
        const agora = new Date();
        gravaLigado(ligado, agora);
        return agora.getTime();
      };
    },
    avisaGravacao,
  );
}
