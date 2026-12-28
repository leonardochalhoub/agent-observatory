// Abertura da aba Tokenomics (T-20261222-tokenomics-topo): quatro números, a série por dia e a conta por origem, todos do recorte da página.
// Números e origens vêm de `/api/dashboard` (o total, e cada factory em `porFactory`); tokens, de `/api/tokenomics/camadas`;
// dias e tarefas, de `calc` (a mesma conta da página). Aqui só se mostra: a soma já vem fechada do servidor.
import { useState } from "react";
import type { Conta, DiaFactory } from "@/lib/tokenomics";
import type { Camadas, Soma } from "@/server/camadas";
import type { Bloco, Origens, dashboard } from "@/server/dashboard";
import { useBatida, useBusca } from "../data";
import { diaCurto, dolar, int, numero, tk, type ChaveTk } from "../format";
import "./topo.css";

type Resposta = ReturnType<typeof dashboard>;
/** Um recorte da conta: o total (sem factory) ou uma factory, no mesmo formato. */
type Alvo = { custo: { nanoUsd: number | null; modelosSemPreco: string[] }; tempo: { ms: number | null }; origens: Origens };
/** O que a série mostra: US$ por dia ou horas de agente por dia. */
type Medida = "usd" | "horas";
/** Uma célula: o valor, e o motivo quando falta dado ou o número é estimativa. */
type Celula = { valor: string; motivo?: string | null };

const HORA_MS = 3_600_000;
const CARREGANDO = "…";
/** Horas sem casa decimal quando são inteiras ("42 h"); com uma casa quando não ("0,5 h"). */
const horasTexto = (h: number) => `${numero(h, Number.isInteger(h) ? 0 : 1)} h`;

/** Tokens do recorte. Sem chamada, o total é zero de verdade (a contagem de chamadas é zero); com chamada, um campo sem dado deixa o total sem dado. */
function tokensDe(s: Soma): number | null {
  if (s.chamadas === 0) return 0;
  const partes = [s.nova, s.gravada, s.relida, s.sai];
  return partes.some((v) => v === null) ? null : partes.reduce<number>((soma, v) => soma + (v ?? 0), 0);
}

function Cartao({ id, rotulo, celula }: { id: string; rotulo: string; celula: Celula }) {
  return (
    <div className="topo-cartao" data-testid={`tokenomics-topo-${id}`}>
      <dt>{rotulo}</dt>
      <dd>{celula.valor}</dd>
      {celula.motivo ? <dd className="topo-motivo">{celula.motivo}</dd> : null}
    </div>
  );
}

