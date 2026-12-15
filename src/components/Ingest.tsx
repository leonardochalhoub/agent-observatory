"use client";
import type { ReactNode } from "react";
import { Estado } from "./Estado";
import { useBusca, useLive } from "./data";
import { dateTime } from "./format";

type Issue = { path: string; line: number; reason: string };
type Report = { files: number; linesRead: number; ignored: number; lastAt: string | null; issues: Issue[] };

// a mesma regra do Capped (30 linhas à vista, o resto recolhido); aqui a tabela não cabe dentro do Capped, que repete o render
const VISIVEIS = 30;

/** Um cartão de indicador: o título é o rótulo; o `dt` fica só para leitores de tela e para o `dl > div > dd` que os testes leem. */
function Kpi({ id, titulo, valor }: { id: string; titulo: string; valor: ReactNode }) {
  return (
    <article className="card kpi" data-testid={id}>
      <h3>{titulo}</h3>
      <dl className="fields">
        <div>
          <dt className="sr-only">{titulo}</dt>
          <dd>{valor}</dd>
        </div>
      </dl>
    </article>
  );
}

const linha = (i: Issue) => (
  <tr key={`${i.path}:${i.line}`}>
    <td>
      <code>{i.path}</code>
    </td>
    <td>{i.line}</td>
    <td>{i.reason}</td>
  </tr>
);

export function Ingest() {
  const { data, falhou, tentar } = useBusca<Report>("/api/ingest", useLive());
  return (
    <main className="page">
      <h1>Ingestão</h1>
      {!data && (falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />)}
      {data && (
        <>
          <section className="kpis" data-testid="ingest-kpis" aria-label="Indicadores">
            <Kpi id="kpi-arquivos" titulo="Arquivos lidos" valor={data.files} />
            <Kpi id="kpi-linhas" titulo="Linhas lidas" valor={data.linesRead} />
            <Kpi id="kpi-ignoradas" titulo="Linhas ignoradas" valor={data.ignored} />
            <Kpi id="kpi-ultima" titulo="Última leitura" valor={dateTime(data.lastAt)} />
          </section>
          <section className="card" data-testid="ingest-problemas">
            <h2>Problemas</h2>
            {data.issues.length ? (
              <>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Arquivo</th>
                        <th>Linha</th>
                        <th>Motivo</th>
                      </tr>
                    </thead>
                    <tbody>{data.issues.slice(0, VISIVEIS).map(linha)}</tbody>
                  </table>
                </div>
                {data.issues.length > VISIVEIS && (
                  <details>
                    <summary>Mais {data.issues.length - VISIVEIS} itens</summary>
                    {/* sem cabeçalho de novo: a tabela de cima já diz as colunas; a legenda fica para leitores de tela */}
                    <div className="scroll">
                      <table>
                        <caption className="sr-only">Mais problemas, nas mesmas colunas: arquivo, linha e motivo</caption>
                        <tbody>{data.issues.slice(VISIVEIS).map(linha)}</tbody>
                      </table>
                    </div>
                  </details>
                )}
              </>
            ) : (
              <Estado tipo="vazio" texto="✓ Nenhuma linha ignorada" />
            )}
          </section>
        </>
      )}
    </main>
  );
}
