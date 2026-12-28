"use client";
import { t } from "@/lib/idioma";
import { useBusca, useLiveCalmo } from "./data";
import "./sigla.css";

export type Chaves = Record<string, string>;
const NENHUMA: Chaves = {};

/** Número da tarefa → chave. Chamado uma vez pela tela; sem resposta, vazio (o título fica como está). */
export function useSiglas(ligado = true): Chaves {
  const aviso = useLiveCalmo(15_000);
  return useBusca<{ chaves: Chaves }>(ligado ? "/api/siglas" : null, aviso).data?.chaves ?? NENHUMA;
}

/** Vem logo antes do título, num elemento só dele. Chave igual ao número: tarefa sem factory. */
export function Sigla({ numero, chave, classe }: { numero?: number; chave: string | undefined; classe?: string }) {
  if (!chave) return null;
  return (
    <span className={classe ? `sigla ${classe}` : "sigla"} data-testid="sigla">
      {chave === String(numero) ? (
        <>
          <span aria-hidden="true">{chave}</span>
          <span className="sr-only">{t("tarefa {n}, sem factory", { n: numero! })}</span>
        </>
      ) : (
        chave
      )}
    </span>
  );
}
