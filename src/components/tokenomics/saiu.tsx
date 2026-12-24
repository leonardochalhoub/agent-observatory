// Bloco 4: o que saiu, o quadro por situação e o conteúdo da janela.
import { useState } from "react";
import { dia, foraDe, mediana, type Conta, type ContasJson, type Factory, type Situacao, type Tarefa, type TokenomicsConfig } from "@/lib/tokenomics";
import { useIdioma } from "../Idioma";
import { diaCurto, dolar, horasDePessoa, minutos, minutosDeHoras, numero, tk, type ChaveTk } from "../format";
import { Foto } from "./dia";
import { chaveDaTarefa } from "./filtro";

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const usd = (v: number | null) => (finito(v) ? dolar(v) : tk("sem dado"));
const MOTIVO = { manutencao: "manutenção da Factory", "sem-factory": "sem factory registrada" } as const;
const SITUACOES: readonly [Situacao, ChaveTk][] = [["planejada", "Planejada"], ["andamento", "Em andamento"], ["espera", "Em espera"], ["concluida", "Concluída"]];
const nomeDa = (factories: readonly Factory[], id: string) => factories.find((f) => f.id === id)?.nome ?? id;
/** Na explicação da estimativa, "o dono" é quem está lendo. */
const paraVoce = (s: string) => s.replace(/\bdo dono\b/gi, "de você").replace(/\bao dono\b/gi, "a você").replace(/\b(o )?dono\b/gi, "você");
const comProvavel = (x: Tarefa) => finito(x.pessoa?.provavel);

export type Janela = { tipo: "tarefa"; k: string } | { tipo: "feitas" | "tempo" | "horas" };

function Medido({ x }: { x: Tarefa }) {
  const custo = finito(x.usd) && (
    <p>{tk("Custo em preço de tabela")} {tk("(medido)")}: <b>{usd(x.usd)}</b></p>
  );
  if (!finito(x.relogioMin) && !finito(x.horasAgente))
    return (
      <>
        <p>{tk("Não há registro de tempo desta tarefa.")}</p>
        {custo}
      </>
    );
  const linhas: [ChaveTk, string | null][] = [
    ["Relógio", finito(x.relogioMin) ? minutos(x.relogioMin) : null],
    ["Tempo de agente", finito(x.horasAgente) ? minutosDeHoras(x.horasAgente) : null],
    ["Custo em preço de tabela", finito(x.usd) ? usd(x.usd) : null],
  ];
  return (
    <ul>
      {linhas.filter(([, v]) => v !== null).map(([nome, v]) => (
        <li key={nome}>{tk(nome)} {tk("(medido)")}: <b>{v}</b></li>
      ))}
    </ul>
  );
}

function Cartao({ x, factories, abre }: { x: Tarefa; factories: readonly Factory[]; abre: (k: string) => void }) {
  const fora = foraDe(x, factories);
  const p = x.pessoa;
  const estimada = !fora && comProvavel(x);
  const texto = fora
    ? tk("fora da conta: {motivo}", { motivo: tk(MOTIVO[fora]) })
    : estimada
      ? tk("cerca de {h} de pessoa (estimativa: {a} a {b})", { h: horasDePessoa(p!.provavel), a: horasDePessoa(p!.baixo), b: horasDePessoa(p!.alto) })
      : x.situacao !== "concluida"
        ? tk("sem estimativa: ainda não concluída")
        : tk("sem estimativa");
  const k = chaveDaTarefa(x);
  return (
    <li>
      <button type="button" data-tarefa={k} onClick={() => abre(k)}>
        {x.titulo}
        <br />
        <small>{nomeDa(factories, x.factory)}</small>
        <span className={estimada ? "h est" : "h"}>{texto}</span>
      </button>
    </li>
  );
}

