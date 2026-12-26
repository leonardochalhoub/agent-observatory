"use client";
// A página /vigia: resume apenas registros observados e mantém o histórico original no fim.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Acao, Historico } from "@/server/vigia-historico";
import { t, datas, type Chave } from "@/lib/idioma";
import { dateTime, dolar, int, modeloCurto, NO_DATA, tk } from "./format";
import { PeriodoNoEndereco, periodoDoEndereco } from "./Periodo";
import { useIdioma } from "./Idioma";
import "./vigia.css";

const LONGO = 200;

function Longo({ texto }: { texto: string }) {
  const [tudo, setTudo] = useState(false);
  if (texto.length <= LONGO) return <span className="vg-texto">{texto}</span>;
  return (
    <span className="vg-texto">
      {tudo ? texto : `${texto.slice(0, LONGO)}…`} {" "}
      <button type="button" aria-expanded={tudo} onClick={() => setTudo(!tudo)}>
        {tudo ? t("Mostrar menos") : t("Mostrar tudo ({n} letras)", { n: int(texto.length) })}
      </button>
    </span>
  );
}

const ou = (v: string | null) => (v === null ? t(NO_DATA) : <Longo texto={v} />);

interface Coluna<T> {
  nome: Chave;
  numero?: boolean;
  valor: (linha: T) => ReactNode;
}

