// Bloco "Cada centavo tem dono" (folha centavo-cliques): até três cliques (dentro ou fora, papel ou bot, especialidade),
// a lista das últimas chamadas da fatia aberta, a chegada e a pausa. A conta está em `lib/gastos.ts`; aqui só se mostra.
// Sem gastos na resposta, diz "sem dado" (nunca zero). A fatia aberta vai no endereço (`?fatia=`).
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from "react";
import { caminhoValido, escreveCaminho, especialidadeDe, fatiasDoNivel, lerCaminho, parteDeN, resumo, todoCentavo, type Chegada, type Fatia, type Gastos, type Janela } from "@/lib/gastos";
import { leituraDaPilula, ouveAPausa, pausaAoVivo } from "../data";
import { dolar, int, numero, porcento, tk } from "../format";
import { ListaDeChamadas } from "./chamadas";

const CENTAVO = 10_000_000;
/** A rampa da barra, pela posição da fatia no nível (`--ramp`, em %). */
const RAMPA = [100, 82, 67, 56, 49, 44, 40, 37];
/** O nome de cada papel na tela; a chave é o `data-papel`. `as const`: cada texto é uma chave da tabela. */
const PAPEL_NOME = { supervisor: "Supervisores", worker: "Workers", juiz: "Juízes", agente: "Outros agentes", bot: "Conversas com os bots", avulso: "Agentes sem factory" } as const;
type Papel = keyof typeof PAPEL_NOME;
/** Diz se o texto é um dos papéis com nome na tela. */
const ehPapel = (s: string): s is Papel => Object.prototype.hasOwnProperty.call(PAPEL_NOME, s);
/** Segundos com uma casa, ou nenhuma quando o valor é inteiro. */
const segundos = (v: number) => numero(v, Number.isInteger(v) ? 0 : 1);

/**
 * A linha do tempo até aparecer no painel. Com maioria medida, mostra o número e diz quantas chamadas entraram; sem maioria
 * (`casos * 2 <= total`), diz que o dado falta, sem número. Resposta sem `total` (antiga) mostra o número, como antes.
 */
function fraseDaChegada(c: Chegada | null): string {
  if (c === null) return tk("Tempo até aparecer no painel: ainda medindo");
  if (c.total !== undefined && c.casos * 2 <= c.total)
    return c.casos === 1
      ? tk("Tempo até aparecer no painel: sem esse dado na maioria das chamadas. Só 1 de {t} das últimas 3 h tem tempo medido.", { t: int(c.total) })
      : tk("Tempo até aparecer no painel: sem esse dado na maioria das chamadas. Só {n} de {t} das últimas 3 h têm tempo medido.", { n: int(c.casos), t: int(c.total) });
  const medida =
    c.casos === 1
      ? tk("{m} s, em 1 chamada", { m: segundos(c.mediana) })
      : c.p90 !== null && c.p99 !== null
        ? tk("mediana {m} s; p90 de {p} s e p99 de {q} s, em {n} chamadas", { m: segundos(c.mediana), p: segundos(c.p90), q: segundos(c.p99), n: int(c.casos) })
        : tk("mediana {m} s, maior {x} s, em {n} chamadas", { m: segundos(c.mediana), x: segundos(c.maior), n: int(c.casos) });
  return tk("Tempo até aparecer no painel (todas as chamadas, últimas 3 h): {medida}", { medida });
}

/** O nome de um item pela profundidade: 0 é dentro ou fora; 1 é o papel; 2 é a especialidade ("" = sem especialidade). */
function nomeDoItem(chave: string, profundidade: number): string {
  if (profundidade === 0) return chave === "dentro" ? tk("Dentro das factories") : tk("Fora das factories");
  if (profundidade === 1) return ehPapel(chave) ? tk(PAPEL_NOME[chave]) : chave;
  return chave === "" ? tk("especialidade não declarada") : chave;
}