function Quadro({ c, factories, abre }: { c: Conta; factories: readonly Factory[]; abre: (k: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [inteiras, setInteiras] = useState<readonly Situacao[]>([]);
  const de = (k: Situacao) => c.lista.filter((x) => x.situacao === k);
  const colunas = SITUACOES.filter(([k]) => !c.um || de(k).length);
  return (
    <div className="fig">
      <h3>{tk("Quadro por situação")}</h3>
      {!aberto && (
        <div className="situ">
          {colunas.map(([k, nome]) => (
            <div key={k}>
              <b>{de(k).length ? numero(de(k).length) : tk("nenhuma")}</b>
              {tk(nome)}
            </div>
          ))}
        </div>
      )}
      <button type="button" data-quadro="" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {aberto ? tk("Fechar o quadro") : tk("Abrir o quadro")}
      </button>
      {aberto && (
        <>
          <div className="quadro">
            {colunas.map(([k, nome]) => {
              const lista = de(k);
              const inteira = inteiras.includes(k);
              return (
                <div className="colq" key={k}>
                  <h3>{lista.length ? `${tk(nome)} (${numero(lista.length)})` : tk(nome)}</h3>
                  <ul aria-label={tk(nome)}>
                    {(inteira ? lista : lista.slice(0, 6)).map((x) => <Cartao key={chaveDaTarefa(x)} x={x} factories={factories} abre={abre} />)}
                    {!lista.length && <li className="leg">{tk("nenhuma neste recorte")}</li>}
                  </ul>
                  {lista.length > 6 && (
                    <button type="button" data-col={k} aria-expanded={inteira} onClick={() => setInteiras(inteira ? inteiras.filter((i) => i !== k) : [...inteiras, k])}>
                      {inteira ? tk("ver menos") : tk("ver todas ({n})", { n: numero(lista.length) })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="leg">{tk("Planejadas sem data aparecem em qualquer período. Toque num cartão para abrir.")}</p>
        </>
      )}
    </div>
  );
}

function ForaDaConta({ c, factories }: { c: Conta; factories: readonly Factory[] }) {
  const n = c.manut.filter((x) => foraDe(x, factories) === "manutencao").length;
  const m = c.manut.filter((x) => foraDe(x, factories) === "sem-factory").length;
  const partes = [n ? tk("{n} de manutenção da Factory", { n: numero(n) }) : "", m ? tk("{n} sem factory registrada", { n: numero(m) }) : ""].filter(Boolean);
  if (!partes.length) return null;
  return (
    <p className="col leg">
      {tk("Fora da conta: {partes}.", { partes: partes.join(` ${tk("e")} `) })}
      {m > 0 && ` ${m === 1 ? tk("Contar essa aumentaria o nosso número.") : tk("Contar as {n} aumentaria o nosso número.", { n: numero(m) })}`}
    </p>
  );
}

function Citacao() {
  const { idioma } = useIdioma();
  return (
    <blockquote>
      {idioma === "pt" && (
        <p className="o">“{tk("Para o token fazer sentido, precisa haver utilidade real para uma empresa ou para pessoas.")}” <small>{tk("(tradução nossa)")}</small></p>
      )}
      <p className="en" lang="en">“{tk("For the token to make sense, there must be genuine usefulness for a corporation or people.")}”</p>
      <footer>{tk("EJEKE, Patrick. Tokenomics. 2022, p. {p}", { p: 77 })}</footer>
    </blockquote>
  );
}

const faixaDePessoa = (h: Conta["H"]) =>
  h.every(finito) ? tk("de {a} a {b}", { a: horasDePessoa(Math.min(...(h as number[]))), b: horasDePessoa(Math.max(...(h as number[]))) }) : "";

export function Saiu({ c, factories, fotos, abre }: { c: Conta; factories: readonly Factory[]; fotos: TokenomicsConfig["fotos"]; abre: (j: Janela) => void }) {
  const abreTarefa = (k: string) => abre({ tipo: "tarefa", k });
  if (c.um && c.sem)
    return (
      <>
        <div className="col">
          <h2>{tk("O que saiu disso")}</h2>
          <p className="abre">{c.um.situacao !== "concluida" ? tk("Esta tarefa ainda não terminou.") : tk("Esta tarefa fica fora da conta.")}</p>
          <Medido x={c.um} />
        </div>
        <Quadro c={c} factories={factories} abre={abreTarefa} />
      </>
    );
  const rel = mediana(c.base.map((x) => x.relogioMin));
  const parcial = c.est.length && c.est.length < c.base.length ? ` ${tk("(parcial: {n} de {m})", { n: numero(c.est.length), m: numero(c.base.length) })}` : "";
  const uma = c.base.length === 1;
  return (
    <>
      <div className="dois">
        <div>
          <h2>{tk("O que saiu disso")}</h2>
          <p className="abre">{c.soManut ? tk("Este recorte está fora da conta.") : tk("Só contam como ganho as tarefas pedidas e concluídas em factories que fazem produto.")}</p>
        </div>
        <Citacao />
      </div>
      <div className="fig tres">
        <button type="button" className="num med" data-num="feitas" onClick={() => abre({ tipo: "feitas" })}>
          <b>{c.base.length ? numero(c.base.length) : tk("nenhuma")}</b>
          <span>{uma ? tk("tarefa concluída") : tk("tarefas concluídas")} {tk("(medido)")}</span>
          <u>{tk("ver quais")}</u>
        </button>
        <button type="button" className="num med" data-num="tempo" onClick={() => abre({ tipo: "tempo" })}>
          <b>{minutos(rel)}</b>
          <span>{uma ? tk("de relógio nesta tarefa") : tk("de relógio na tarefa típica")} {tk("(medido)")}</span>
          <u>{tk("ver a conta")}</u>
        </button>
        {!c.sem && (
          <button type="button" className="num est" data-num="horas" onClick={() => abre({ tipo: "horas" })}>
            <b>{finito(c.H[1]) ? tk("cerca de {h}", { h: horasDePessoa(c.H[1]) }) : tk("sem dado")}</b>
            <span>{tk("de uma pessoa, estimativa {faixa}", { faixa: faixaDePessoa(c.H) }).trim()}{parcial}</span>
            <u>{tk("ver a conta")}</u>
          </button>
        )}
      </div>
      <ForaDaConta c={c} factories={factories} />
      <Quadro c={c} factories={factories} abre={abreTarefa} />
      <Foto nome="esteira" fotos={fotos} alt="Esteiras de rolos em curva dentro de um galpão, sem pessoas." legenda="Várias esteiras ao mesmo tempo, como as tarefas em paralelo." />
    </>
  );
}

const COMO = {
  feitas: "Contagem das tarefas concluídas neste recorte, lidas dos registros.",
  tempo: "Mediana: metade das tarefas levou menos que isso, metade levou mais. Tempo de relógio do início ao fim.",
  horas: "Soma das estimativas de quanto uma pessoa levaria em cada tarefa. É estimativa, não medição.",
} as const;

export const tituloDaJanela = (j: Janela, dados: ContasJson) =>
  j.tipo === "tarefa" ? (dados.tarefas.find((x) => chaveDaTarefa(x) === j.k)?.titulo ?? "") : tk("De onde vem o número");

export function ConteudoDaJanela({ j, c, dados, escolhida, abre, escolhe }: { j: Janela; c: Conta; dados: ContasJson; escolhida: string | null; abre: (j: Janela) => void; escolhe: (k: string) => void }) {
  if (j.tipo !== "tarefa")
    return (
      <>
        <p>{tk(COMO[j.tipo])}</p>
        <ul className="lista">
          {c.base.map((x) => (
            <li key={chaveDaTarefa(x)}>
              <button type="button" onClick={() => abre({ tipo: "tarefa", k: chaveDaTarefa(x) })}>{x.titulo}</button>{" "}
              <small>{j.tipo === "tempo" ? minutos(x.relogioMin) : j.tipo === "horas" ? horasDePessoa(x.pessoa?.provavel) : nomeDa(dados.factories, x.factory)}</small>
            </li>
          ))}
          {!c.base.length && <li>{tk("sem dado")}</li>}
        </ul>
      </>
    );
  const x = dados.tarefas.find((i) => chaveDaTarefa(i) === j.k);
  if (!x) return <p>{tk("sem dado")}</p>;
  const fora = foraDe(x, dados.factories);
  const p = x.pessoa;
  const datas = [x.inicio, x.fim].map(dia).filter((d): d is string => !!d).map(diaCurto).join(" · ");
  const nome = nomeDa(dados.factories, x.factory);
  const linhas: [ChaveTk, string | null][] = [
    ["Factory", fora ? `${nome}: ${tk("fora da conta: {motivo}", { motivo: tk(MOTIVO[fora]) })}` : nome],
    ["Situação", tk(SITUACOES.find(([k]) => k === x.situacao)![1])],
    ["Início e fim", datas || null],
    ["Relógio (medido)", finito(x.relogioMin) ? minutos(x.relogioMin) : null],
    ["Tempo de agente (medido)", finito(x.horasAgente) ? minutosDeHoras(x.horasAgente) : null],
    ["Custo em preço de tabela", finito(x.usd) ? usd(x.usd) : null],
    ["Paradas", finito(x.paradas) ? (x.paradas ? numero(x.paradas) : tk("nenhuma")) : null],
    ["Espera por você", x.esperaMin === 0 ? tk("nenhuma") : finito(x.esperaMin) ? minutos(x.esperaMin) : null],
    ["Pontos", finito(x.pontos) ? numero(x.pontos) : null],
    ["Horas de pessoa (estimativa)", p && finito(p.provavel) ? tk("cerca de {h}, de {a} a {b}", { h: horasDePessoa(p.provavel), a: horasDePessoa(p.baixo), b: horasDePessoa(p.alto) }) : null],
    ["Por quê", p?.porque ? paraVoce(p.porque) : null],
    ["Refeita", x.refaz ? (typeof x.refaz === "object" && x.refaz.motivo ? x.refaz.motivo : tk("sim")) : null],
  ];
  return (
    <>
      <table>
        <tbody>
          {linhas.filter(([, v]) => v !== null).map(([rotulo, v]) => (
            <tr key={rotulo}>
              <th scope="row">{tk(rotulo)}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {escolhida !== j.k && (
        <p><button type="button" onClick={() => escolhe(j.k)}>{tk("Ver a página só com esta tarefa")}</button></p>
      )}
    </>
  );
}
