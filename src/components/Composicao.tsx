"use client";
import "./composicao.css";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t, type Chave } from "@/lib/idioma";
import type { Categoria, Composicao, Parte } from "@/server/composicao";
import { useBusca } from "./data";
import { Estado } from "./Estado";
import { dateTime, duration, usd } from "./format";
import { useIdioma } from "./Idioma";

const NOMES: Record<Categoria, Chave> = {
  agentes: "Agentes especialistas",
  comBots: "Conversas com bots",
  entreBots: "Conversas entre bots",
  avisos: "Avisos automáticos",
  ambiguos: "Conversas que citam várias tarefas (não repartidas)",
};
const MOTIVOS: Record<string, Chave> = {
  "sem-execucao": "sem execução registrada",
  "sem-trabalho": "sem trabalho registrado",
  "sem-conversa": "sem conversa registrada",
  "sem-data-do-pedido": "sem a data do pedido",
  "sem-hora-de-fim": "sem a hora da conclusão",
  "sem-historico": "sem o histórico da tarefa para dividir",
};
const ORDEM: Categoria[] = ["agentes", "comBots", "entreBots", "avisos", "ambiguos"];

/** O número não se separa da unidade na quebra de linha. */
const dur = (ms: number) => duration(ms).replace(/(\d) /g, "$1\u00a0");
/** `null` é falta de prova, nunca zero. */
const tempo = (ms: number | null) => (ms === null ? t("não registrado") : dur(ms));

/** O custo de uma parte; sem preço, diz "custo não calculado" se houve chamadas e "não registrado" se não houve. */
function custo(p: Parte): string {
  if (p.nanoUsd !== null) return usd(p.nanoUsd, p.semPreco);
  return p.chamadas > 0 ? t("custo não calculado") : t("não registrado");
}

/** O quadro, sem busca: a tarefa inteira, com as fatias do relógio e o tempo parado somando o total. */
export function QuadroDaComposicao({ dados }: { dados: Composicao }) {
  useIdioma();
  const { relogio, parado } = dados;
  return (
    <>
      <p>{t("A tarefa inteira, com todos os grupos.")}</p>
      <p data-testid="composicao-relogio">
        <b>{t("Relógio do pedido ao fim: {tempo}", { tempo: tempo(relogio.totalMs) })}</b>
        <span className="composicao-nota">
          {dateTime(relogio.inicio)} → {relogio.aberta ? t("agora (tarefa em aberto)") : dateTime(relogio.fim)}
          {relogio.motivo && ` · ${t(MOTIVOS[relogio.motivo]!)}`}
        </span>
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">{t("Categoria")}</th>
            <th scope="col">{t("Tempo de trabalho")}</th>
            <th scope="col">{t("No relógio")}</th>
            <th scope="col">{t("Custo")}</th>
          </tr>
        </thead>
        <tbody>
          {ORDEM.map((c) => {
            const p = dados[c];
            return (
              <tr key={c} data-parte={c}>
                <th scope="row">
                  {t(NOMES[c])}
                  <span className="composicao-nota">
                    {p.motivo ? t(MOTIVOS[p.motivo]!) : p.somaMs !== null && p.ms !== null && p.somaMs > p.ms ? t("{tempo} somando as sessões", { tempo: dur(p.somaMs) }) : null}
                  </span>
                </th>
                <td>{tempo(p.ms)}</td>
                <td>{tempo(p.noRelogioMs)}</td>
                <td>{custo(p)}</td>
              </tr>
            );
          })}
          <tr data-parte="parado">
            <th scope="row">
              {t("Tempo parado")}
              <a className="composicao-i" data-testid="composicao-tempo" href={`/tarefas/${dados.tarefa}/tempo`} aria-label={t("Entender o tempo da tarefa")} title={t("Entender o tempo da tarefa")}>
                <span aria-hidden="true">i</span>
              </a>
              <span className="composicao-nota">{parado.motivo ? t(MOTIVOS[parado.motivo]!) : parado.motivoEspera && t(MOTIVOS[parado.motivoEspera]!)}</span>
            </th>
            <td />
            <td>{tempo(parado.ms)}</td>
            <td>{t("sem custo")}</td>
          </tr>
          {([["Esperando você", parado.esperandoVoceMs], ["Esperando outro", parado.esperandoOutroMs], ["Sem registro", parado.semRegistroMs]] as const).map(([nome, ms]) => (
            <tr key={nome} className="composicao-dentro">
              <th scope="row">{t(nome)}</th>
              <td />
              <td>{tempo(ms)}</td>
              <td />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr data-parte="total">
            <th scope="row">{t("Total no relógio")}</th>
            <td />
            <td>{tempo(relogio.totalMs)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <h3>{t("Sobreposições")}</h3>
      {dados.sobreposicoes.length === 0 ? (
        <p>{t("Nenhuma sobreposição registrada.")}</p>
      ) : (
        <ul>
          {dados.sobreposicoes.map(({ partes: [a, b], ms }) => (
            <li key={`${a}-${b}`}>
              {t(NOMES[a])} + {t(NOMES[b])}: {dur(ms)}
            </li>
          ))}
        </ul>
      )}
      {!!dados.depoisDoFimMs && <p>{t("Trabalho depois da conclusão, fora do relógio: {tempo}. O tempo dos agentes especialistas é o mesmo da arquitetura e conta o que passou do fim.", { tempo: dur(dados.depoisDoFimMs) })}</p>}
      <p className="composicao-nota">{t("US$ é estimativa em equivalente de API, não é cobrança.")}</p>
    </>
  );
}

/** Só monta com o quadro aberto: a rota é pedida aí, sem segurar a página. */
function Carga({ tarefa }: { tarefa: number }) {
  const { data, falhou, nao, tentar } = useBusca<Composicao>(`/api/tarefas/${tarefa}/composicao`);
  if (data) return <QuadroDaComposicao dados={data} />;
  if (nao) return <p>{t("não registrado")}</p>;
  if (falhou) return <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />;
  return <Estado tipo="carregando" />;
}

/** O botão e o `<dialog>` modal: fica fora do fluxo da página, o Esc fecha e o foco volta ao botão. */
export function BotaoComposicao({ tarefa }: { tarefa: number }) {
  useIdioma();
  const titulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (aberto && !dialogo.current?.open) dialogo.current?.showModal();
  }, [aberto]);
  return (
    <>
      <button type="button" className="composicao-abrir" data-testid="composicao-abrir" aria-haspopup="dialog" onClick={() => setAberto(true)}>
        {t("Tempo e custo ›")}
      </button>
      {/* no body: dentro da tabela do Desempenho o CSS dela valia também para o quadro */}
      {aberto &&
        createPortal(
        <dialog ref={dialogo} className="composicao" data-testid="composicao" aria-labelledby={titulo} onClose={() => setAberto(false)} onClick={(e) => e.stopPropagation()}>
          <div className="composicao-topo">
            <h2 id={titulo}>{t("Tempo e custo da tarefa {n}", { n: tarefa })}</h2>
            <button type="button" onClick={() => dialogo.current?.close()}>
              {t("Fechar")}
            </button>
          </div>
          <Carga tarefa={tarefa} />
        </dialog>,
          document.body,
        )}
    </>
  );
}