/** O rótulo de uma fatia do nível: "outras" e "sem" têm texto próprio; o resto usa `nomeDoItem`. */
function nomeDaFatia(f: Fatia, pai: string[]): string {
  if (f.tipo === "outras") {
    if (pai[0] === "fora" && pai[1] === "bot") return f.n === 1 ? tk("outro bot") : tk("outros {n} bots", { n: int(f.n) });
    return f.n === 1 ? tk("outra especialidade") : tk("outras {n} especialidades", { n: int(f.n) });
  }
  return nomeDoItem(f.chave ?? "", f.tipo === "sem" ? 2 : pai.length);
}

/** A fatia aberta, como está no endereço: sem decodificar, para o `/` separar as partes. Endereço ruim: nenhuma. */
function caminhoDoEndereco(): string[] {
  if (typeof window === "undefined") return [];
  const par = window.location.search.replace(/^\?/, "").split("&").find((p) => p.startsWith("fatia="));
  return par === undefined ? [] : (lerCaminho(par.slice("fatia=".length)) ?? []);
}

/** Põe a fatia no endereço, ou tira o parâmetro quando não há fatia; o resto (período, factory) fica como está. */
function escreveNoEndereco(caminho: string[]): void {
  const partes = window.location.search
    .replace(/^\?/, "")
    .split("&")
    .filter((p) => p !== "" && !p.startsWith("fatia="));
  if (caminho.length > 0) partes.push(`fatia=${escreveCaminho(caminho)}`);
  const busca = partes.length > 0 ? `?${partes.join("&")}` : "";
  if (busca === window.location.search) return;
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${busca}${window.location.hash}`);
}

interface NivelProps {
  k: number;
  pai: string[];
  fatias: Fatia[];
  caminho: string[];
  escolhe: (novo: string[]) => void;
}

/** Um nível: a barra (a largura é o centavo, a cor é o lado) e a legenda com os botões. */
function Nivel({ k, pai, fatias, caminho, escolhe }: NivelProps) {
  const total = fatias.reduce((s, f) => s + f.cents, 0);
  /** A parte da fatia no nível, em porcentagem; sem total, 0. */
  const pctDe = (f: Fatia) => (total > 0 ? (f.cents / total) * 100 : 0);
  // no primeiro nível, o lado é a própria fatia; nos demais, é o primeiro da trilha
  /** O lado da fatia (dentro ou fora das factories): no primeiro nível é ela mesma; nos demais, o primeiro passo da trilha. */
  const ladoDe = (f: Fatia) => (k === 0 ? (f.chave ?? "") : (pai[0] ?? ""));
  return (
    <div className="centavo-nivel">
      <div className="centavo-barra" data-barra aria-hidden="true">
        {fatias.map((f, i) => (
          <span
            key={`${f.tipo}-${f.chave ?? ""}`}
            className={`centavo-seg centavo-lado-${ladoDe(f)}`}
            style={{ flex: f.cents, "--ramp": RAMPA[Math.min(i, RAMPA.length - 1)] } as CSSProperties}
          >
            {pctDe(f) >= 6 && <span className="centavo-seg-pct" data-seg-pct>{porcento(pctDe(f))}</span>}
          </span>
        ))}
      </div>
      <ul className="centavo-legenda">
        {fatias.map((f, i) => {
          const rampa = RAMPA[Math.min(i, RAMPA.length - 1)];
          const corpo = (
            <>
              <span className={`centavo-cor centavo-lado-${ladoDe(f)}`} data-cor aria-hidden="true" />
              <span className="centavo-ordem" data-ordem aria-hidden="true">{i + 1}</span>
              <span className="centavo-nome">{nomeDaFatia(f, pai)}</span>
              <span className="num">{dolar(f.cents / 100)}</span>
              <span className="num">{porcento(pctDe(f))}</span>
            </>
          );
          if (f.tipo === "outras")
            return (
              <li key="outras">
                <span className="centavo-item centavo-outras" data-fatia data-chave="" data-cent={f.cents} data-tipo="outras" data-ramp={rampa} data-nivel={pai.join("/")}>
                  {corpo}
                </span>
              </li>
            );
          const chave = f.chave ?? "";
          return (
            <li key={`${f.tipo}-${chave}`}>
              <button
                type="button"
                className="centavo-item"
                data-fatia
                data-chave={chave}
                data-cent={f.cents}
                data-tipo={f.tipo}
                data-ramp={rampa}
                data-nivel={pai.join("/")}
                data-papel={k === 1 && f.tipo === "normal" ? chave : undefined}
                aria-expanded={k < 2 ? caminho[k] === chave : undefined}
                aria-current={k === 2 && caminho[2] === chave ? "true" : undefined}
                onClick={() => escolhe([...pai, chave])}
              >
                {corpo}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface Props {
  dados: { gastos?: Gastos };
  diasCivis24h: boolean;
  de: string;
  ate: string;
  factory: string | null;
}

/** "Cada centavo tem dono": o gasto em fatias até chegar às chamadas, com a fatia aberta guardada no endereço. Sem os gastos, "sem dado". */
export function Centavo({ dados, de, ate, factory, diasCivis24h }: Props) {
  // o pedido de fatia (do endereço ou dos cliques); `caminho` é o que cabe nos gastos e no período
  const [pedido, setPedido] = useState<string[]>(caminhoDoEndereco);
  const pausada = useSyncExternalStore(
    ouveAPausa,
    () => leituraDaPilula().pausada,
    () => false,
  );
  const bloco = useRef<HTMLElement>(null);
  // a fatia que o Esc fechou: o foco volta para ela quando a tela já desenhou
  const foco = useRef<{ nivel: string; chave: string } | null>(null);
  const g = dados.gastos ?? null;
  const janela: Janela = { de, ate, factory };
  const caminho = g ? caminhoValido(g, janela, pedido) : [];
  const chaveDoCaminho = JSON.stringify(caminho);
  const temGastos = g !== null;

  // o endereço segue a fatia aberta; período e factory já estão nele
  useEffect(() => {
    if (temGastos) escreveNoEndereco(caminho);
  }, [chaveDoCaminho, de, ate, factory, temGastos]);

  // o foco volta para a fatia que o Esc fechou (depois que a tela desenhou o nível de cima)
  useEffect(() => {
    const f = foco.current;
    if (!f || !bloco.current) return;
    foco.current = null;
    const alvo = Array.from(bloco.current.querySelectorAll<HTMLElement>("[data-fatia]")).find((e) => e.dataset.nivel === f.nivel && e.dataset.chave === f.chave);
    alvo?.focus();
  });

  /** Esc volta um nível e marca a fatia que recebe o foco. */
  function sair(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== "Escape" || caminho.length === 0) return;
    e.preventDefault();
    foco.current = { nivel: caminho.slice(0, -1).join("/"), chave: caminho[caminho.length - 1] ?? "" };
    setPedido(caminho.slice(0, -1));
  }

  if (!g)
    return (
      <section id="centavo" className="centavo" aria-labelledby="centavo-h" ref={bloco}>
        <h2 id="centavo-h">{tk("Cada centavo tem dono")}</h2>
        <p>{tk("sem dado")}</p>
      </section>
    );

  const r = resumo(g, janela);
  const cTotal = Math.round(r.total / CENTAVO);
  // o primeiro nível: dentro e fora, em centavos; a soma fecha no total
  const primeiro = fatiasDoNivel(g, janela, []);
  const cDentro = primeiro.find((f) => f.chave === "dentro")?.cents ?? 0;
  const cFora = primeiro.find((f) => f.chave === "fora")?.cents ?? 0;
  const N = parteDeN(r);
  const esp = especialidadeDe(r);
  const frase =
    r.dentro === 0
      ? tk(factory === null ? "Nenhum gasto dentro das factories neste período." : "Nenhum gasto dentro dela neste período.")
      : todoCentavo(r)
        ? tk(factory === null ? "Cada centavo gasto dentro das factories foi para eles." : "Cada centavo gasto dentro dela foi para eles.")
        : tk(factory === null ? "De cada dólar gasto dentro das factories, {n} centavos vão para eles." : "De cada dólar gasto dentro dela, {n} centavos vão para eles.", { n: N ?? 0 });
  const chegada = fraseDaChegada(g.chegada ?? null);
  // a migalha: "Tudo" e cada passo da fatia aberta; o último é o atual
  const migalha = [{ caminho: [] as string[], nome: tk("Tudo") }, ...caminho.map((chave, i) => ({ caminho: caminho.slice(0, i + 1), nome: nomeDoItem(chave, i) }))];
  // os níveis abertos: o primeiro, e cada um que a fatia aberta pede (até a especialidade)
  const niveis = Array.from({ length: Math.min(caminho.length, 2) + 1 }, (_, k) => k);

  return (
    <section id="centavo" className="centavo" aria-labelledby="centavo-h" ref={bloco} onKeyDown={sair}>
      <h2 id="centavo-h">{tk("Cada centavo tem dono")}</h2>
      <p>{tk("O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas.")}</p>
      <p>{frase}</p>
      {factory !== null && <p className="leg">{tk("As conversas com os bots não são de nenhuma factory.")}</p>}
      <p className="leg">{tk("Clique no botão de uma fatia, abaixo da barra, para seguir o dinheiro até uma chamada. Esc volta um nível.")}</p>
      {diasCivis24h && <p className="leg">{tk("Em 24h, este total usa os dias civis inteiros de São Paulo tocados pelo período.")}</p>}
      <div className="centavo-numeros">
        {cTotal > 0 && (
          <p>
            <strong data-total data-numero>
              {dolar(cTotal / 100)}
            </strong>{" "}
            <span>{tk(factory && factory !== "sem-factory" ? "Gastos da factory, incluindo registros sintéticos da Fábrica. Bots ficam na visão geral." : "Gastos do período, incluindo registros sintéticos da Fábrica.")}</span>
          </p>
        )}
        {cDentro > 0 && (
          <p>
            <strong data-numero>{dolar(cDentro / 100)}</strong> <span>{tk("Dentro das factories")}</span>
          </p>
        )}
        {cFora > 0 && (
          <p>
            <strong data-numero>{dolar(cFora / 100)}</strong> <span>{tk("Fora das factories")}</span>
          </p>
        )}
      </div>
      <nav className="migalha" aria-label={tk("Onde você está")}>
        <ol>
          {migalha.map((item, i) => (
            <li key={i}>
              {i === migalha.length - 1 ? (
                <span aria-current="page">{item.nome}</span>
              ) : (
                <button type="button" onClick={() => setPedido(item.caminho)}>
                  {item.nome}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {niveis.map((k) => {
        const pai = caminho.slice(0, k);
        const fatias = fatiasDoNivel(g, janela, pai);
        return fatias.length > 0 ? <Nivel key={k} k={k} pai={pai} fatias={fatias} caminho={caminho} escolhe={setPedido} /> : null;
      })}
      <p data-chegada className="centavo-chegada">
        {chegada}
      </p>
      <div className="centavo-lista-cab">
        <h3>{tk("As últimas chamadas")}</h3>
        <button type="button" data-pausa aria-pressed={pausada} onClick={() => pausaAoVivo(!pausada)}>
          {pausada ? tk("Retomar atualização") : tk("Pausar atualização")}
        </button>
      </div>
      <p className="leg">{tk("Lista limitada a 5 ou 10 chamadas da fatia aberta, em leitura separada até o corte do Centavo. Para bots, a lista mostra o repositório.")}</p>
      <ListaDeChamadas key={JSON.stringify([de, ate, factory, caminho])} de={de} ate={ate} factory={factory} corte={de <= ate ? g.corte : null} caminho={caminho} />
      {r.chamadas > 0 && (
        <p>
          {tk("Total do período no Centavo.")} {" "}
          {r.semPreco === 0
            ? tk("{n} chamadas ao modelo, nenhuma sem preço", { n: int(r.chamadas) })
            : tk("{n} chamadas ao modelo, {sem} sem preço", { n: int(r.chamadas), sem: int(r.semPreco) })}
        </p>
      )}
      {esp !== null && <p>{tk("{p} do que eles gastaram tinha especialidade declarada", { p: porcento(esp) })}</p>}
      {r.linhas.length === 0 && <p>{tk("até uma chamada aparecer aqui")}</p>}
      <p className="leg">{tk("Preço de tabela da API: o que estas chamadas custariam pela API. Não é cobrança.")}</p>
    </section>
  );
}
