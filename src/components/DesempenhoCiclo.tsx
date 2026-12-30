"use client";
import "./desempenho-ciclo.css";
import { comNumero, negrito, NOME_DA_CAUSA, tempo } from "./Desempenho";
import type { ChaveDaCausa, LinhaDaCausa } from "./DesempenhoCausas";
import { Desenho } from "./DesempenhoLicoes";
import { dataCurta, int, NO_DATA } from "./format";
import { t } from "@/lib/idioma";
import type { Desempenho as Resposta, LinhaCausa } from "@/server/desempenho";

export type Bloco = "erro" | "licao" | "trava" | "ganho";

const DESENHO: Record<Bloco, React.ReactNode> = {
  erro: <path d="M8 2 15 14H1ZM8 6.5v3.5M8 12v.1" />,
  licao: <path d="M2.5 3h4.5l1 1 1-1h4.5v10H9l-1 1-1-1H2.5ZM8 4v10" />,
  trava: <path d="M4 7V5a4 4 0 0 1 8 0v2M3 7h10v7H3Z" />,
  ganho: <path d="M2 4l4 4 3-3 5 6M10 11h4V7" />,
};
const ROTULO = { erro: "Erro", licao: "Lição", trava: "Trava", ganho: "Ganho" } as const;
const BLOCOS = Object.keys(DESENHO) as Bloco[];

/** Monta número, frase e apoio de cada bloco do ciclo (Erro, Lição, Trava, Ganho) a partir da resposta. */
function textos(data: Resposta): Record<Bloco, { numero: number; lado: string | null; frase: React.ReactNode; apoio: React.ReactNode }> {
  const { erro, licoes, travas, ganho } = data.ciclo;
  const total = data.licoes.length;
  const deTotal = t("de {n}", { n: int(total) });
  const semana =
    licoes.escritas === 1
      ? t("lição escrita")
      : licoes.naSemana === 0
        ? t("lições escritas, nenhuma nesta semana")
        : licoes.naSemana === licoes.escritas
          ? t("lições escritas, todas nesta semana")
          : t("lições escritas, {n} nesta semana", { n: int(licoes.naSemana) });
  const soTexto =
    travas.soTexto === 0
      ? t("nenhuma depende de alguém ler")
      : travas.soTexto === total && total > 1
        ? t("as {n} dependem de alguém ler", { n: int(total) })
        : t(travas.soTexto === 1 ? "{n} depende de alguém ler" : "{n} dependem de alguém ler", { n: int(travas.soTexto) });
  return {
    erro: {
      numero: erro.passaram,
      lado: t("de {n}", { n: int(erro.de) }),
      frase: t(erro.passaram === 1 ? "tarefa passou do previsto" : "tarefas passaram do previsto"),
      apoio: erro.passada
        ? t("{tempo} a mais · semana passada, {n} de {m}", { tempo: tempo(erro.minutos), n: int(erro.passada.passaram), m: int(erro.passada.de) })
        : erro.minutos === 0
          ? t("nenhum minuto a mais")
          : t(data.numeros.base === "antes" ? "{tempo} a mais · só as estimadas antes" : "{tempo} a mais · inclui estimadas depois", { tempo: tempo(erro.minutos) }),
    },
    licao: {
      numero: licoes.escritas,
      lado: null,
      frase: comNumero(semana, negrito),
      apoio: licoes.faltam
        ? comNumero(t(licoes.faltam === 1 ? "{n} tarefa muito acima ainda sem lição" : "{n} tarefas muito acima ainda sem lição", { n: int(licoes.faltam) }), negrito)
        : t("nenhuma tarefa muito acima sem lição"),
    },
    trava: { numero: travas.n, lado: deTotal, frase: t(travas.n === 1 ? "barra o erro sozinha" : "barram o erro sozinhas"), apoio: comNumero(soTexto, negrito) },
    ganho: {
      numero: ganho.ajudaram,
      lado: deTotal,
      frase: t("com prova de que ajudou"),
      apoio: comNumero(t("em {n} o erro voltou · em {m} é cedo", { n: int(ganho.voltaram), m: int(ganho.cedo) }), negrito),
    },
  };
}

