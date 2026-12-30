// O bloco das 24 horas: o título (em quantas horas tiveram agente), as duas contas, as barras de hoje ou a grade
// (uma linha por dia; 6 meses, uma por semana) e as duas fotos. Setas andam pela grade; mouse, foco e toque mostram o painel.
import { useRef, useState, type KeyboardEvent } from "react";
import type { TokenomicsConfig } from "@/lib/tokenomics";
import { diaCurto, minutos, numero, tk } from "../format";
import { Foto } from "./dia";
import { agoraSP, celulasDaLinha, contaDoTitulo, DESDE, diasEntre, duasContas, faixa, porFactoria, semanasDe, type HorasDoDia, type LinhaDia } from "./horas24-conta";
import type { Periodo } from "./filtro";

/** Uma linha da grade: um dia, ou uma semana nos 6 meses. `chave` é o primeiro dia. */
type Grupo = { chave: string; dias: string[]; rotulo: string; de: string; ate: string };
/** A célula escolhida: a linha pela chave (o dia) e a hora. */
type Sel = { chave: string; h: number; botao?: boolean };

const HORAS_DO_EIXO = [0, 6, 12, 18];
// Mesmos intervalos de faixa(): o limite inferior entra, o superior fica na próxima cor.
const FAIXAS = ["0", "0 < n < 1", "1 ≤ n < 3", "3 ≤ n < 6", "6 ≤ n < 12", "12+"] as const;

/** Uma linha da grade (um dia ou uma semana) com rótulo e datas. */
function grupoDe(s: string[]): Grupo {
  const [ini, fim] = [s[0], s[s.length - 1]];
  return { chave: ini, dias: s, rotulo: s.length === 1 ? diaCurto(ini) : tk("de {de} a {ate}", { de: diaCurto(ini), ate: diaCurto(fim) }), de: ini, ate: fim };
}

/** "1,0 agente trabalhando" ou "0,8 agentes trabalhando": o plural pelo número que a pessoa lê. */
const agentesTexto = (v: number) => (Math.round(v * 10) === 10 ? tk("{n} agente trabalhando", { n: numero(v, 1) }) : tk("{n} agentes trabalhando", { n: numero(v, 1) }));

/** O valor da célula no atributo da tela: vazio quando não há registro; o zero continua zero. */
const valorDaCelula = (v: number | null) => (v === null ? "" : String(Number(v.toFixed(2))));

