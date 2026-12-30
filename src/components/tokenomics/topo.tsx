// Abertura da aba Tokenomics (T-20261222-tokenomics-topo): quatro números, a série por dia e a conta por origem, todos do recorte da página.
// Números e origens vêm de `/api/dashboard` (o total, e cada factory em `porFactory`); tokens, de `/api/tokenomics/camadas`;
// dias e tarefas, de `calc` (a mesma conta da página). Aqui só se mostra: a soma já vem fechada do servidor.
import { useState, type ReactNode } from "react";
import type { Conta, DiaFactory } from "@/lib/tokenomics";
import type { Camadas, Soma } from "@/server/camadas";
import type { Bloco, Origens, dashboard } from "@/server/dashboard";
import { diaCurto, dolar, int, numero, tk, type ChaveTk } from "../format";
import { diasEntre, duasContas, type HorasDoDia, type LinhaDia } from "./horas24-conta";
import "./topo.css";

type Resposta = ReturnType<typeof dashboard>;
/** Um recorte da conta: o total (sem factory) ou uma factory, no mesmo formato. */
type Alvo = { custo: { nanoUsd: number | null; modelosSemPreco: string[] }; tempo: { ms: number | null }; origens: Origens };
/** O que a série mostra: US$ por dia ou horas de agente por dia. */
type Medida = "usd" | "horas";
/** Uma célula: o valor, e o motivo quando falta dado ou o número é estimativa. */
type Celula = { valor: string; motivo?: string | null };

const HORA_MS = 3_600_000;
/** Horas sem casa decimal quando são inteiras ("42 h"); com uma casa quando não ("0,5 h"). */
const horasTexto = (h: number) => `${numero(h, Number.isInteger(h) ? 0 : 1)} h`;

export type Tempos = { somada: number | null; ativo: number | null; aberta: number | null };

/**
 * Os três tempos do recorte: a soma e a conversa aberta são as contas do mapa (`duasContas`); o tempo com agente ativo é a
 * união dos intervalos, já pronta por dia em `horasRelogio`. Sem nenhum dia medido, falta o dado (`null`), não zero.
 */
export function tresTempos(linhas: (LinhaDia & { horasRelogio: number | null })[], horas: HorasDoDia | undefined, f: string, de: string, ate: string): Tempos {
  const dias = diasEntre(de, ate);
  const alvo = f || "todas";
  const unidos = linhas.flatMap((l) => (l.factory === alvo && l.dia >= de && l.dia <= ate && l.horasRelogio !== null ? [l.horasRelogio] : []));
  if (!horas) return { somada: null, ativo: null, aberta: null };
  const { agente, aberta } = duasContas(linhas, horas, f, dias);
  // a união nunca passa da soma nem da conversa aberta: o teto só tira a sobra do arredondamento de cada dia
  const ativo = unidos.length ? Math.min(unidos.reduce((s, h) => s + h, 0), agente, aberta ?? agente) : null;
  return { somada: agente > 0 || unidos.length ? agente : null, ativo, aberta: dias.length ? aberta : null };
}

/** Tokens do recorte. Sem chamada, o total é zero de verdade (a contagem de chamadas é zero); com chamada, um campo sem dado deixa o total sem dado. */
function tokensDe(s: Soma): number | null {
  if (s.chamadas === 0) return 0;
  const partes = [s.nova, s.gravada, s.relida, s.sai];
  return partes.some((v) => v === null) ? null : partes.reduce<number>((soma, v) => soma + (v ?? 0), 0);
}

/** Um indicador, com o motivo quando há. */
function Cartao({ id, rotulo, celula }: { id: string; rotulo: string; celula: Celula }) {
  return (
    <div className="topo-cartao" data-testid={`tokenomics-topo-${id}`}>
      <dt>{rotulo}</dt>
      <dd>{celula.valor}</dd>
      {celula.motivo ? <dd className="topo-motivo">{celula.motivo}</dd> : null}
    </div>
  );
}

