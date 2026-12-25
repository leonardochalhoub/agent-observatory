// O quadro por papel na sprint (tarefa 305): o seletor de visão, o chip "Fora da sprint", o botão de pôr e tirar,
// a linha de sinais do papel e o texto de cada cartão. Só apresentação; as contas vêm de `src/lib/papel-quadro.ts`.
import { t, type Chave } from "@/lib/idioma";
import type { Papel, Sinal } from "@/lib/papel-quadro";
import { int, usd } from "./format";

/** O evento da janela que avisa a barra da sprint que a pertença mudou (o quadro a dispara depois de gravar). */
export const MUDOU_SPRINT = "obs-sprint-mudou";

const PAPEIS: { id: Papel; nome: Chave }[] = [
  { id: "sm", nome: "Scrum Master" },
  { id: "po", nome: "Product Owner" },
  { id: "pm", nome: "Project Manager" },
];

export function SeletorDePapel({ papel, muda }: { papel: Papel; muda: (p: Papel) => void }) {
  return (
    <div className="sq-papeis" role="group" aria-label={t("Visão")}>
      {PAPEIS.map((p) => (
        <button key={p.id} type="button" aria-pressed={papel === p.id} onClick={() => muda(p.id)}>
          {t(p.nome)}
        </button>
      ))}
    </div>
  );
}

/** Ligado, o chip diz como voltar (B-1); desligado, conta as histórias de fora. */
export function ChipForaDaSprint({ n, aberto, muda }: { n: number; aberto: boolean; muda: () => void }) {
  return (
    <button type="button" className="sq-chip" aria-pressed={aberto} onClick={muda}>
      {aberto ? t("Voltar à sprint") : t("Fora da sprint: {n}", { n: int(n) })}
    </button>
  );
}

/** A sprint sem nenhuma tarefa desta factory: diz quantas estão fora e leva a elas, pelo mesmo caminho do chip (B-2). */
export function SprintVazia({ n, m, muda }: { n: number; m: number; muda: () => void }) {
  const frase = m === 1 ? t("Nada na Sprint {n} ainda. 1 tarefa fora dela.", { n }) : t("Nada na Sprint {n} ainda. {m} tarefas fora dela.", { n, m: int(m) });
  return (
    <div className="sq-vazia">
      <p>{frase}</p>
      <button type="button" onClick={muda}>
        {t("Ver as tarefas")}
      </button>
    </div>
  );
}

/** Pôr (história fora) ou tirar (história dentro) da sprint. Fica fora do link do cartão. */
export function BotaoDaSprint({ dentro, titulo, ocupado, muda }: { dentro: boolean; titulo: string; ocupado: boolean; muda: () => void }) {
  const rotulo = t(dentro ? "Tirar da sprint" : "Pôr na sprint");
  return (
    <button type="button" className="sq-pertence" aria-label={`${rotulo}: ${titulo}`} disabled={ocupado} onClick={muda}>
      {rotulo}
    </button>
  );
}

/** Os sinais do papel. Dias úteis e pontos abertos saem numa frase só; custo sem dado diz o que falta. */
export function SinaisDoPapel({ sinais }: { sinais: Sinal[] }) {
  const pontos = sinais.find((s) => s.id === "pontosAbertos");
  const dias = sinais.find((s) => s.id === "diasRestantes");
  return (
    <ul className="sq-sinais">
      {sinais.map((s) => {
        if (s.id === "pontosAbertos" && dias) return null;
        const texto = (() => {
          switch (s.id) {
            case "paradas":
              return t("Paradas há 3 dias ou mais: {n}", { n: int(s.n) });
            case "esperando":
              return t("Esperando você: {n}", { n: int(s.n) });
            case "erro":
              return t("Com erro: {n}", { n: int(s.n) });
            case "semSeusPontos":
              return t("Abertas sem seus pontos: {n}", { n: int(s.n) });
            case "epicos":
              return t("Épicos na sprint: {n}", { n: int(s.n) });
            case "diasRestantes":
              return t("Dias úteis restantes: {n} · {p} pts abertos", { n: int(s.n), p: int(pontos?.n ?? 0) }) + (pontos?.falta ? ` · ${t("{n} sem pontos", { n: int(pontos.falta) })}` : "");
            case "pontosAbertos":
              return t("{p} pts abertos", { p: int(s.n) }) + (s.falta ? ` · ${t("{n} sem pontos", { n: int(s.falta) })}` : "");
            case "custo": {
              const semValor = s.n === 0 && s.falta !== undefined;
              const valor = semValor ? null : t("Custo na sprint: {valor}", { valor: usd(s.n) });
              const falta = s.falta ? t("custo não calculado em {n}", { n: int(s.falta) }) : null;
              return [valor, falta].filter(Boolean).join(" · ");
            }
          }
        })();
        return <li key={s.id} data-sinal={s.id}>{texto}</li>;
      })}
    </ul>
  );
}

/** O que o cartão mostra do papel: a marca "parada" (SM, a partir de 3 dias; o tempo já está em "há quanto"), o seu valor (PO) ou o custo (PM), e a marca de quem entrou depois do começo. */
export function DadosDoPapel({ papel, dias, seu, custo, depois }: { papel: Papel; dias: number | null; seu: number | null; custo: number | null | undefined; depois: boolean }) {
  return (
    <>
      {papel === "sm" && dias !== null && dias >= 3 && <span className="sq-dias" data-parada="">{t("parada")}</span>}
      {papel === "po" && <span className="sq-seu">{seu !== null ? t("Você {n}", { n: int(seu) }) : t("seus pontos?")}</span>}
      {papel === "pm" && <span className="sq-custo">{custo === null || custo === undefined ? t("custo ainda não calculado") : usd(custo)}</span>}
      {depois && <span className="sq-depois">{t("entrou depois do começo")}</span>}
    </>
  );
}
