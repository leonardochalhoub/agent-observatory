"use client";
import { useState } from "react";
import { t, type Chave } from "@/lib/idioma";
import { horaDaResposta, horaDeSaoPaulo, percursoDe, type EtapaDoPercurso } from "@/lib/percurso";
import type { RegistroTesteSimples } from "@/server/teste-simples";
import { Fluxo } from "./Fluxo";

// o nome de cada etapa no mapa: as mesmas chaves das fichas do Fluxo
const NOME: Record<EtapaDoPercurso, Chave> = { pedido: "Pedido", plano: "Plano", implementa: "Implementa" };

/** Por onde a pergunta passou no mapa da Factory: a escolha entre ver tudo ou só este teste, a pergunta, a resposta, o último registro e o mapa. */
export function PercursoPergunta({ registro }: { registro: RegistroTesteSimples | null }) {
  const [soTeste, setSoTeste] = useState(true);
  const passos = registro ? percursoDe(registro) : [];
  const ultimo = passos.at(-1);
  const resposta = registro ? horaDaResposta(registro) : null;
  return (
    <section data-testid="percurso" className="percurso-pergunta" aria-labelledby="percurso-titulo">
      <div className="percurso-cab">
        <h2 id="percurso-titulo">{t("Percurso da pergunta")}</h2>
        <div className="percurso-modos">
          <button type="button" data-testid="percurso-modo-teste" aria-pressed={soTeste} onClick={() => setSoTeste(true)}>
            {t("Só este teste")}
          </button>
          <button type="button" data-testid="percurso-modo-tudo" aria-pressed={!soTeste} onClick={() => setSoTeste(false)}>
            {t("Tudo")}
          </button>
        </div>
      </div>
      {registro && <p>{t("Pergunta: {pergunta}", { pergunta: registro.pergunta })}</p>}
      {/* com resposta, a linha é só a resposta; o último registro não se repete */}
      {resposta
        ? <p data-testid="percurso-resposta">{`${t("Resposta registrada")} · ${horaDeSaoPaulo(resposta)}`}</p>
        : <p data-testid="percurso-ultimo">
          {ultimo
            ? t("Último registro · {etapa} · {hora}", { etapa: t(NOME[ultimo.etapa]), hora: horaDeSaoPaulo(ultimo.hora) })
            : t("Sem registro ainda")}
        </p>}
      <Fluxo percurso={{ passos, soTeste }} />
    </section>
  );
}
