// Bloco 3: o dia de 24 horas, relógio e agente, e as fotos com crédito.
import { useEffect, useRef, useState } from "react";
import { dia, mediana, type Conta, type TokenomicsConfig } from "@/lib/tokenomics";
import { diaCurto, horas, minutosDeHoras, numero, tk, type ChaveTk } from "../format";

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const horasCurtas = (h: number) => (h < 1 ? minutosDeHoras(h) : horas(h));

export function Foto({ nome, fotos, alt, legenda, classe = "faixaf" }: { nome: "ceu" | "via" | "esteira"; fotos: TokenomicsConfig["fotos"]; alt: ChaveTk; legenda: ChaveTk; classe?: "faixaf" | "grande" }) {
  const f = fotos?.[nome];
  if (!f) return null;
  return (
    <figure className={`fig col ${classe}`}>
      <img src={`/tokenomics/${nome}.webp`} alt={tk(alt)} />
      <figcaption>
        {tk(legenda)} {tk("Foto: {autor}, {licenca},", { autor: f.autor, licenca: f.licenca })} <a href={f.pagina} rel="noreferrer">{tk("Wikimedia Commons")}</a>.
      </figcaption>
    </figure>
  );
}

function Intro({ fotos }: { fotos: TokenomicsConfig["fotos"] }) {
  return (
    <div className="dois centro">
      <div>
        <p>{tk("Um agente é um programa de inteligência artificial que lê, escreve e testa sozinho. Nesta factory, o SUPERVISOR divide o pedido, cada WORKER faz uma parte e os testes conferem o resultado. Cada projeto tem a sua factory. “Token” é o pedaço de texto que o modelo lê ou escreve; é por ele que se calcula o preço.")}</p>
      </div>
      <Foto nome="ceu" fotos={fotos} alt="Cúpulas de um observatório numa colina, com lago e montanhas ao fundo." legenda="Um observatório: este painel observa o trabalho dos agentes." classe="grande" />
    </div>
  );
}

function Grafico({ c }: { c: Conta }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(434);
  useEffect(() => {
    const el = caixa.current!;
    const observa = new ResizeObserver(() => el.clientWidth && setW(el.clientWidth));
    observa.observe(el);
    return () => observa.disconnect();
  }, []);
  const H = 220;
  const m = 34;
  const d = c.dias;
  const max = Math.max(24, ...d.flatMap((x) => [x.horasAgente, x.horasRelogio]).filter(finito)) * 1.08;
  const y = (v: number) => H - 28 - ((H - 48) * v) / max;
  const g = (W - m) / d.length;
  const bw = Math.max(2, g * 0.36);
  const passo = max > 120 ? 48 : max > 60 ? 24 : 12;
  const cada = Math.ceil(42 / g);
  const marcas = Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo);
  return (
    <div ref={caixa}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tk("Horas por dia: relógio (barra vazada) e agente (barra cheia). Os valores estão na tabela abaixo.")}>
        {marcas.map((v) => (
          <g key={v}>
            <path d={`M${m} ${y(v)}H${W}`} className="linha-base" />
            <text className="mu" x={m - 5} y={y(v) + 4} fontSize="12" textAnchor="end">{v}</text>
          </g>
        ))}
        {d.map((x, i) => {
          const X = m + i * g + g * 0.12;
          return (
            <g key={x.dia}>
              {finito(x.horasRelogio) && <rect x={X} y={y(x.horasRelogio)} width={bw} height={y(0) - y(x.horasRelogio)} className="barra-relogio" />}
              {finito(x.horasAgente) && <rect x={X + bw + 1} y={y(x.horasAgente)} width={bw} height={y(0) - y(x.horasAgente)} className="robo" />}
              {i % cada === 0 && <text className="mu" x={Math.min(X + bw, W - 18)} y={H - 8} fontSize="12" textAnchor="middle">{diaCurto(x.dia)}</text>}
            </g>
          );
        })}
        <path d={`M${m} ${y(24)}H${W}`} className="linha-24" />
        <text x={m + 3} y={y(24) - 5} fontSize="12" fontWeight="600">24 h</text>
      </svg>
    </div>
  );
}