/** Os quatro blocos; sem dado ainda, a mesma geometria com esqueletos. */
export function DesempenhoCiclo({ data, abre }: { data: Resposta | null; abre: (bloco: Bloco) => void }) {
  if (!data) {
    return (
      <div className="desempenho-ciclo" aria-hidden="true">
        {BLOCOS.map((b) => (
          <div key={b} className="al-bloco">
            <span className="esqueleto" />
            <span className="esqueleto" />
          </div>
        ))}
      </div>
    );
  }
  const x = textos(data);
  return (
    <div className="desempenho-ciclo" role="group" aria-label={t("O ciclo da Factory: erro, lição, trava e ganho")}>
      {BLOCOS.map((b, i) => (
        <button key={b} type="button" className="al-bloco" data-testid={`ciclo-${b}`} onClick={() => abre(b)}>
          <span className="al-rotulo">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              {DESENHO[b]}
            </svg>
            <span className="al-ordem">{`${i + 1}. `}</span>
            {t(ROTULO[b])}
          </span>{" "}
          <span className="al-numero">
            <b>{int(x[b].numero)}</b>
            {x[b].lado !== null && (
              <>
                {" "}
                <small>{x[b].lado}</small>
              </>
            )}
          </span>{" "}
          <span className="al-frase">{x[b].frase}</span>{" "}
          <span className="al-apoio">{x[b].apoio}</span>
        </button>
      ))}
    </div>
  );
}

/** Frase sobre a lição de uma causa: ainda sem lição, ajudou, cedo para dizer, ou se o erro voltou. */
function situacao(licao: LinhaCausa["licao"]): React.ReactNode {
  if (!licao) return t("ainda sem lição");
  if (licao.leitura === "ajudou") return t("tem lição, e ela ajudou: {n}% antes, {m}% depois", { n: licao.antesPct ?? 0, m: licao.depoisPct ?? 0 });
  if (licao.de === 0) return t("tem lição desde {data}, cedo para dizer", { data: dataCurta(licao.desde).split(" ")[0]! });
  if (licao.com > 0)
    return (
      <>
        <Desenho nome="volta" lado={14} />
        {comNumero(t("tem lição, e o erro voltou em {n} de {m} tarefas", { n: int(licao.com), m: int(licao.de) }), negrito)}
      </>
    );
  return comNumero(t("tem lição, e o erro não voltou em {m} tarefas", { m: int(licao.de) }), negrito);
}

/** A faixa "Ainda pesa:" com a causa da primeira linha de Causas e o pedido à entrega. */
export function DesempenhoPesa({ data, linhas, abre }: { data: Resposta | null; linhas: LinhaDaCausa[]; abre: (causa: ChaveDaCausa) => void }) {
  if (!data) {
    return (
      <div className="desempenho-pesa" aria-hidden="true">
        <span className="esqueleto al-esqueleto" />
      </div>
    );
  }
  // sem a lista de causas da rota, vale a causa dos números, com os minutos das tarefas que passaram
  let primeira: { causa: ChaveDaCausa; minutos: number; parte: number } | undefined = linhas[0];
  const doNumero = data.numeros.causa;
  if (data.causas.length === 0 && doNumero) {
    const minutos = data.tarefas
      .filter((l) => !l.aberta && (l.resultado === "passou" || l.resultado === "muito-acima") && (data.numeros.base !== "antes" || l.quando === "antes"))
      .reduce((s, l) => s + (l.causas.find((c) => c.causa === doNumero)?.minutos ?? 0), 0);
    primeira = { causa: doNumero, minutos, parte: data.numeros.minutosAcima ? minutos / data.numeros.minutosAcima : 0 };
  }
  const { atual, passada } = data.pedidoEntrega;
  const licao = data.causas.find((c) => c.causa === primeira?.causa)?.licao ?? null;
  // o `§` marca onde o tempo entra, para só ele ficar em destaque
  const [antesDoTempo, depoisDoTempo] = primeira ? t("{tempo}, {pct}% do tempo a mais", { tempo: "§", pct: Math.round(primeira.parte * 100) }).split("§") : [];
  const prazo = atual === null ? t(NO_DATA) : tempo(atual);
  const semana = passada === null ? null : t("semana passada, {tempo}", { tempo: tempo(passada) });
  return (
    <div className="desempenho-pesa" data-testid="desempenho-pesa">
      <span className="al-falta">
        {primeira ? (
          <>
            <span className="al-causa">
              <span className="al-m">{t("Ainda pesa:")}</span>{" "}
              <button type="button" data-testid="pesa-causa" onClick={() => abre(primeira.causa)}>
                {primeira.causa === "nada" ? t("Sem explicação") : t(NOME_DA_CAUSA[primeira.causa])}
              </button>
            </span>
            <span className="al-quanto">
              {antesDoTempo}
              <b>{tempo(primeira.minutos)}</b>
              {depoisDoTempo}
            </span>
            {primeira.causa !== "nada" && <span className="al-volta">{situacao(licao)}</span>}
          </>
        ) : (
          <span>{t("Nada passou do previsto neste período.")}</span>
        )}
      </span>
      <span className="al-prazo" data-testid="desempenho-prazo" title={[`${t("Do pedido à entrega:")} ${prazo}`, semana].filter(Boolean).join(" · ")}>
        <span>
          <span className="al-m">{t("Do pedido à entrega:")}</span> <b>{prazo}</b>
        </span>{" "}
        {semana !== null && <span className="al-m">{semana}</span>}
      </span>
    </div>
  );
}
