"use client";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { contagem, emOrdem, plural, seloDaFactory, seloDaTarefa, type Factory, type RespostaFactories, type Selo, type TarefaDaFactory } from "@/lib/factories";
import { LiveStatus, useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dataCurta, int, usd } from "./format";
import "./factories.css";

type Periodo = "dia" | "semana" | "mes" | "6meses";
const PERIODOS: [Periodo, string][] = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["6meses", "6 meses"],
];
/** Valor desconhecido (ou ausente) vale o mês. */
const lePeriodo = (valor: string | null): Periodo => (PERIODOS.some(([chave]) => chave === valor) ? (valor as Periodo) : "mes");
/** O mês é o padrão: fica fora da URL. */
const qs = (periodo: Periodo) => (periodo === "mes" ? "" : `?periodo=${periodo}`);

// ao vivo: no máximo um pedido a cada 15 s; o último aviso nunca se perde
const AO_VIVO_MS = 15_000;
const SEM = "sem-factory";
const TAMANHO_DA_LISTA = 10;

/** Só dinheiro, sem o que falta: "custo não calculado" quando há execução sem preço, "nenhum gasto" quando não há execução. */
const dinheiro = (nano: number | null, execucoes: number) => (nano !== null ? usd(nano) : execucoes === 0 ? "nenhum gasto" : "custo não calculado");

/** Tokens abreviados ("3,54 bi"); o número inteiro fica no title da linha. */
const tokensCurtos = (n: number) => n.toLocaleString("pt-BR", { notation: "compact", maximumSignificantDigits: 3 });

/** Custo do cartão e da linha "Sem factory": agentes (se houve), o dinheiro, a parte sem preço (se houver preço) e os tokens. */
function custoDe(f: { execucoes: number; nanoUsd: number | null; semPreco: number; tokens: number | null }): string {
  const partes = [
    f.execucoes > 0 ? plural(f.execucoes, "agente", "agentes") : null,
    dinheiro(f.nanoUsd, f.execucoes),
    f.nanoUsd !== null && f.semPreco > 0 ? `${plural(f.semPreco, "chamada", "chamadas")} sem custo calculado` : null,
    f.tokens !== null ? `${tokensCurtos(f.tokens)} tokens` : null,
  ];
  return partes.filter(Boolean).join(" · ");
}

/** Os atalhos do cartão: a lista de tarefas, de execuções e de traces dela. Zero não vira link; sem nenhum, não há lista. */
function AtalhosDaFactory({ f }: { f: Factory }) {
  const itens: [string, string][] = [];
  if (f.tarefas.length > 0) itens.push([`/tarefas?factory=${f.id}`, plural(f.tarefas.length, "tarefa", "tarefas")]);
  if (f.listas.execucoes > 0) itens.push([`/execucoes?factory=${f.id}`, plural(f.listas.execucoes, "execução", "execuções")]);
  if (f.listas.traces > 0) itens.push([`/traces?factory=${f.id}`, plural(f.listas.traces, "trace", "traces")]);
  if (itens.length === 0) return null;
  return (
    <ul data-testid="factory-atalhos" className="factory-atalhos">
      {itens.map(([href, texto]) => (
        <li key={href}>
          <a href={href}>{texto}</a>
        </li>
      ))}
    </ul>
  );
}

function SeloDe({ selo, testid }: { selo: Selo; testid: string }) {
  return (
    <span data-testid={testid} data-cor={selo.cor} className="factory-selo">
      <span aria-hidden="true">{selo.simbolo}</span>
      {selo.texto}
    </span>
  );
}