/** " 23/12 ainda está em andamento" quando o último dia do gráfico é o de hoje. */
function emCurso(c: Conta, geradoEm: string | undefined): string {
  const ultimo = c.dias[c.dias.length - 1];
  if (!geradoEm || !ultimo || ultimo.dia !== dia(geradoEm)) return "";
  const hora = Number(new Date(geradoEm).toLocaleString("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }));
  return ` ${tk("{dia} ainda está em andamento", { dia: diaCurto(ultimo.dia) })}${hora < 6 ? ` ${tk("(só madrugada)")}` : ""}.`;
}

function BarraDeTempo({ rotulo, valor, max }: { rotulo: string; valor: number | null; max: number }) {
  return (
    <div className="linha">
      <span>{rotulo}: <b>{finito(valor) ? minutosDeHoras(valor) : tk("sem dado")}</b></span>
      <div className="tr">{finito(valor) && <i style={{ width: `${(100 * valor) / max}%` }} />}</div>
    </div>
  );
}

function UmaTarefa({ c }: { c: Conta }) {
  const x = c.um!;
  const r = finito(x.relogioMin) ? x.relogioMin / 60 : null;
  if (r === null && !finito(x.horasAgente))
    return (
      <div className="col">
        <h2>{tk("Uma tarefa dentro do dia")}</h2>
        <p className="abre">{tk("Não há registro de tempo desta tarefa.")}</p>
      </div>
    );
  const max = Math.max(r ?? 0, x.horasAgente ?? 0) || 1;
  return (
    <div className="col">
      <h2>{tk("Uma tarefa dentro do dia")}</h2>
      <p className="abre">{tk("“{titulo}” levou {rel} no relógio e {ag} de agente.", { titulo: x.titulo, rel: minutosDeHoras(r), ag: minutosDeHoras(x.horasAgente) })}</p>
      <p>{tk("“Hora de relógio” é o tempo que passou. “Hora de agente” soma o tempo de cada agente trabalhando.")}</p>
      <div className="barras">
        <BarraDeTempo rotulo={tk("Relógio")} valor={r} max={max} />
        <BarraDeTempo rotulo={tk("Agentes somados")} valor={x.horasAgente} max={max} />
      </div>
      <p className="leg">{tk("Não há registro dia a dia de uma tarefa sozinha.")}</p>
    </div>
  );
}

export function Dia({ c, fotos, geradoEm, escolhida }: { c: Conta; fotos: TokenomicsConfig["fotos"]; geradoEm: string | undefined; escolhida: boolean }) {
  if (escolhida && c.um)
    return (
      <>
        <Intro fotos={fotos} />
        <UmaTarefa c={c} />
      </>
    );
  const ag = mediana(c.dias.map((x) => x.horasAgente));
  const rel = mediana(c.dias.map((x) => x.horasRelogio));
  const pico = c.dias.filter((x) => finito(x.pico)).sort((a, b) => b.pico! - a.pico!)[0];
  const titulo =
    ag === null
      ? tk("O dia tem 24 horas; neste recorte falta o registro.")
      : ag > 24
        ? tk("O dia tem 24 horas; a factory trabalhou {n} horas nele.", { n: numero(ag, 1) })
        : tk("O dia tem 24 horas; a factory somou {t} de trabalho.", { t: ag < 1 ? minutosDeHoras(ag) : tk("{n} horas", { n: numero(ag, 1) }) });
  return (
    <>
      <Intro fotos={fotos} />
      <div className="dois">
        <div>
          <h2>{titulo}</h2>
          <p className="abre">
            {rel !== null && ag !== null ? tk("Num dia típico houve alguém trabalhando por {rel} no relógio. Como vários agentes trabalham juntos, a soma deles é {ag}.", { rel: horasCurtas(rel), ag: horasCurtas(ag) }) : <b>{tk("sem dado")}</b>}
          </p>
        </div>
        <div>
          {c.dias.length ? (
            <>
              <figure className="grafico">
                <p className="chave" aria-hidden="true">
                  <span><i />{tk("relógio")}</span>
                  <span><i className="cheia" />{tk("agente")}</span>
                </p>
                <Grafico c={c} />
                <figcaption>
                  {tk("Relógio e agente são medidos.")}
                  {pico && ` ${tk(pico.pico === 1 ? "No pico, {n} agente ao mesmo tempo ({dia})." : "No pico, {n} agentes ao mesmo tempo ({dia}).", { n: numero(pico.pico), dia: diaCurto(pico.dia) })}`}
                  {` ${tk("“Dia típico” é o do meio (mediana).")}`}
                  <b>{emCurso(c, geradoEm)}</b>
                </figcaption>
              </figure>
              <details data-d="dias">
                <summary>{tk("Ver os números dia a dia")}</summary>
                <table>
                  <thead>
                    <tr>
                      <th>{tk("Dia")}</th>
                      <th>{tk("Relógio")}</th>
                      <th>{tk("Agente")}</th>
                      <th>{tk("Em média juntos")}</th>
                      <th>{tk("Pico")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.dias.map((x) => (
                      <tr key={x.dia}>
                        <td>{diaCurto(x.dia)}</td>
                        <td>{horas(x.horasRelogio)}</td>
                        <td>{horas(x.horasAgente)}</td>
                        <td>{numero(x.media, 1)}</td>
                        <td>{numero(x.pico)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          ) : (
            <p><b>{tk("sem dado")}</b></p>
          )}
        </div>
      </div>
      <Foto nome="via" fotos={fotos} alt="Céu noturno estrelado com a faixa da Via Láctea." legenda="A noite também conta: os agentes não param quando escurece." />
    </>
  );
}
