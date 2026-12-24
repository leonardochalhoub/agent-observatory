"use client";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Metric } from "@/server/metrics";
import { filtra, opcoes, ordena, type Filtro, type Operacao, type Ordem, pagina, SEM_FILTRO, soma } from "@/lib/operacoes";
import type { Papel } from "@/lib/papel";
import { rotuloContagem } from "@/lib/dias";
import { dataCurta, int, modeloCurto, NO_DATA, usd } from "./format";
import { Estado } from "./Estado";
import { Num, type Source } from "./Provenance";
import "./operacoes.css";

/** O que a pessoa escolheu no card. Quem guarda é o `Finops`: trocar o período desmonta o card, a escolha segue (B-5). */
export type Escolhas = { filtro: Filtro; ordem: Ordem; quantas: 10 | 25 | 50 };
export const ESCOLHAS: Escolhas = { filtro: SEM_FILTRO, ordem: "recentes", quantas: 10 };

type Recorte = { agent: string; model?: string };
type Carga = { tipo: "carregando" } | { tipo: "erro" } | { tipo: "ok"; lista: Operacao[] };
type Props = {
  carrega: () => Promise<Operacao[]>;
  total: Metric;
  escolhas: Escolhas;
  muda: (e: Escolhas) => void;
  /** o rótulo do projeto, como o filtro da página o mostra */
  projeto: (k: string) => string;
  source: (recorte: Recorte) => Source;
  /** nome de cada factory (key → nome), como o cartão "Por factory" o mostra */
  fabricas: Map<string, string>;
};

const ORDENS: [Ordem, string][] = [
  ["recentes", "Mais recentes"],
  ["caras", "Mais caras"],
  ["nome", "Nome (A–Z)"],
];
const PAPEL: Record<string, string> = { supervisor: "Supervisor", worker: "Worker", "sub-worker": "Sub-worker", juiz: "Juiz", executor: "Executor", agente: "Agente" };
const COBRANCA: Record<string, string> = { subscription: "Pela assinatura", api: "Pago por uso", unknown: "Não identificada" };
const QUANTAS = [10, 25, 50] as const;

const chamadas = (n: number) => `${n} ${n === 1 ? "chamada" : "chamadas"}`;
/** Um valor da conta: zero quando a lista está vazia; "custo não calculado" quando há linhas e nenhuma tem custo. */
const montante = (s: { n: number; nanoUsd: number | null }) => (s.n === 0 ? usd(0) : s.nanoUsd === null ? "custo não calculado" : usd(s.nanoUsd));

