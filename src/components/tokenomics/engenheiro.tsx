// Bloco 2: horas de pessoa ÷ suas horas. Hora de agente não entra na divisão.
import { avisos, soma, type Conta } from "@/lib/tokenomics";
import { horas, horasDePessoa, numero, tk, vezes } from "../format";

function Escala({ n }: { n: number[] }) {
  const [baixo, provavel, alto] = n as [number, number, number];
  const lo = Math.min(1, 10 ** Math.floor(Math.log10(baixo)));
  const hi = Math.max(100, 10 ** Math.ceil(Math.log10(alto)));
  const x = (v: number) => 24 + 312 * (Math.log10(v / lo) / Math.log10(hi / lo));
  const marcas = [25];
  for (let v = lo; v <= hi * 1.01; v *= 10) marcas.push(v);
  return (
    <svg viewBox="0 0 360 60" role="img" aria-label={tk("Estimativa: provável {p}, entre {a} e {b}", { p: vezes(provavel), a: vezes(baixo), b: vezes(alto) })}>
      {marcas.map((v) => (
        <g key={v}>
          <path d={`M${x(v)} 20v16`} className="marca-escala" />
          <text className="mu" x={x(v)} y="54" fontSize="14" textAnchor="middle">{`${numero(v, v < 1 ? 1 : 0)}×`}</text>
        </g>
      ))}
      <path d="M24 28H336" className="linha-base" />
      <path d={`M${x(baixo)} 28H${x(alto)}`} className="linha-faixa" />
      <circle cx={x(baixo)} cy="28" r="7" className="ponta" />
      <circle cx={x(alto)} cy="28" r="7" className="ponta" />
      <circle cx={x(provavel)} cy="28" r="8" className="meio" />
    </svg>
  );
}

const CENARIOS = [["Baixo", 0, 2], ["Provável", 1, 1], ["Alto", 2, 0]] as const;

export function Engenheiro({ c, verTudo }: { c: Conta; verTudo: () => void }) {
  if (!c.vale)
    return (
      <div className="col">
        <h2>{`${tk("Engenheiro")} ${tk("N vezes")}`}</h2>
        <div className="card">
          <p className="abre">{tk("Este número só vale para tudo junto.")}</p>
          <p>{tk("Suas mensagens não dizem de qual factory são. Sem isso, não dá para separar as suas horas por factory ou por tarefa.")}</p>
          <button type="button" data-acao="tudo" onClick={verTudo}>{tk("Ver com tudo junto")}</button>
        </div>
      </div>
    );
  // a lib devolve null (o tipo não diz) quando falta hora de pessoa ou a sua
  const n = c.N as number[] | null;
  const poucosDias = avisos(c).includes("Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.");
  const agentes = soma(c.dias, (x) => x.horasAgente).v;
  const suas = c.dono[1];
  const porPontos = c.est.filter((x) => x.pessoa?.pelosPontos).length;
  return (
    <div className="card est dois">
      <div>
        <h2>
          {tk("Engenheiro")} {n ? <>≈ <span className="gigante">{`${numero(n[1])}×`}</span></> : tk("N vezes")}
          <span className="etq">{tk("estimativa")}</span>
        </h2>
        {n ? (
          <>
            <p className="faixaN">
              {tk("entre {a} e {b}", { a: `${numero(n[0])}×`, b: `${numero(n[2])}×` }).split(/(\S+×)/).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}
            </p>
            {poucosDias && <p className="leg">{tk("Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.")}</p>}
            <p className="apoio">{tk("Cada hora sua vale cerca de {n} horas de uma pessoa.", { n: numero(n[1]) })}</p>
            <Escala n={n} />
            <p className="leg">{tk("escala logarítmica")}</p>
          </>
        ) : (
          <>
            <p><b>{tk("sem dado")}</b></p>
            <p>{tk("Faltam as horas de pessoa ou as suas horas neste período.")}</p>
          </>
        )}
      </div>
      <div>
        <table>
          <caption>{tk("A conta aberta: horas de pessoa ÷ suas horas")}</caption>
          <thead>
            <tr>
              <th>{tk("Cenário")}</th>
              <th>{tk("Horas de pessoa")}</th>
              <th>{tk("Suas horas")}</th>
              <th>{tk("N vezes")}</th>
            </tr>
          </thead>
          <tbody>
            {CENARIOS.map(([nome, i, j], k) => (
              <tr key={nome}>
                <th scope="row">{tk(nome)}</th>
                <td>{horasDePessoa(c.H[i])}</td>
                <td>{horas(c.dono[j])}</td>
                <td><b>{vezes(n?.[k])}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="leg">
          {tk("O cenário baixo divide pouco trabalho por muito tempo seu. O alto, o contrário. Hora de agente não entra.")}
          {c.est.length < c.base.length && ` ${tk("Parcial: só {n} de {m} tarefas têm estimativa.", { n: numero(c.est.length), m: numero(c.base.length) })}`}
          {porPontos > 0 && ` ${tk("Pelos pontos: {n}, com a média das já estimadas com os mesmos pontos.", { n: numero(porPontos) })}`}
        </p>
        {c.alav != null && agentes != null && suas != null ? (
          <p className="leg">
            <b>{tk("Outro número, menor: horas de agente por hora sua, cerca de {n}.", { n: numero(c.alav) })}</b> {tk("São {ag} de agente para {suas} suas.", { ag: horas(agentes), suas: horas(suas) })}
          </p>
        ) : (
          <p className="leg"><b>{tk("sem dado")}</b></p>
        )}
      </div>
    </div>
  );
}