/** Os indicadores do recorte, o gráfico por dia e o tempo e custo por origem. O que falta aparece como "sem dado" ou "Carregando". */
export function Topo({ f, c, r, tokensDoRecorte, diasCivis24h, tempos, indice, carregando = false }: {
  tempos: Tempos;
  /** o índice da página, logo depois dos quatro indicadores */
  indice: ReactNode;
  f: string;
  c: Conta;
  r: Resposta | null;
  tokensDoRecorte: Camadas | null;
  diasCivis24h: boolean;
  /** o recorte novo ainda não chegou: os três números do servidor dizem Carregando e as origens não aparecem */
  carregando?: boolean;
}) {
  const [medida, setMedida] = useState<Medida>("usd");
  // o recorte da factory escolhida; sem ela, o total. Factory sem trabalho no período não tem recorte (`null`). Enquanto carrega, não há recorte: o anterior não aparece sob o nome novo.
  const alvo: Alvo | null = carregando || r === null ? null : f ? (r.porFactory[f] ?? null) : r;
  const semTrabalho = tk("sem dado: a factory não tem trabalho neste período");
  const semConta = tk("sem dado: a conta de custo não chegou");
  /** Por que o custo falta: modelo sem preço, ou a conta não chegou. */
  const motivoCusto = (a: Alvo) => (a.custo.modelosSemPreco.length > 0 ? tk("custo não calculado: falta o preço deste modelo") : semConta);

  let equivalente: Celula = { valor: tk("sem dado") };
  if (carregando) equivalente = { valor: tk("Carregando") };
  else if (r && !alvo) equivalente = { valor: tk("sem dado"), motivo: semTrabalho };
  else if (alvo) {
    equivalente = alvo.custo.nanoUsd === null
      ? { valor: tk("sem dado"), motivo: motivoCusto(alvo) }
      : { valor: dolar(alvo.custo.nanoUsd / 1e9), motivo: tk("Estimativa de API do resumo FinOps.") };
  }

  let tokens: Celula = { valor: tk("sem dado") };
  if (carregando) tokens = { valor: tk("Carregando") };
  else if (!tokensDoRecorte) tokens = { valor: tk("sem dado"), motivo: tk("sem dado: a conta de tokens não chegou") };
  else {
    const total = tokensDe(tokensDoRecorte.total);
    tokens = total === null
      ? { valor: tk("sem dado"), motivo: tk("sem dado: a conta de tokens não chegou") }
      : { valor: int(total), motivo: tokensDoRecorte.total.chamadas === 0 ? tk("nenhuma chamada neste recorte") : tk("Linhas de uso no recorte da página.") };
  }

  const linhasDeTempo: [ChaveTk, number | null][] = [["Execução somada", tempos.somada], ["Com ao menos um agente ativo", tempos.ativo], ["Conversa aberta com pausas", tempos.aberta]];

  // Tarefas concluídas de produto com custo no recorte. No total, o custo sem factory sai do numerador (como na amostra); a factory já vem sem ele.
  const tarefas = c.unid.filter((x) => x.usd !== null).length;
  const semVinculo = r ? r.origens.semVinculo.custoCentavos : null;
  let porTarefa: Celula = { valor: tk("sem dado") };
  if (carregando) porTarefa = { valor: tk("Carregando") };
  else if (r && !alvo) porTarefa = { valor: tk("sem dado"), motivo: semTrabalho };
  else if (alvo) {
    const numerador = alvo.custo.nanoUsd === null ? null : f ? alvo.custo.nanoUsd : semVinculo === null ? null : alvo.custo.nanoUsd - semVinculo * 1e7;
    if (numerador === null) porTarefa = { valor: tk("sem dado"), motivo: motivoCusto(alvo) };
    else if (tarefas === 0) porTarefa = { valor: tk("sem dado"), motivo: tk("sem tarefa concluída com custo neste recorte") };
    else porTarefa = { valor: dolar(numerador / 1e9 / tarefas), motivo: tk("Resumo FinOps por {n} tarefas concluídas de produto com custo", { n: numero(tarefas) }) };
  }

  /** O valor do dia na medida escolhida; sem dado, `null`. */
  const valorDia = (d: DiaFactory): number | null => (medida === "usd" ? d.usd : d.horasAgente);
  const maximo = Math.max(0, ...c.dias.map((d) => valorDia(d) ?? 0));
  // as origens de cada recorte: agentes, conversas vinculadas e sem vínculo (uma vez cada, na mesma ordem da conta)
  const origens: [ChaveTk, Bloco][] = alvo
    ? [["agentes", alvo.origens.agentes], ["conversas vinculadas", alvo.origens.conversasVinculadas], ["sem vínculo", alvo.origens.semVinculo]]
    : [];

  return (
    <div className="topo">
      <h2>{tk("Números e gráficos do recorte")}</h2>
      {diasCivis24h && <p className="topo-nota">{tk("Em 24h, este total usa os dias civis inteiros de São Paulo tocados pelo período.")}</p>}
      <dl className="topo-cartoes">
        <Cartao id="equivalente" rotulo={tk("Equivalente em API")} celula={equivalente} />
        <Cartao id="custo-tarefa" rotulo={tk("Custo por tarefa")} celula={porTarefa} />
        <Cartao id="tokens" rotulo={tk("Tokens processados")} celula={tokens} />
        <div className="topo-cartao topo-horas" data-testid="tokenomics-topo-horas">
          <dt>{tk("Horas de execução")}</dt>
          <dd>
            <ul>
              {linhasDeTempo.map(([nome, h]) => (
                <li key={nome}><span>{tk(nome)}</span> <b>{h === null ? tk("sem dado") : `${numero(h, 1)} h`}</b></li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      {indice}
      <h3>{tk("Por dia no recorte")}</h3>
      <p className="topo-nota">{tk("Série diária de execuções não sintéticas, no nível da página.")}</p>
      <div className="topo-medida" role="group" aria-label={tk("Medida do gráfico")}>
        <button type="button" aria-pressed={medida === "usd"} onClick={() => setMedida("usd")}>{tk("US$")}</button>
        <button type="button" aria-pressed={medida === "horas"} onClick={() => setMedida("horas")}>{tk("Horas de execução")}</button>
      </div>
      {c.dias.length === 0 ? (
        <p className="topo-nota">{tk("sem dado neste período")}</p>
      ) : (
        <ol>
          {c.dias.map((d) => {
            const v = valorDia(d);
            const largura = v !== null && maximo > 0 ? (v / maximo) * 100 : 0;
            const texto = medida === "usd"
              ? (d.usd === null ? tk("sem dado") : dolar(d.usd))
              : (d.horasAgente === null ? tk("sem dado") : horasTexto(d.horasAgente));
            return (
              <li key={d.dia} className="topo-dia" data-testid="tokenomics-topo-dia-item">
                <span>{diaCurto(d.dia)}</span>
                <span className="topo-barra" aria-hidden="true"><span style={{ width: `${largura}%` }} /></span>
                <span className="topo-dia-valor">{texto}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="topo-nota">{tk("As barras começam em zero")}</p>

      <h3>{tk("Tempo e custo por origem")}</h3>
      {carregando ? <p className="topo-nota">{tk("Carregando")}</p> : null}
      <ul className="topo-origens">
        {origens.map(([nome, b]) => {
          const custo = b.custoCentavos === null ? tk("sem dado") : dolar(b.custoCentavos / 100);
          const motivo = b.custoCentavos !== null ? null
            : b.semPreco.length > 0 ? tk("custo não calculado: falta o preço deste modelo")
              : b.execucoes === 0 ? tk("sem dado: nenhuma execução nesta origem")
                : semConta;
          return (
            <li key={nome} className="topo-origem" data-testid="tokenomics-topo-origem-item">
              <div className="topo-origem-linha">
                <span>{tk(nome)}</span>
                <span className="topo-origem-valor">{horasTexto(b.ms / HORA_MS)} · {custo}</span>
              </div>
              {motivo ? <p className="topo-nota">{motivo}</p> : null}
            </li>
          );
        })}
      </ul>
      {f && r && !carregando ? (
        <p className="topo-sem-factory" data-testid="tokenomics-topo-sem-factory">
          {r.origens.semVinculo.custoCentavos === null
            ? tk("sem vínculo · fora desta factory · custo não calculado")
            : tk("sem vínculo · fora desta factory · custa {usd}", { usd: dolar(r.origens.semVinculo.custoCentavos / 100) })}
        </p>
      ) : null}
    </div>
  );
}
