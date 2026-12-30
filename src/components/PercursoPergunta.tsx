"use client";
import { useState, type MouseEvent } from "react";
import { t, type Chave } from "@/lib/idioma";
import { horaDaResposta, horaDeSaoPaulo, percursoDe, situacaoDoMapa, type EtapaDoPercurso } from "@/lib/percurso";
import type { RegistroTesteSimples } from "@/server/teste-simples";
import { Fluxo } from "./Fluxo";

// o nome de cada etapa no mapa: as mesmas chaves das fichas do Fluxo
const NOME: Record<EtapaDoPercurso, Chave> = { pedido: "Pedido", plano: "Plano", implementa: "Implementa" };

// o link leva o foco ao cartão da resposta na lista, sem mudar o endereço da página
/** Rola até o cartão da resposta e leva o foco a ele, sem mudar o endereço da página. */
function irParaResposta(event: MouseEvent<HTMLAnchorElement>, id: string) {
  event.preventDefault();
  const alvo = document.getElementById(`resposta-${id}`);
  alvo?.scrollIntoView({ block: "center" });
  alvo?.focus({ preventScroll: true });
}

/** Por onde a pergunta passou no mapa da Factory: a escolha entre ver tudo ou só este teste, a pergunta, a resposta, o último registro e o mapa. */
export function PercursoPergunta({ registro }: { registro: RegistroTesteSimples | null }) {
  const [soTeste, setSoTeste] = useState(true);
  const passos = registro ? percursoDe(registro) : [];
  const ultimo = passos.at(-1);
  const resposta = registro ? horaDaResposta(registro) : null;
  const situacao = registro ? situacaoDoMapa(registro) : "parada";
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
      {resposta && registro
        ? <p>
          <span data-testid="percurso-resposta">{`${t("Resposta registrada")} · ${horaDeSaoPaulo(resposta)}`}</span>
          <a className="percurso-ver" data-testid="percurso-ver-resposta" href={`#resposta-${registro.id}`} onClick={(event) => irParaResposta(event, registro.id)}>{t("Ver resposta")}</a>
        </p>
        : <p data-testid="percurso-ultimo">
          {ultimo
            ? t("Último registro · {etapa} · {hora}", { etapa: t(NOME[ultimo.etapa]), hora: horaDeSaoPaulo(ultimo.hora) })
            : t("Sem registro ainda")}
        </p>}
      <Fluxo percurso={{ passos, soTeste, situacao, respostaEm: resposta, chave: registro?.id ?? "" }} />
    </section>
  );
}