function Bloco<T>({
  id,
  titulo,
  vazio,
  ausente,
  linhas,
  colunas,
}: {
  id: string;
  titulo: Chave;
  vazio: Chave;
  ausente: Chave;
  linhas: T[] | null;
  colunas: Coluna<T>[];
}) {
  return (
    <section data-testid={id} aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>{t(titulo)}</h3>
      {linhas === null ? (
        <p className="muted">{t(ausente)}</p>
      ) : !linhas.length ? (
        <p className="muted">{t(vazio)}</p>
      ) : (
        <table className="vg-tabela">
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.nome} scope="col" className={c.numero ? "vg-num" : undefined}>
                  {t(c.nome)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i}>
                {colunas.map((c) => (
                  <td key={c.nome} data-rotulo={t(c.nome)} className={c.numero ? "vg-num" : undefined}>
                    {c.valor(l)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function estadoDoSinal(estado: Historico["sinal"]["estado"]): Chave {
  switch (estado) {
    case "olhando": return "olhando";
    case "agindo": return "agindo";
    case "desligado": return "desligado";
    case "ligando": return "ligando";
    default: return "Sem sinal";
  }
}

function Contagem({ id, rotulo, valor, indisponivel }: { id: string; rotulo: Chave; valor: number; indisponivel: boolean }) {
  return (
    <div className="vg-metrica">
      <dt>{t(rotulo)}</dt>
      <dd data-testid={id}>{indisponivel ? t(NO_DATA) : int(valor)}</dd>
    </div>
  );
}

function Caso({ acao }: { acao: Acao }) {
  return (
    <li>
      <strong>{acao.tarefa === null ? t("Identificador sem dado") : <Longo texto={acao.tarefa} />}</strong>
      <span>{dateTime(acao.hora)}</span>
      <span className="vg-etiqueta">{t("Efeito registrado: ajudou")}</span>
    </li>
  );
}

export function VigiaHistorico() {
  useIdioma();
  const busca = useSearchParams();
  const buscaTexto = busca.toString();
  // undefined: carregando; null: a leitura falhou
  const [dados, setDados] = useState<Historico | null | undefined>(undefined);
  const [vez, setVez] = useState(0);
  const tenta = useCallback(() => {
    setDados(undefined);
    setVez((v) => v + 1);
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    const endereco = periodoDoEndereco(buscaTexto);
    const params = new URLSearchParams({ periodo: endereco.escolhido });
    if (endereco.escolhido === "intervalo" && endereco.intervalo) {
      params.set("from", endereco.intervalo.de);
      params.set("to", endereco.intervalo.ate);
    }
    void (async () => {
      let lido: Historico | null = null;
      try {
        const r = await fetch(`/api/vigia/historico?${params}`, {
          cache: "no-store",
          signal: AbortSignal.any([controle.signal, AbortSignal.timeout(10_000)]),
        });
        if (r.ok) lido = (await r.json()) as Historico;
      } catch {
        /* fica null: erro na tela */
      }
      if (!controle.signal.aborted) setDados(lido);
    })();
    return () => controle.abort();
  }, [buscaTexto, vez]);

  const indisponivel = dados?.acoes === null;
  const semClassificacao = dados && !indisponivel
    ? Math.max(0, dados.resumo.acoes.total - dados.resumo.desfechos.ajudou - dados.resumo.desfechos.naoMudou - dados.resumo.desfechos.atrapalhou - dados.resumo.desfechos.semResposta)
    : 0;

  return (
    <main className="page vg-pagina" aria-busy={dados === undefined}>
      <PeriodoNoEndereco />
      <h1>{t("Vigia")}</h1>
      {dados === undefined && <p className="muted">{t("Carregando…")}</p>}
      {dados === null && (
        <p role="alert">
          {t("Não foi possível carregar os dados.")} {" "}
          <button type="button" onClick={tenta}>{t("Tentar de novo")}</button>
        </p>
      )}
      {dados && (
        <>
          <section className="vg-destaque" aria-labelledby="vigia-sintese-titulo">
            <h2 id="vigia-sintese-titulo">{t("Síntese do período")}</h2>
            <p data-testid="vigia-sintese">
              {indisponivel
                ? t("A origem das ordens está ausente; atividade: sem dado.")
                : t("Foram registradas {n} ordens neste período.", { n: int(dados.resumo.acoes.total) })}
            </p>
            <p className="vg-fonte">{t("Fonte: histórico de ordens do Vigia.")}</p>
          </section>

          <section className="vg-placar-bloco" aria-labelledby="vigia-placar-titulo">
            <h2 id="vigia-placar-titulo">{t("Placar observado")}</h2>
            <dl className="vg-placar">
              <Contagem id="vigia-resumo-acoes" rotulo="Ordens registradas" valor={dados.resumo.acoes.total} indisponivel={indisponivel} />
              <Contagem id="vigia-resumo-ajudou" rotulo="Ajudou" valor={dados.resumo.desfechos.ajudou} indisponivel={indisponivel} />
              <Contagem id="vigia-resumo-nao-mudou" rotulo="Não mudou" valor={dados.resumo.desfechos.naoMudou} indisponivel={indisponivel} />
              <Contagem id="vigia-resumo-atrapalhou" rotulo="Atrapalhou" valor={dados.resumo.desfechos.atrapalhou} indisponivel={indisponivel} />
              <Contagem id="vigia-resumo-sem-resposta" rotulo="Sem resposta" valor={dados.resumo.desfechos.semResposta} indisponivel={indisponivel} />
              <Contagem id="vigia-resumo-sem-classificacao" rotulo="Sem classificação" valor={semClassificacao} indisponivel={indisponivel} />
            </dl>
            <p className="vg-fonte">{t("As classes vêm do efeito registrado; sem resposta exige fechamento explícito e resposta vazia.")}</p>
          </section>

          <section className="vg-leitura" aria-labelledby="vigia-paradas-titulo">
            <h2 id="vigia-paradas-titulo">{t("Regras de parada e evidência de tempo")}</h2>
            <p>{t("Regra aplicada: sem dado; falta uma regra registrada e verificável.")}</p>
            <p>{t("Minutos poupados: não calculado; falta uma medida de tempo antes e depois.")}</p>
          </section>

          <section className="vg-leitura" aria-labelledby="vigia-desfechos-titulo">
            <h2 id="vigia-desfechos-titulo">{t("Desfechos")}</h2>
            <p>{t("A contagem mostra apenas efeitos registrados; não mede acerto nem melhora.")}</p>
            <p>{t("Sem classificação reúne registros sem efeito válido e fechamentos com resposta.")}</p>
          </section>

          <section className="vg-leitura" aria-labelledby="vigia-comparacoes-titulo">
            <h2 id="vigia-comparacoes-titulo">{t("Comparações")}</h2>
            <p>{t("Os recortes diários e semanais têm durações diferentes; compare cada par separado.")}</p>
            <div className="vg-comparacoes" data-testid="vigia-comparacoes">
              {([
                ["diaAtual", "Dia civil atual", "vigia-comp-dia-atual"],
                ["diaAnterior", "Dia civil anterior", "vigia-comp-dia-anterior"],
                ["semanaAtual", "Semana civil atual", "vigia-comp-semana-atual"],
                ["semanaAnterior", "Semana civil anterior", "vigia-comp-semana-anterior"],
              ] as const).map(([chave, titulo, id]) => {
                const faixa = dados.comparacoes[chave];
                return (
                  <article key={chave} className="vg-comparacao">
                    <h3>{t(titulo)}</h3>
                    <p>{datas(faixa.intervalo)}{faixa.parcial ? ` · ${t("parcial")}` : ""}</p>
                    <p className="vg-comparacao-total">
                      <strong data-testid={id}>{faixa.total === null ? t(NO_DATA) : int(faixa.total)}</strong> {t("ordens registradas")}
                    </p>
                    <p className="vg-fonte">
                      {faixa.total === null
                        ? t("Base indisponível: a origem das ordens está ausente.")
                        : t("Denominador: {n} ordens registradas na origem.", { n: int(faixa.total) })}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="vg-leitura" data-testid="vigia-casos-ajudaram" aria-labelledby="vigia-casos-titulo">
            <h2 id="vigia-casos-titulo">{t("Ordens úteis")}</h2>
            {dados.casosAjudaram === null ? (
              <p>{t("Origem das ordens ausente; casos úteis: sem dado.")}</p>
            ) : !dados.casosAjudaram.length ? (
              <p>{t("Nenhum caso com efeito registrado como ajudou neste período.")}</p>
            ) : (
              <>
                <p>{t("Casos listados pelo efeito explícito; isso não estabelece causa.")}</p>
                <ul className="vg-casos">{dados.casosAjudaram.map((acao) => <Caso key={JSON.stringify(acao)} acao={acao} />)}</ul>
              </>
            )}
          </section>

          <section className="vg-leitura" aria-labelledby="vigia-lacunas-titulo">
            <h2 id="vigia-lacunas-titulo">{t("Lacunas observáveis")}</h2>
            <ul className="vg-lacunas">
              <li>{t("Causa: sem dado; falta uma causa registrada e validada.")}</li>
              <li>{t("Falso aviso e acerto: não calculado; falta revisão com desfecho explícito.")}</li>
              <li>{t("Tempo poupado: não calculado; faltam medidas comparáveis antes e depois.")}</li>
            </ul>
          </section>

          <section className="vg-leitura vg-custo-periodo" aria-labelledby="vigia-custo-titulo">
            <h2 id="vigia-custo-titulo">{t("Custo das chamadas")}</h2>
            <p data-testid="vigia-custo-periodo">
              {dados.resumo.custo.estado === "calculado" && dados.resumo.custo.valor !== null
                ? `≈ ${dolar(dados.resumo.custo.valor)}`
                : t(NO_DATA)}
            </p>
            <p className="vg-fonte">{t("Fonte: chamadas registradas do Vigia no período; conversas e respondentes ficam fora.")}</p>
          </section>

          <section className="vg-leitura" data-testid="vigia-propostas" aria-labelledby="vigia-propostas-titulo">
            <h2 id="vigia-propostas-titulo">{t("Propostas de lição")}</h2>
            {dados.licoes === null ? (
              <p>{t("Origem das propostas ausente; estado: sem dado.")}</p>
            ) : !dados.licoes.length ? (
              <p>{t("Nenhuma proposta de lição neste período.")}</p>
            ) : (
              <p>{t("{n} registros de proposta; proposta não significa aplicada.", { n: int(dados.licoes.length) })}</p>
            )}
            <p className="vg-fonte">{t("Fonte: arquivos de propostas do Vigia.")}</p>
          </section>

          <section className="vg-leitura" data-testid="vigia-sinal" aria-labelledby="vigia-sinal-titulo">
            <h2 id="vigia-sinal-titulo">{t("Sinal do olho")}</h2>
            <p>{t(estadoDoSinal(dados.sinal.estado))}</p>
            <p>{t("Fonte: leitura disponível ao olho do Vigia.")}</p>
            <p>{dados.sinal.batida === null ? t("Sem batida registrada.") : t("Última batida: {quando}", { quando: dateTime(dados.sinal.batida) })}</p>
          </section>

          <section className="vg-historico" data-testid="vigia-historico" aria-labelledby="vigia-historico-titulo">
            <h2 id="vigia-historico-titulo">{t("Histórico")}</h2>
            <Bloco
              id="vigia-acoes"
              titulo="Ações"
              vazio="Nenhuma ação registrada."
              ausente="Origem das ordens ausente; histórico: sem dado."
              linhas={dados.acoes}
              colunas={[
                { nome: "Quando", valor: (a) => dateTime(a.hora) },
                { nome: "Tarefa", valor: (a) => ou(a.tarefa) },
                { nome: "Motivos", valor: (a) => ou(a.motivos.length ? a.motivos.join("\n") : null) },
                { nome: "Resposta", valor: (a) => ou(a.resposta) },
                { nome: "Efeito", valor: (a) => ou(a.efeito) },
              ]}
            />
            <Bloco
              id="vigia-analises"
              titulo="Análises"
              vazio="Nenhuma análise registrada."
              ausente="Origem das chamadas ausente; histórico: sem dado."
              linhas={dados.analises}
              colunas={[
                { nome: "Quando", valor: (a) => dateTime(a.hora) },
                { nome: "Tarefa", valor: (a) => ou(a.tarefa) },
                { nome: "Modelo", valor: (a) => ou(modeloCurto(a.modelo)) },
                { nome: "Custo", numero: true, valor: (a) => (a.custo === null ? t(NO_DATA) : `≈ ${dolar(a.custo)}`) },
                { nome: "Motivo", valor: (a) => ou(a.motivo) },
                { nome: "Pediu ordem", valor: (a) => (a.necessario === null ? t(NO_DATA) : a.necessario ? tk("sim") : t("não")) },
              ]}
            />
            <Bloco
              id="vigia-licoes"
              titulo="Lições propostas"
              vazio="Nenhuma proposta de lição."
              ausente="Origem das propostas ausente; histórico: sem dado."
              linhas={dados.licoes}
              colunas={[
                { nome: "Causa", valor: (l) => l.causa },
                { nome: "Texto", valor: (l) => <Longo texto={l.texto} /> },
                { nome: "Situação", valor: () => <span className="vg-etiqueta">{t("proposta")}</span> },
              ]}
            />
            <Bloco
              id="vigia-parados"
              titulo="O que parou de cobrar"
              vazio="Nada parou de cobrar."
              ausente="Origem das paradas ausente; histórico: sem dado."
              linhas={dados.parados}
              colunas={[
                { nome: "Quando", valor: (p) => dateTime(p.hora) },
                { nome: "Tipo", valor: (p) => ou(p.tipo) },
                { nome: "Ajudas", numero: true, valor: (p) => (p.ajudas === null || p.de === null ? t(NO_DATA) : t("{n} de {total}", { n: int(p.ajudas), total: int(p.de) })) },
                ...(dados.parados?.some((p) => p.causa) ? [{ nome: "Causa" as const, valor: (p: NonNullable<Historico["parados"]>[number]) => ou(p.causa) }] : []),
              ]}
            />
          </section>
        </>
      )}
    </main>
  );
}