/** Um seletor com o rótulo ao lado. */
function Campo({ rotulo, valor, onChange, classe = "", children }: { rotulo: string; valor: string; onChange: (v: string) => void; classe?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className={`operacoes-campo ${classe}`}>
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}

/** Uma operação: na tabela, de uma linha; abaixo de 900 px, o nome e o valor na primeira linha e o resto embaixo (CSS). */
function Linha({ o, modelo, projeto, source }: { o: Operacao; modelo: string; projeto: (k: string) => string; source: (r: Recorte) => Source }) {
  // com um modelo escolhido, a linha é só a parte dele; os outros que a operação usou vão na dica
  const outros = modelo ? o.modelos.filter((m) => m !== modelo) : [];
  const modeloTexto = modelo ? (modeloCurto(modelo) ?? modelo) : o.modelos.map((m) => modeloCurto(m) ?? m).join(", ");
  const nome = projeto(o.projeto);
  const fonte = source({ agent: o.agente, ...(modelo ? { model: modelo } : {}) });
  // tokens: o número exato é a métrica (data-metric), na coluna e no detalhe de telas estreitas
  const tokens = o.tokens === null ? null : <Num text={int(o.tokens)} src={{ ...fonte, field: "total" }} field="total" />;
  // no celular a coluna some: o detalhe diz a forma curta ("3 mil tokens") e o número inteiro vai no title
  const tokensCurtos = o.tokens === null ? null : <Num text={rotuloContagem(o.tokens)} src={{ ...fonte, field: "total" }} field="total" />;
  const falta = o.missing > 0 ? `falta o custo de ${chamadas(o.missing)}` : undefined;
  return (
    <tr>
      <td className="quando">
        <time dateTime={o.quando}>{dataCurta(o.quando)}</time>
      </td>
      <th scope="row" className="operacao">
        <a href={`/?run=${o.id}`} title={o.titulo}>
          {o.titulo}
        </a>
        <span className="detalhe" title={o.tokens === null ? undefined : `${int(o.tokens)} tokens`}>
          <time dateTime={o.quando}>{dataCurta(o.quando)}</time>
          <span className="encolhe">
            {" · "}
            {nome}
          </span>
          <span>
            {" · "}
            {modeloTexto}
          </span>
          <span>
            {" · "}
            {tokensCurtos ? <>{tokensCurtos} tokens</> : NO_DATA}
          </span>
        </span>
      </th>
      <td className="projeto">
        <span title={nome}>{nome}</span>
      </td>
      <td className="modelo">{modelo ? <span title={outros.length ? `a operação também usou ${outros.join(", ")}` : undefined}>{modeloTexto}</span> : modeloTexto}</td>
      <td className="numero tokens">{tokens ?? <span title="falta o registro de tokens nos arquivos locais">{NO_DATA}</span>}</td>
      <td className="numero custo">
        {o.nanoUsd === null ? (
          <span title={falta}>custo não calculado</span>
        ) : (
          <>
            {o.missing > 0 && (
              <>
                <span className="muted" title={falta}>
                  parcial
                </span>{" "}
              </>
            )}
            <Num text={usd(o.nanoUsd)} src={{ ...source({ agent: o.agente, ...(modelo ? { model: modelo } : {}) }), field: "usd" }} field="usd" />
          </>
        )}
      </td>
    </tr>
  );
}

/**
 * Últimas operações do FinOps: as 10 mais recentes (ou 25, 50), filtros que valem juntos, a conta do que foi filtrado e
 * "Ver tudo" em páginas. A lista vem uma vez por carga da página (o pai troca a `key` a cada foto).
 */
export function UltimasOperacoes({ carrega, total, escolhas, muda, projeto, source, fabricas }: Props) {
  const [carga, setCarga] = useState<Carga>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [tudo, setTudo] = useState(false);
  const [pag, setPag] = useState(0);
  const buscaId = useId();
  const busca = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const verTudo = useRef<HTMLButtonElement>(null);
  const voltar = useRef<HTMLButtonElement>(null);
  const anterior = useRef<HTMLButtonElement>(null);
  const proxima = useRef<HTMLButtonElement>(null);
  // o botão que recebe o foco quando o modo muda: o que ficou no lugar do que foi usado
  const foco = useRef<"verTudo" | "voltar" | null>(null);

  // uma carga por foto, e "Tentar de novo" pede de novo; quem já saiu da tela não recebe resposta
  useEffect(() => {
    let fora = false;
    carrega().then(
      (lista) => {
        if (!fora) setCarga({ tipo: "ok", lista });
      },
      () => {
        if (!fora) setCarga({ tipo: "erro" });
      },
    );
    return () => {
      fora = true;
    };
  }, [tentativa]);

  useEffect(() => {
    if (!foco.current) return;
    // se o botão que receberia o foco não existe (o filtro já cabe em 25), o foco vai para a busca
    ((foco.current === "voltar" ? voltar : verTudo).current ?? busca.current)?.focus();
    foco.current = null;
  }, [tudo]);

  // em "Ver tudo", ao trocar de página: se o foco caiu num botão desligado (fim ou começo) ou no body, vai para o outro
  useEffect(() => {
    const ativo = document.activeElement;
    if (!tudo || (ativo !== document.body && !(ativo instanceof HTMLButtonElement && ativo.disabled))) return;
    (proxima.current?.disabled ? anterior : proxima).current?.focus({ preventScroll: true });
  }, [pag]);

  const f = escolhas.filtro;
  const mudaFiltro = (filtro: Filtro) => {
    setPag(0);
    muda({ ...escolhas, filtro });
  };
  const mudaOrdem = (ordem: Ordem) => {
    setPag(0);
    muda({ ...escolhas, ordem });
  };
  const limpar = () => {
    busca.current?.focus();
    setPag(0);
    muda({ ...escolhas, filtro: SEM_FILTRO });
  };
  const abrirTudo = () => {
    foco.current = "voltar";
    setPag(0);
    setTudo(true);
  };
  // a página muda e o card volta à vista: a lista fica lá em cima, e a conta e os botões sempre no fim do card
  const irPara = (p: number) => {
    setPag(p);
    cardRef.current?.scrollIntoView({ block: "start" });
  };
  const voltarPrimeiras = () => {
    foco.current = "verTudo";
    setTudo(false);
  };
  const tentar = () => {
    setCarga({ tipo: "carregando" });
    setTentativa((t) => t + 1);
  };
  // Esc: com texto na busca, limpa a busca; sem texto, volta às primeiras
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape") return;
    if (f.busca) mudaFiltro({ ...f, busca: "" });
    else if (tudo) voltarPrimeiras();
  };

  const cab = (
    <div className="operacoes-cab">
      <h2>Últimas operações</h2>
      {tudo && (
        <button ref={voltar} type="button" className="operacoes-voltar" onClick={voltarPrimeiras}>
          ← Voltar às {escolhas.quantas} primeiras
        </button>
      )}
    </div>
  );

  if (carga.tipo === "carregando")
    return (
      <section className="card operacoes" data-testid="finops-operacoes">
        {cab}
        <Estado tipo="carregando" linhas={6} />
      </section>
    );
  if (carga.tipo === "erro")
    return (
      <section className="card operacoes" data-testid="finops-operacoes">
        {cab}
        <div className="operacoes-erro" role="alert">
          <p>Não foi possível carregar as operações.</p>
          <button type="button" onClick={tentar}>
            Tentar de novo
          </button>
        </div>
      </section>
    );

  const lista = carga.lista;
  if (lista.length === 0)
    return (
      <section className="card operacoes" data-testid="finops-operacoes">
        {cab}
        <Estado tipo="vazio" texto="Nenhuma execução neste período." />
      </section>
    );

  // o que foi escolhido e não existe neste período não filtra nada; a escolha fica guardada para o período que a tiver
  const opts = opcoes(lista, fabricas);
  const factories = opts.factories ?? [];
  const temSemCusto = lista.some((o) => o.nanoUsd === null);
  const efetivo: Filtro = {
    busca: f.busca,
    factory: factories.length > 1 && factories.some((x) => x.key === f.factory) ? f.factory : "",
    projeto: opts.projetos.length > 1 && opts.projetos.includes(f.projeto) ? f.projeto : "",
    papel: opts.papeis.length > 1 && opts.papeis.includes(f.papel as Papel) ? f.papel : "",
    modelo: opts.modelos.length > 1 && opts.modelos.includes(f.modelo) ? f.modelo : "",
    cobranca: opts.cobrancas.length > 1 && opts.cobrancas.includes(f.cobranca) ? f.cobranca : "",
    calculado: temSemCusto && f.calculado,
  };
  const ativo = efetivo.busca.trim() !== "" || efetivo.projeto !== "" || !!efetivo.factory || efetivo.papel !== "" || efetivo.modelo !== "" || efetivo.cobranca !== "" || efetivo.calculado;
  const filtrada = ordena(filtra(lista, efetivo), escolhas.ordem);
  const pg = pagina(filtrada, tudo ? pag : 0);
  const linhas = tudo ? pg.linhas : filtrada.slice(0, escolhas.quantas);
  const s = soma(filtrada);
  const semCusto = s.semCusto > 0 ? ` (${s.semCusto} sem custo calculado)` : "";
  const de = tudo && filtrada.length ? `${pg.de}–${pg.ate}` : String(linhas.length);
  const noPeriodo = `${montante({ n: lista.length, nanoUsd: total.nanoUsd })} no período`;
  const conta = ativo
    ? `${de} de ${int(filtrada.length)} · ${montante({ n: filtrada.length, nanoUsd: s.nanoUsd })} neste filtro${semCusto} · ${noPeriodo}`
    : `${de} de ${int(filtrada.length)} · ${noPeriodo}${semCusto}`;

  return (
    <section ref={cardRef} className="card operacoes" data-testid="finops-operacoes" onKeyDown={onKey}>
      {cab}
      <div className="operacoes-filtros">
        <div className="operacoes-campo">
          <label htmlFor={buscaId}>Buscar</label>
          <input id={buscaId} ref={busca} type="search" placeholder="título ou projeto" value={f.busca} onChange={(e) => mudaFiltro({ ...f, busca: e.target.value })} />
        </div>
        <Campo classe="operacoes-ordem" rotulo="Ordem" valor={escolhas.ordem} onChange={(v) => mudaOrdem(v as Ordem)}>
          {ORDENS.map(([v, rotulo]) => (
            <option key={v} value={v}>
              {rotulo}
            </option>
          ))}
        </Campo>
        {factories.length > 1 && (
          <Campo classe="operacoes-factory" rotulo="Factory" valor={efetivo.factory ?? ""} onChange={(v) => mudaFiltro({ ...f, factory: v })}>
            <option value="">Todos</option>
            {factories.map((x) => (
              <option key={x.key} value={x.key}>
                {x.nome ?? "(sem nome)"}
              </option>
            ))}
          </Campo>
        )}
        {opts.projetos.length > 1 && (
          <Campo rotulo="Projeto" valor={efetivo.projeto} onChange={(v) => mudaFiltro({ ...f, projeto: v })}>
            <option value="">Todos</option>
            {opts.projetos.map((p) => (
              <option key={p} value={p}>
                {projeto(p)}
              </option>
            ))}
          </Campo>
        )}
        {opts.papeis.length > 1 && (
          <Campo rotulo="Papel" valor={efetivo.papel} onChange={(v) => mudaFiltro({ ...f, papel: v })}>
            <option value="">Todos</option>
            {opts.papeis.map((p) => (
              <option key={p} value={p}>
                {PAPEL[p] ?? p}
              </option>
            ))}
          </Campo>
        )}
        {opts.modelos.length > 1 && (
          <Campo rotulo="Modelo" valor={efetivo.modelo} onChange={(v) => mudaFiltro({ ...f, modelo: v })}>
            <option value="">Todos</option>
            {opts.modelos.map((m) => (
              <option key={m} value={m}>
                {modeloCurto(m) ?? m}
              </option>
            ))}
          </Campo>
        )}
        {opts.cobrancas.length > 1 && (
          <Campo rotulo="Cobrança" valor={efetivo.cobranca} onChange={(v) => mudaFiltro({ ...f, cobranca: v })}>
            <option value="">Todas</option>
            {opts.cobrancas.map((c) => (
              <option key={c} value={c}>
                {COBRANCA[c] ?? c}
              </option>
            ))}
          </Campo>
        )}
        {temSemCusto && (
          <label className="operacoes-check">
            <input type="checkbox" checked={efetivo.calculado} onChange={(e) => mudaFiltro({ ...f, calculado: e.target.checked })} /> Só com custo calculado
          </label>
        )}
        {ativo && (
          <button type="button" onClick={limpar}>
            Limpar filtros
          </button>
        )}
      </div>

      {filtrada.length === 0 ? (
        <p className="muted">Nenhuma operação passa nesses filtros.</p>
      ) : (
        <>
          <table>
            <colgroup>
              <col className="quando" />
              <col className="operacao" />
              <col className="projeto" />
              <col className="modelo" />
              <col className="tokens" />
              <col className="custo" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Operação</th>
                <th scope="col">Projeto</th>
                <th scope="col">Modelo</th>
                <th scope="col" className="numero">
                  Tokens
                </th>
                <th scope="col" className="numero">
                  Equivalente em API
                </th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((o) => (
                <Linha key={o.id} o={o} modelo={efetivo.modelo} projeto={projeto} source={source} />
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="operacoes-pe">
        <p className="operacoes-soma" data-testid="operacoes-soma" aria-live="polite">
          {conta}
        </p>
        {tudo
          ? pg.paginas > 1 && (
              <nav className="operacoes-paginas" aria-label="Páginas das operações">
                <button ref={anterior} type="button" disabled={pg.p === 0} onClick={() => irPara(pg.p - 1)}>
                  Anterior
                </button>
                <button ref={proxima} type="button" disabled={pg.p >= pg.paginas - 1} onClick={() => irPara(pg.p + 1)}>
                  Próxima
                </button>
              </nav>
            )
          : filtrada.length > 10 && (
              <div className="operacoes-quantas" data-testid="operacoes-quantas" role="group" aria-label="Quantas operações mostrar">
                {QUANTAS.filter((q) => filtrada.length > (q === 50 ? 25 : 10)).map((q) => (
                  <button key={q} type="button" aria-pressed={escolhas.quantas === q} onClick={() => muda({ ...escolhas, quantas: q })}>
                    {q}
                  </button>
                ))}
                {filtrada.length > escolhas.quantas && (
                  <button ref={verTudo} type="button" onClick={abrirTudo}>
                    Ver tudo ({int(filtrada.length)})
                  </button>
                )}
              </div>
            )}
      </div>
    </section>
  );
}
