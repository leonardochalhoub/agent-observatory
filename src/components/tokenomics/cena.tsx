// Bloco 1: uma pessoa e as factories com trabalho no período, uma por cartão; "Sem factory" numa linha embaixo.
import { numero, tk, type ChaveTk } from "../format";
import { cenaDe, linhaSemFactory, type CenaFactory, type Periodo } from "./filtro";

/** O recorte do período numa frase: "na semana", "no mês"… */
export const RECORTE: Record<Periodo, ChaveTk> = { "24h": "nas últimas 24 horas", dia: "hoje", ontem: "ontem", semana: "na semana", mes: "no mês", "6meses": "nos últimos 6 meses", "12meses": "em 12 meses", geral: "desde o começo", intervalo: "nas datas escolhidas" };

const HORA = 3_600_000;

/** Frase do estado da factory; parada, diz há quantas horas inteiras contadas de `agora` (ms), ou só "parada" sem a última atividade. */
function situacao(f: CenaFactory, agora: number): string {
  if (f.estado === "trabalhando") return tk("● trabalhando agora");
  if (f.estado === "esperando-voce") return tk("◐ esperando você");
  if (f.estado === "sem-registro") return tk("○ sem registro de agentes");
  const ms = f.ultimaAtividade ? agora - Date.parse(f.ultimaAtividade) : NaN;
  return Number.isFinite(ms) ? tk("○ parada há {n} h", { n: numero(Math.max(0, Math.floor(ms / HORA))) }) : tk("○ parada");
}

/** "6 agentes · 2 tarefas na semana": agentes são as execuções, tarefas as concluídas do período. */
function conta(execucoes: number, concluidas: number, recorte: string): string {
  const agentes = tk(execucoes === 1 ? "{n} agente" : "{n} agentes", { n: numero(execucoes) });
  const tarefas = tk(concluidas === 1 ? "{n} tarefa" : "{n} tarefas", { n: numero(concluidas) });
  return `${agentes} · ${tarefas} ${recorte}`;
}

/** Bloco 1: cartão "Todas", um por factory com trabalho no período e a linha "Sem factory"; clicar chama `escolhe` com o id ("" = todas). */
export function Cena({ factories, sem, periodo, agora, escolhida, escolhe, pendente }: {
  factories: CenaFactory[];
  sem: CenaFactory;
  periodo: Periodo;
  /** instante (ms) de onde se conta "parada há N h" */
  agora: number;
  /** id da factory escolhida; "" = todas */
  escolhida: string;
  escolhe: (id: string) => void;
  /** o período novo ainda não chegou: a cena mostra a última resposta, marcada */
  pendente: boolean;
}) {
  const cartoes = cenaDe(factories);
  const linha = linhaSemFactory(sem);
  const recorte = tk(RECORTE[periodo]);
  const titulo = cartoes.length === 1 ? tk("Uma pessoa. Uma factory.") : cartoes.length === 0 ? tk("Nenhuma factory trabalhou neste período.") : tk("{n} factories", { n: numero(cartoes.length) });
  const somaAgentes = cartoes.reduce((s, f) => s + f.execucoes, 0);
  const somaTarefas = cartoes.reduce((s, f) => s + f.concluidas, 0);
  return (
    <div className="cena" data-pendente={pendente ? "" : undefined}>
      <h1 id="h1" data-testid="cena-titulo">{titulo}</h1>
      <p>{tk("Você pede. Vários agentes fazem ao mesmo tempo. Você decide o que é arriscado.")}</p>
      <div className="cena-grade">
        <button type="button" data-testid="cena-todas" className="cena-cartao" aria-pressed={escolhida === ""} onClick={() => escolhe("")}>
          <span className="cena-nome">{tk("Todas as factories")}</span>
          <span className="cena-conta">{conta(somaAgentes, somaTarefas, recorte)}</span>
          {escolhida === "" && <span className="cena-filtrando">{tk("✓ filtrando")}</span>}
        </button>
        {cartoes.map((f) => {
          const on = escolhida === f.id;
          return (
            <button key={f.id} type="button" data-testid="cena-factory" data-estado={f.estado} className="cena-cartao" aria-pressed={on} onClick={() => escolhe(f.id)}>
              <span className="cena-nome">{f.nome}</span>
              <span className="cena-situacao">{situacao(f, agora)}</span>
              <span className="cena-conta">{conta(f.execucoes, f.concluidas, recorte)}</span>
              {on && <span className="cena-filtrando">{tk("✓ filtrando")}</span>}
            </button>
          );
        })}
      </div>
      {linha && (
        <p className="cena-sem leg" data-testid="cena-sem-factory">
          <b>{tk("Sem factory")}</b> {conta(linha.execucoes, linha.concluidas, recorte)}
        </p>
      )}
    </div>
  );
}
