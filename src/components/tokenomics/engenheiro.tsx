// Bloco 2: horas de pessoa ÷ suas horas. Hora de agente não entra na divisão.
// "Contra a equipe inteira" usa a equipe montada (src/lib/equipe.ts); "Só mão na massa" é um Engenheiro sozinho, o da conta do recorte.
import { avisos, soma, type Conta } from "@/lib/tokenomics";
import type { CodigoCfg, ContaCodigo } from "@/lib/codigo";
import { seuTempoReais, type Conta as ContaEquipe, type EquipeCfg } from "@/lib/equipe";
import { horas, horasDePessoa, numero, tk, vezes } from "../format";

/** Quanto valem as horas da pessoa; quando o número escrito é 1, a frase vai no singular. */
export function fraseDasSuasHoras(horas: number, custo: number): string {
  const h = numero(horas);
  const chave = h === "1" ? "A sua {h} hora vale {r} no período, pelo custo de um Lead." : "As suas {h} horas valem {r} no período, pelo custo de um Lead.";
  return tk(chave, { h, r: `R$ ${numero(custo)}` });
}

/** A faixa da equipe num eixo linear a partir de zero, com no máximo 7 marcas em passos de 1, 2 ou 5. */
function Eixo({ n }: { n: readonly number[] }) {
  const [baixo, provavel, alto] = n as [number, number, number];
  const minimo = (alto || 1) / 6;
  const base = 10 ** Math.floor(Math.log10(minimo));
  const passo = base * [1, 2, 5, 10].find((m) => m * base >= minimo)!;
  const marcas = Array.from({ length: Math.ceil((alto || 1) / passo) + 1 }, (_, i) => i * passo);
  const x = (v: number) => 24 + 312 * (v / marcas[marcas.length - 1]!);
  const casas = passo < 1 ? Math.ceil(-Math.log10(passo)) : 0;
  return (
    <svg className="eixo" viewBox="0 0 360 60" role="img" aria-label={tk("Estimativa: provável {p}, entre {a} e {b}", { p: vezes(provavel), a: vezes(baixo), b: vezes(alto) })}>
      {marcas.map((v) => (
        <g key={v}>
          <path d={`M${x(v)} 20v16`} className="marca-escala" />
          <text className="mu" x={x(v)} y="54" fontSize="14" textAnchor="middle">{`${numero(v, v ? casas : 0)}×`}</text>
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
const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
/** Casas do número sem zeros à direita (1,01; 1,153; 1). */
const semZeros = (v: number) => numero(v, String(v).split(".")[1]?.length ?? 0);

/** A segunda conta, pelo tamanho do código: as linhas, a fórmula, a fonte e o que a enfraquece. Sem número grande. */
function SegundaConta({ k, cfg, diasMes, horasUteisDia }: { k: ContaCodigo; cfg: CodigoCfg; diasMes: number; horasUteisDia: number }) {
  const { N, linhas, soDeUma } = k;
  // zero é dado; registro que falta segue abaixo como "sem dado"
  if (linhas && linhas.codigo === 0) return <p>{tk("Sem código novo no período")}</p>;
  const m = cfg.cenarios;
  return (
    <>
      <p>
        {tk("Provável")} <b>{vezes(N?.[1])}</b> <span className="etq">{tk("estimativa")}</span>
      </p>
      <p className="faixaN">{N ? tk("entre {a} e {b}", { a: vezes(N[0]), b: vezes(N[2]) }) : tk("sem dado")}</p>
      <p className="leg">
        {linhas ? tk("{c} linhas de código e {t} de teste no período", { c: numero(linhas.codigo), t: numero(linhas.teste) }) : tk("sem dado")}
      </p>
      {soDeUma && <p className="leg">{tk("Linhas só desta factory; o número é de todas, porque as suas mensagens não dizem de qual factory são.")}</p>}
      <p className="leg">
        {tk("Fórmula: pessoas-mês = {p} × E × ({f} × k)^B, somadas entre factories; horas = pessoas-mês × {d} × {h}, com k em mil linhas de código.", {
          p: numero(cfg.pessoasMes, 2),
          f: numero(cfg.fator, 1),
          d: numero(diasMes),
          h: numero(horasUteisDia, 1),
        })}
      </p>
      <p className="leg">
        {tk("B e E por cenário: baixo {bb} e {be}; provável {pb} e {pe}; alto {ab} e {ae}.", {
          bb: semZeros(m.baixo.B),
          be: semZeros(m.baixo.E),
          pb: semZeros(m.provavel.B),
          pe: semZeros(m.provavel.E),
          ab: semZeros(m.alto.B),
          ae: semZeros(m.alto.E),
        })}
      </p>
      <p className="leg">{tk("O fator {f} é hipótese nossa, sem fonte.", { f: numero(cfg.fator, 1) })}</p>
      <p className="leg">
        {tk("Fonte")}: <a href={cfg.fonte.url}>{cfg.fonte.titulo}</a>
      </p>
      <p className="leg">{tk("O que enfraquece: a fórmula é de 1997, linha de código não é valor, e o agente escreve mais linhas que gente para a mesma coisa.")}</p>
    </>
  );
}

/** O bloco "Engenheiro N vezes": compara a factory com uma equipe de pessoas. */
export function Engenheiro({ c, eq, cfg, verTudo, codigo, cfgCodigo }: { c: Conta; eq: ContaEquipe; cfg: EquipeCfg; verTudo: () => void; codigo: ContaCodigo | null; cfgCodigo: CodigoCfg }) {
  // a lib devolve null (o tipo não diz) quando falta hora de pessoa ou a sua
  const n = c.N as number[] | null;
  const contra = eq.N;
  const poucosDias = avisos(c).includes("Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.");
  const agentes = soma(c.dias, (x) => x.horasAgente).v;
  const suas = c.dono[1];
  const porPontos = c.est.filter((x) => x.pessoa?.pelosPontos).length;
  const seu = finito(suas) ? seuTempoReais(cfg, suas) : null;
  return (
    <div className="card est dois" data-bloco="engenheiro">
      <div>
        <h2>
          {tk("Engenheiro")} {tk("N vezes")}
        </h2>
        <p className="leg">{tk("Contra a equipe inteira")}</p>
        <div data-n="contra-equipe">
          {contra ? (
            <>
              <p>
                <span className="gigante">{vezes(contra[1])}</span> <span className="etq">{tk("estimativa")}</span>
              </p>
              <p className="faixaN">{tk("entre {a} e {b}", { a: vezes(contra[0]), b: vezes(contra[2]) })}</p>
              <Eixo n={contra} />
            </>
          ) : (
            <>
              <p><b>{tk("sem dado")}</b></p>
              <p>
                {!c.vale
                  ? tk("Este número é de todas as factories")
                  : eq.motivo === "falta quem construa"
                    ? tk("falta quem construa")
                    : tk("Faltam as horas de pessoa ou as suas horas neste período.")}
              </p>
            </>
          )}
        </div>
        {!c.vale && (
          <div className="aviso">
            <p className="abre">{tk("Este número só vale para tudo junto.")}</p>
            <p>{tk("Suas mensagens não dizem de qual factory são. Sem isso, não dá para separar as suas horas por factory ou por tarefa.")}</p>
            <button type="button" data-acao="tudo" onClick={verTudo}>{tk("Ver com tudo junto")}</button>
          </div>
        )}
        {c.vale && poucosDias && <p className="leg">{tk("Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.")}</p>}
        <div data-n="so-mao">
          <p className="leg">{tk("Só mão na massa")}</p>
          <p><b>{n ? vezes(n[1]) : tk("sem dado")}</b> <span className="leg">{tk("Engenheiro sozinho, sem a equipe")}</span></p>
        </div>
        <div data-n="codigo">
          <p className="leg">{tk("Pelo tamanho do código")}</p>
          {codigo ? (
            <SegundaConta k={codigo} cfg={cfgCodigo} diasMes={cfg.diasMes} horasUteisDia={cfg.horasUteisDia} />
          ) : (
            <>
              <p><b>{tk("sem dado")}</b></p>
              <p>{tk("Falta o registro do código por dia.")}</p>
            </>
          )}
        </div>
        <h3>{tk("Suas horas, pelo custo de um Lead")}</h3>
        {finito(suas) && seu !== null ? (
          <p>{fraseDasSuasHoras(suas, seu)}</p>
        ) : (
          <p><b>{tk("sem dado")}</b> {tk("Faltam as horas de pessoa ou as suas horas neste período.")}</p>
        )}
      </div>
      <div>
        <table>
          <caption>{tk("A conta aberta: horas da equipe ÷ suas horas")}</caption>
          <thead>
            <tr>
              <th>{tk("Cenário")}</th>
              <th>{tk("Horas de pessoa")}</th>
              <th>{tk("Horas da equipe")}</th>
              <th>{tk("Suas horas")}</th>
              <th>{tk("N vezes")}</th>
            </tr>
          </thead>
          <tbody>
            {CENARIOS.map(([nome, i, j], k) => (
              <tr key={nome}>
                <th scope="row">{tk(nome)}</th>
                <td>{horasDePessoa(c.H[i])}</td>
                <td>{horasDePessoa(eq.horasEquipe?.[k])}</td>
                <td>{horas(c.dono[j])}</td>
                <td><b>{vezes(contra?.[k])}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="leg">
          {tk("O cenário baixo divide pouco trabalho por muito tempo seu. O alto, o contrário. Horas de execução ficam fora da conta.")}
          {c.est.length < c.base.length && ` ${tk("Parcial: só {n} de {m} tarefas têm estimativa.", { n: numero(c.est.length), m: numero(c.base.length) })}`}
          {porPontos > 0 && ` ${tk("Pelos pontos: {n}, com a média das já estimadas com os mesmos pontos.", { n: numero(porPontos) })}`}
        </p>
        {c.alav != null && agentes != null && suas != null ? (
          <p className="leg">
            <b>{tk("Outro número, menor: horas de execução por hora sua, cerca de {n}.", { n: numero(c.alav) })}</b> {tk("São {ag} de execução para {suas} suas.", { ag: horas(agentes), suas: horas(suas) })}
          </p>
        ) : (
          <p className="leg"><b>{tk("sem dado")}</b></p>
        )}
      </div>
    </div>
  );
}