/** Os botões de período e, à direita, de que hora são os números da tela (`certo`; null até a primeira resposta). */
function Periodos({ atual, certo }: { atual: Periodo; certo: number | null }) {
  return (
    <div className="factory-linha">
      <div role="group" aria-label="Período" className="factory-periodos">
        {PERIODOS.map(([chave, rotulo]) => (
          <button
            key={chave}
            type="button"
            data-testid={`periodo-${chave}`}
            aria-pressed={atual === chave}
            onClick={() => window.history.replaceState(null, "", `${window.location.pathname}${qs(chave)}`)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <LiveStatus dados={certo} />
    </div>
  );
}

function TarefaDoAgora({ t }: { t: TarefaDaFactory }) {
  return (
    <a className="factory-tarefa-link" href={`/tarefas/${t.numero}`}>
      {t.titulo}
    </a>
  );
}

/** A frase do que acontece agora, com o link da tarefa quando há uma. */
function fraseAgora(f: Factory): ReactNode {
  const ordem = emOrdem(f.tarefas);
  if (f.estado === "trabalhando") {
    const ativas = ordem.filter((t) => t.agora);
    const agentes = plural(f.agentesAgora, "agente", "agentes");
    if (ativas.length === 0) return `${agentes} em conversa, sem tarefa ligada`;
    const outras = ativas.length - 1;
    return (
      <>
        {agentes} em <TarefaDoAgora t={ativas[0]!} />
        {outras > 0 ? ` e mais ${plural(outras, "tarefa", "tarefas")}` : ""}
      </>
    );
  }
  if (f.estado === "esperando-voce") {
    const espera = ordem.find((t) => t.estado === "needs_you");
    return espera ? (
      <>
        Espera a sua resposta em <TarefaDoAgora t={espera} />
      </>
    ) : (
      "Espera a sua resposta"
    );
  }
  if (f.estado === "parada") return f.ultimaAtividade ? `Última atividade em ${dataCurta(f.ultimaAtividade)}` : "Sem atividade registrada";
  return "Nenhum agente dela apareceu no painel ainda";
}

function Cartao({ f, periodo, instante }: { f: Factory; periodo: Periodo; instante: number }) {
  const c = contagem(f.tarefas);
  return (
    <li data-testid="factory-cartao" data-estado={f.estado} className="factory-cartao">
      <h2 className="factory-nome">
        <a data-testid="factory-link" href={`/factories/${f.id}${qs(periodo)}`}>
          {f.nome}
        </a>
      </h2>
      <SeloDe selo={seloDaFactory(f, instante)} testid="factory-estado" />
      <p className="factory-resumo" title={f.resumo}>
        {f.resumo}
      </p>
      <p data-testid="factory-agora" className="factory-agora">
        {fraseAgora(f)}
      </p>
      <dl className="factory-numeros">
        <div>
          <dt>em andamento</dt>
          <dd>{int(c.andamento)}</dd>
        </div>
        <div>
          <dt>esperando você</dt>
          <dd>{int(c.esperando)}</dd>
        </div>
        <div>
          <dt>concluídas</dt>
          <dd>{int(c.concluidas)}</dd>
        </div>
      </dl>
      <p data-testid="factory-custo" className="factory-custo" title={f.tokens !== null ? `${int(f.tokens)} tokens` : undefined}>
        {custoDe(f)}
      </p>
      <AtalhosDaFactory f={f} />
    </li>
  );
}

/** O que não é de nenhuma factory declarada: uma linha tracejada, no fim da lista. */
function LinhaSem({ sem, periodo }: { sem: Factory; periodo: Periodo }) {
  return (
    <a data-testid="factory-sem" className="factory-sem" href={`/factories/${sem.id}${qs(periodo)}`}>
      <span className="factory-sem-nome">Sem factory</span>
      <span className="muted">{custoDe(sem)}</span>
    </a>
  );
}

/** Lista das factories: a faixa do alto soma tudo; cada cartão abre a factory. */
export function ListaDeFactories() {
  const periodo = lePeriodo(useSearchParams().get("periodo"));
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const { data, falhou, tentar, certo } = useBusca<RespostaFactories>(`/api/factories?periodo=${periodo}`, aoVivo);
  const instante = Date.now();

  let corpo: ReactNode;
  if (!data) {
    corpo = falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={4} />;
  } else {
    const { factories, sem, avisos } = data;
    const todas = [...factories, sem];
    const nanos = todas.flatMap((f) => (f.nanoUsd === null ? [] : [f.nanoUsd]));
    const nanoTotal = nanos.length ? nanos.reduce((a, b) => a + b, 0) : null;
    const semPreco = todas.reduce((a, f) => a + f.semPreco, 0);
    const execucoes = todas.reduce((a, f) => a + f.execucoes, 0);
    const tarefas = todas.map((f) => contagem(f.tarefas));
    const soma = (chave: "andamento" | "esperando") => tarefas.reduce((a, c) => a + c[chave], 0);
    const trabalhando = factories.filter((f) => f.estado === "trabalhando").length;
    corpo = (
      <>
        <dl data-testid="factory-faixa" className="factory-faixa">
          <div>
            <dt>trabalhando agora</dt>
            <dd>{`${trabalhando} de ${factories.length}`}</dd>
          </div>
          <div>
            <dt>tarefas em andamento</dt>
            <dd>{int(soma("andamento"))}</dd>
          </div>
          <div>
            <dt>esperando você</dt>
            <dd>{int(soma("esperando"))}</dd>
          </div>
          <div>
            <dt>
              {`custo de ${data.periodo.rotulo}`}
              {semPreco > 0 ? ` · ${plural(semPreco, "chamada", "chamadas")} sem custo calculado` : ""}
            </dt>
            <dd>{dinheiro(nanoTotal, execucoes)}</dd>
          </div>
        </dl>
        {avisos.length > 0 && (
          <div data-testid="factory-avisos" role="alert" className="factory-avisos">
            {avisos.map((a) => (
              <p key={a}>{a}</p>
            ))}
          </div>
        )}
        {factories.length === 0 ? (
          <Estado tipo="vazio" texto="Nenhuma factory declarada ainda. Uma factory se declara no arquivo factories.yaml, na ferramenta da Factory." />
        ) : (
          <ul data-testid="factory-lista" className="factory-cartoes">
            {factories.map((f) => (
              <Cartao key={f.id} f={f} periodo={periodo} instante={instante} />
            ))}
          </ul>
        )}
        <LinhaSem sem={sem} periodo={periodo} />
      </>
    );
  }

  return (
    <div className="factories">
      <Periodos atual={periodo} certo={certo} />
      {corpo}
    </div>
  );
}

/** Uma factory (ou "Sem factory", com `id` = sem-factory): o que faz agora, os números e as tarefas, dez à vista. */
export function PaginaDaFactory({ id }: { id: string }) {
  const periodo = lePeriodo(useSearchParams().get("periodo"));
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const { data, falhou, tentar, certo } = useBusca<RespostaFactories>(`/api/factories?periodo=${periodo}`, aoVivo);
  const [todas, setTodas] = useState(false);
  const instante = Date.now();
  const voltar = (
    <a className="ghost" href={`/factories${qs(periodo)}`}>
      ← Factories
    </a>
  );

  if (!data) {
    return (
      <div className="factories">
        {voltar}
        <h1>Factory</h1>
        <Periodos atual={periodo} certo={certo} />
        {falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={4} />}
      </div>
    );
  }

  const f = data.factories.find((x) => x.id === id) ?? (id === SEM ? data.sem : undefined);
  if (!f) {
    return (
      <div className="factories">
        {voltar}
        <h1>Factory</h1>
        <Periodos atual={periodo} certo={certo} />
        <Estado tipo="vazio" texto="Esta factory não está no arquivo factories.yaml." acao={{ rotulo: "Ver todas as factories", href: `/factories${qs(periodo)}` }} />
      </div>
    );
  }

  const ehSem = f === data.sem;
  const tarefas = emOrdem(f.tarefas);
  const mostradas = todas ? tarefas : tarefas.slice(0, TAMANHO_DA_LISTA);
  const c = contagem(f.tarefas);
  return (
    <div className="factories">
      {voltar}
      <div className="factory-topo">
        <h1>{f.nome}</h1>
        {!ehSem && <SeloDe selo={seloDaFactory(f, instante)} testid="factory-estado" />}
      </div>
      <p className="factory-resumo-pagina">{f.resumo}</p>
      <Periodos atual={periodo} certo={certo} />
      {!ehSem && (
        <section aria-label="Agora" className="factory-agora-bloco">
          <p>{fraseAgora(f)}</p>
        </section>
      )}
      <dl data-testid="factory-faixa" className="factory-faixa">
        <div>
          <dt>em andamento</dt>
          <dd>{int(c.andamento)}</dd>
        </div>
        <div>
          <dt>esperando você</dt>
          <dd>{int(c.esperando)}</dd>
        </div>
        <div>
          <dt>concluídas</dt>
          <dd>{int(c.concluidas)}</dd>
        </div>
        <div>
          <dt>{f.execucoes === 1 ? "agente" : "agentes"}</dt>
          <dd>{int(f.execucoes)}</dd>
        </div>
        <div>
          <dt>
            {`custo${f.nanoUsd !== null && f.semPreco > 0 ? ` · ${plural(f.semPreco, "chamada", "chamadas")} sem custo calculado` : ""}`}
          </dt>
          <dd>{dinheiro(f.nanoUsd, f.execucoes)}</dd>
        </div>
      </dl>
      {ehSem && f.partes.length > 0 && (
        <section className="factory-de-onde">
          <h2>De onde vem</h2>
          <ul data-testid="factory-partes" className="factory-partes">
            {f.partes.map((p) => (
              <li key={p.nome}>
                <span className="factory-parte-nome">{p.nome}</span>
                <span>{plural(p.execucoes, "agente", "agentes")}</span>
                <span>{dinheiro(p.nanoUsd, p.execucoes)}</span>
                {p.nanoUsd !== null && p.semPreco > 0 && <span className="muted">{`${plural(p.semPreco, "chamada", "chamadas")} sem custo calculado`}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="factory-tarefas-bloco">
        <h2>Tarefas</h2>
        {tarefas.length === 0 ? (
          <Estado tipo="vazio" texto="Nenhuma tarefa ligada a ela ainda." />
        ) : (
          <>
            <ul data-testid="factory-tarefas" className="factory-tarefas">
              {mostradas.map((t) => (
                <li key={t.numero} data-testid="factory-tarefa" className="factory-tarefa">
                  <a className="factory-tarefa-titulo" href={`/tarefas/${t.numero}`}>
                    {t.titulo}
                  </a>
                  <SeloDe selo={seloDaTarefa(t.estado, t.agora)} testid="factory-tarefa-estado" />
                  <span className="muted factory-tarefa-meta">
                    {[t.atualizadaEm ? `atualizada ${dataCurta(t.atualizadaEm)}` : "sem data registrada", t.execucoes > 0 ? plural(t.execucoes, "agente", "agentes") : "ainda sem execução"].join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
            {!todas && tarefas.length > TAMANHO_DA_LISTA && (
              <button type="button" data-testid="factory-todas" className="factory-todas" onClick={() => setTodas(true)}>
                {`Ver as ${tarefas.length.toLocaleString("pt-BR")} tarefas`}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