/** Agentes trabalhando em cada hora do dia: barras em Hoje, grade nos outros períodos. Hora sem registro ou que não começou não vira zero. */
export function Horas24({ periodo, de, ate, factory, horasDoDia, linhas, fabricas, agora, fotos, escolhe }: {
  periodo: Periodo;
  /** o recorte, já limitado ao que a resposta cobre */
  de: string;
  ate: string;
  /** "" = todas as factories */
  factory: string;
  horasDoDia: HorasDoDia | undefined;
  linhas: LinhaDia[];
  /** as factories, na ordem em que aparecem no painel */
  fabricas: { id: string; nome: string }[];
  /** o instante (ISO) em que a resposta foi gerada */
  agora: string;
  fotos: TokenomicsConfig["fotos"];
  /** o rótulo de um dia ou de uma semana põe esse recorte */
  escolhe: (de: string, ate: string) => void;
}) {
  const dias = diasEntre(de, ate);
  const grupos = (periodo === "6meses" ? semanasDe(dias) : dias.map((d) => [d])).map(grupoDe);
  const relogio = agoraSP(agora);
  const horas: HorasDoDia = horasDoDia ?? {};
  const valores = grupos.map((g) => horasDoDia ? celulasDaLinha(horas, factory, g.dias, relogio) : Array<null>(24).fill(null));
  const [sel, setSel] = useState<Sel | null>(null);
  const celulas = useRef(new Map<string, HTMLButtonElement>());

  // a seleção guarda o dia, não a posição: quando a grade muda de tamanho, ela some em vez de apontar para outra linha
  const gi = sel ? grupos.findIndex((g) => g.chave === sel.chave) : -1;
  const ativo = sel && gi >= 0 ? { g: grupos[gi], h: sel.h, v: valores[gi][sel.h] } : null;
  // a célula de Tab: a escolhida, ou a primeira (as outras ficam fora da ordem do Tab e andam com as setas)
  const foco = ativo ? { chave: ativo.g.chave, h: ativo.h } : { chave: grupos[0]?.chave, h: 0 };

  // os botões do celular andam em ordem de tempo: de 23h passa para a linha seguinte
  const posicao = ativo ? gi * 24 + ativo.h : -1;
  /** Seleciona a célula pela posição no tempo. */
  const irPara = (p: number) => setSel({ chave: grupos[Math.floor(p / 24)].chave, h: p % 24, botao: true });

  /** O nome da factory; desconhecida, o próprio id. */
  const nomeDe = (id: string) => fabricas.find((f) => f.id === id)?.nome ?? id;

  /** O painel e o nome da célula: o dia, a hora e os agentes; num dia, também de qual factory e quantos minutos. */
  const fraseDe = (g: Grupo, h: number, v: number | null): string => {
    const hora = `${h}h`;
    if (v === null) return !horasDoDia || g.ate < DESDE ? tk("{dia}, {h}: sem registro", { dia: g.rotulo, h: hora }) : tk("{dia}, {h}: ainda não começou", { dia: g.rotulo, h: hora });
    if (g.dias.length > 1)
      return v > 0 ? tk("{dia}, {h}: {agentes}, em média.", { dia: g.rotulo, h: hora, agentes: agentesTexto(v) }) : tk("{dia}, {h}: sem trabalho registrado.", { dia: g.rotulo, h: hora });
    const lista = porFactoria(horas, g.chave, h, factory ? [factory] : fabricas.map((f) => f.id))
      .map((x) => `${nomeDe(x.id)}: ${minutos(x.min)}`)
      .join(" · ");
    return lista ? tk("{dia}, {h}: {agentes}. {fabricas}", { dia: g.rotulo, h: hora, agentes: agentesTexto(v), fabricas: lista }) : tk("{dia}, {h}: sem trabalho registrado.", { dia: g.rotulo, h: hora });
  };

  /** As setas andam pela grade; o foco vai com a célula, e o painel acompanha pelo foco. */
  const anda = (ev: KeyboardEvent<HTMLButtonElement>, g: number, h: number) => {
    let passo: [number, number] | null = null;
    switch (ev.key) {
      case "ArrowLeft": passo = [0, -1]; break;
      case "ArrowRight": passo = [0, 1]; break;
      case "ArrowUp": passo = [-1, 0]; break;
      case "ArrowDown": passo = [1, 0]; break;
    }
    if (!passo) return;
    ev.preventDefault();
    celulas.current.get(`${g + passo[0]}-${h + passo[1]}`)?.focus();
  };

  /** Guarda ou solta o botão de cada célula, para as setas. */
  const ref = (k: string) => (el: HTMLButtonElement | null) => {
    if (el) celulas.current.set(k, el);
    else celulas.current.delete(k);
  };

  const semDados = !horasDoDia || dias.every((d) => d < DESDE);
  const { n, m } = contaDoTitulo(horas, factory, dias, relogio);
  const titulo = semDados ? tk("sem dado") : m === 0 ? tk("Nenhuma hora passou ainda neste recorte.") : tk("Houve agente trabalhando em {n} de {m} horas.", { n: numero(n, 1), m: numero(m, 1) });
  const comConta = !semDados && m !== 0;
  const contas = horasDoDia && !semDados ? duasContas(linhas, horasDoDia, factory, dias) : null;
  const hoje = periodo === "dia" && grupos.length === 1;
  const maximo = Math.max(1, ...valores.flat().map((v) => v ?? 0));

  return (
    <div className="h24">
      <div className="h24-cab">
        <p className="h24-titulo" data-testid="h24-titulo">{titulo}</p>
        {comConta && <span className="h24-rotulo">{tk("horas cheias no mapa: hora com algum trabalho conta inteira")}</span>}
        <p className="h24-contas" data-testid="duas-contas">
          {tk("{medida}: {valor}", { medida: tk("Horas de execução"), valor: contas ? `${numero(contas.agente, 1)} h` : tk("sem dado") })}
          {" · "}
          {tk("{medida}: {valor}", { medida: tk("Conversa aberta"), valor: contas?.aberta != null ? `${numero(contas.aberta, 1)} h` : tk("sem dado") })}
        </p>
      </div>
      <p className="leg">{tk("Horas de execução somam o tempo de trabalho de cada agente, inclusive quando trabalham em paralelo.")} {tk("Conversa aberta conta do começo ao fim de cada conversa registrada, incluindo pausas no recorte.")}</p>
      {dias.some((d) => d < DESDE) && <p className="leg">{tk("A conta começa em 12/12, o primeiro dia das factories.")}</p>}
      <p className="h24-sub" id="h24-cap">{tk(periodo === "dia" ? "As 24 horas de hoje" : "As 24 horas do recorte")}</p>
      {!hoje && (
        <div className="h24-chave">
          <span>{tk("agentes trabalhando por hora")}</span>
          <ul>
            {FAIXAS.map((rotulo, i) => (
              <li key={rotulo}><i className={`f${i}`} aria-hidden="true" />{rotulo}</li>
            ))}
            <li><i className="fs" aria-hidden="true" />{tk("sem registro")}</li>
          </ul>
        </div>
      )}

      {hoje ? (
        <>
          <div className="h24-barras" role="group" aria-labelledby="h24-cap">
            {valores[0].map((v, h) => (
              <button
                key={h}
                ref={ref(`0-${h}`)}
                type="button"
                className={`h24-barra${ativo?.h === h ? " ativa" : ""}`}
                data-dia={grupos[0].chave}
                data-hora={h}
                data-valor={valorDaCelula(v)}
                aria-label={fraseDe(grupos[0], h, v)}
                tabIndex={foco.h === h ? 0 : -1}
                onFocus={() => setSel({ chave: grupos[0].chave, h })}
                onMouseEnter={() => setSel({ chave: grupos[0].chave, h })}
                onClick={() => setSel({ chave: grupos[0].chave, h })}
                onKeyDown={(ev) => anda(ev, 0, h)}
              >
                {v !== null && <i style={{ height: `${(100 * v) / maximo}%` }} />}
              </button>
            ))}
          </div>
          <div className="h24-eixo-barras" aria-hidden="true">
            {HORAS_DO_EIXO.map((h) => <span key={h} style={{ gridColumn: h + 1 }}>{`${h} h`}</span>)}
          </div>
        </>
      ) : (
        <div className="h24-grade" role="group" aria-labelledby="h24-cap">
          <div className="h24-eixo-grade" aria-hidden="true">
            <span />
            {HORAS_DO_EIXO.map((h) => <span key={h} style={{ gridColumn: h + 2 }}>{`${h} h`}</span>)}
          </div>
          {grupos.map((g, gl) => (
            <div className="h24-linha" key={g.chave}>
              <button type="button" className="h24-rotulo" onClick={() => escolhe(g.de, g.ate)}>{g.rotulo}</button>
              {valores[gl].map((v, h) => (
                <button
                  key={h}
                  ref={ref(`${gl}-${h}`)}
                  type="button"
                  className={`h24-cel ${v === null ? "fs" : `f${faixa(v)}`}${ativo?.g.chave === g.chave && ativo.h === h ? " ativa" : ""}`}
                  data-dia={g.chave}
                  data-hora={h}
                  data-valor={valorDaCelula(v)}
                  aria-label={fraseDe(g, h, v)}
                  tabIndex={foco.chave === g.chave && foco.h === h ? 0 : -1}
                  onFocus={() => setSel({ chave: g.chave, h })}
                  onMouseEnter={() => setSel({ chave: g.chave, h })}
                  onClick={() => setSel({ chave: g.chave, h })}
                  onKeyDown={(ev) => anda(ev, gl, h)}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="h24-passo">
        <button type="button" className="h24-seta" aria-label={tk("Hora anterior")} disabled={posicao <= 0} onClick={() => irPara(posicao - 1)}>‹</button>
        <p className="h24-painel" data-testid="painel-hora" aria-live={sel?.botao ? "polite" : "off"}>
          {ativo ? fraseDe(ativo.g, ativo.h, ativo.v) : tk("Passe o mouse ou use as setas sobre uma hora para ver os números.")}
        </p>
        <button type="button" className="h24-seta" aria-label={tk("Próxima hora")} disabled={posicao >= grupos.length * 24 - 1} onClick={() => irPara(posicao + 1)}>›</button>
      </div>
      <div className="h24-fotos">
        <Foto nome="ceu" fotos={fotos} alt="Cúpulas de um observatório numa colina, com lago e montanhas ao fundo." legenda="Um observatório: este painel observa o trabalho dos agentes." classe="grande" />
        <Foto nome="via" fotos={fotos} alt="Céu noturno estrelado com a faixa da Via Láctea." legenda="A noite também conta: os agentes não param quando escurece." />
      </div>
    </div>
  );
}