export function Topo({ periodo, de, ate, f, c }: {
  /** o período da página (`intervalo` usa `de` e `ate`, os da conta de dias) */
  periodo: string;
  de: string;
  ate: string;
  /** a factory escolhida no alto; "" = todas */
  f: string;
  c: Conta;
}) {
  const [medida, setMedida] = useState<Medida>("usd");
  const pedido = new URLSearchParams({ periodo });
  const tokensPedido = new URLSearchParams({ periodo, camada: f ? `f${f}` : "tudo" });
  if (periodo === "intervalo") {
    pedido.set("from", de);
    pedido.set("to", ate);
    tokensPedido.set("from", de);
    tokensPedido.set("to", ate);
  }
  if (f) tokensPedido.set("factory", f);
  const dash = useBusca<Resposta>(`/api/dashboard?${pedido}`, useBatida(10_000));
  const tok = useBusca<Camadas>(`/api/tokenomics/camadas?${tokensPedido}`, useBatida(10_000));

  const r = dash.data;
  // o recorte da factory escolhida; sem ela, o total. Factory sem trabalho no período não tem recorte (`null`).
  const alvo: Alvo | null = r === null ? null : f ? (r.porFactory[f] ?? null) : r;
  const semTrabalho = tk("sem dado: a factory não tem trabalho neste período");
  const semConta = tk("sem dado: a conta de custo não chegou");
  const motivoCusto = (a: Alvo) => (a.custo.modelosSemPreco.length > 0 ? tk("custo não calculado: falta o preço deste modelo") : semConta);

  let equivalente: Celula = { valor: CARREGANDO };
  if (r && !alvo) equivalente = { valor: tk("sem dado"), motivo: semTrabalho };
  else if (alvo) {
    equivalente = alvo.custo.nanoUsd === null
      ? { valor: tk("sem dado"), motivo: motivoCusto(alvo) }
      : { valor: dolar(alvo.custo.nanoUsd / 1e9), motivo: tk("Custo é estimativa em equivalente de API, não é cobrança.") };
  }

  let tokens: Celula = { valor: CARREGANDO };
  if (tok.falhou && !tok.data) tokens = { valor: tk("sem dado"), motivo: tk("sem dado: a conta de tokens não chegou") };
  else if (tok.data) {
    const total = tokensDe(tok.data.total);
    tokens = total === null
      ? { valor: tk("sem dado"), motivo: tk("sem dado: a conta de tokens não chegou") }
      : { valor: int(total), motivo: tok.data.total.chamadas === 0 ? tk("nenhuma chamada neste recorte") : null };
  }

  let atividade: Celula = { valor: CARREGANDO };
  if (r && !alvo) atividade = { valor: tk("sem dado"), motivo: semTrabalho };
  else if (alvo) {
    atividade = alvo.tempo.ms === null
      ? { valor: tk("sem dado"), motivo: tk("sem dado: a conta de tempo não chegou") }
      : { valor: horasTexto(alvo.tempo.ms / HORA_MS) };
  }

  // Tarefas concluídas de produto com custo no recorte. No total, o custo sem factory sai do numerador (como na amostra); a factory já vem sem ele.
  const tarefas = c.unid.filter((x) => x.usd !== null).length;
  const semVinculo = r ? r.origens.semVinculo.custoCentavos : null;
  let porTarefa: Celula = { valor: CARREGANDO };
  if (r && !alvo) porTarefa = { valor: tk("sem dado"), motivo: semTrabalho };
  else if (alvo) {
    const numerador = alvo.custo.nanoUsd === null ? null : f ? alvo.custo.nanoUsd : semVinculo === null ? null : alvo.custo.nanoUsd - semVinculo * 1e7;
    if (numerador === null) porTarefa = { valor: tk("sem dado"), motivo: motivoCusto(alvo) };
    else if (tarefas === 0) porTarefa = { valor: tk("sem dado"), motivo: tk("sem tarefa concluída com custo neste recorte") };
    else porTarefa = { valor: dolar(numerador / 1e9 / tarefas), motivo: tk("média de {n} tarefas concluídas com custo", { n: numero(tarefas) }) };
  }

  const valorDia = (d: DiaFactory): number | null => (medida === "usd" ? d.usd : d.horasAgente);
  const maximo = Math.max(0, ...c.dias.map((d) => valorDia(d) ?? 0));
  // as origens de cada recorte: agentes, conversas vinculadas e sem vínculo (uma vez cada, na mesma ordem da conta)
  const origens: [ChaveTk, Bloco][] = alvo
    ? [["agentes", alvo.origens.agentes], ["conversas vinculadas", alvo.origens.conversasVinculadas], ["sem vínculo", alvo.origens.semVinculo]]
    : [];

  return (
    <div className="topo">
      <h2>{tk("Números e gráficos do recorte")}</h2>
      <dl className="topo-cartoes" aria-busy={r === null}>
        <Cartao id="equivalente" rotulo={tk("Equivalente em API")} celula={equivalente} />
        <Cartao id="tokens" rotulo={tk("Tokens processados")} celula={tokens} />
        <Cartao id="atividade" rotulo={tk("Tempo de atividade")} celula={atividade} />
        <Cartao id="custo-tarefa" rotulo={tk("Custo por tarefa")} celula={porTarefa} />
      </dl>
      {dash.falhou && r === null ? (
        <div role="alert">
          <p className="topo-nota">{tk("Não foi possível carregar os dados.")}</p>
          <button type="button" className="pausar" onClick={dash.tentar}>{tk("Tentar de novo")}</button>
        </div>
      ) : null}

      <h3>{tk("Por dia no recorte")}</h3>
      <div className="topo-medida" role="group" aria-label={tk("Medida do gráfico")}>
        <button type="button" aria-pressed={medida === "usd"} onClick={() => setMedida("usd")}>{tk("US$")}</button>
        <button type="button" aria-pressed={medida === "horas"} onClick={() => setMedida("horas")}>{tk("Horas")}</button>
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
      {f && r ? (
        <p className="topo-sem-factory" data-testid="tokenomics-topo-sem-factory">
          {r.origens.semVinculo.custoCentavos === null
            ? tk("sem vínculo · fora desta factory · custo não calculado")
            : tk("sem vínculo · fora desta factory · custa {usd}", { usd: dolar(r.origens.semVinculo.custoCentavos / 100) })}
        </p>
      ) : null}
    </div>
  );
}
