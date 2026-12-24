"use client";
import type { ReactNode } from "react";
import { t } from "@/lib/idioma";
import { Estado } from "./Estado";
import { useBusca, useLive } from "./data";
import { dateTime, int } from "./format";
import { useIdioma } from "./Idioma";

type Issue = { path: string; line: number; reason: string };
type Conversas = { tarefas: number; comentarios: number; faltam: number };
type Report = { files: number; linesRead: number; ignored: number; lastAt: string | null; issues: Issue[]; conversas: Conversas };

/** "1 comentário" ou "1.102 comentários", com o número no padrão do idioma de agora. */
const comentarios = (n: number) => (n === 1 ? t("1 comentário") : t("{n} comentários", { n: int(n) }));
/** "1 tarefa" ou "251 tarefas", com o número no padrão do idioma de agora. */
const tarefas = (n: number) => (n === 1 ? t("1 tarefa") : t("{n} tarefas", { n: int(n) }));

// a mesma regra do Capped (30 linhas à vista, o resto recolhido); aqui a tabela não cabe dentro do Capped, que repete o render
const VISIVEIS = 30;

/** Um cartão de indicador: o título é o rótulo; o `dt` fica só para leitores de tela e para o `dl > div > dd` que os testes leem. Com valor 0 e `zero`, o número vai em muted e a frase explica no corpo e no `title`. */
function Kpi({ id, titulo, valor, zero }: { id: string; titulo: string; valor: ReactNode; zero?: string }) {
  const explica = valor === 0 && zero !== undefined;
  return (
    <article className="card kpi" data-testid={id} title={explica ? zero : undefined}>
      <h3>{titulo}</h3>
      <dl className="fields">
        <div>
          <dt className="sr-only">{titulo}</dt>
          <dd className={explica ? "zero" : undefined}>{valor}</dd>
        </div>
      </dl>
      {explica && <p className="muted">{zero}</p>}
    </article>
  );
}

/** Caminho curto: diretório sem o prefixo do projeto Claude Code e com as palavras da esquerda cortadas até 28 caracteres; arquivo com nome longo vira "…" + 6 últimos + extensão. O completo fica no `title`. */
function curto(caminho: string): string {
  const partes = caminho.split("/");
  const arquivo = partes[partes.length - 1] ?? "";
  let dir = partes.length > 1 ? (partes[partes.length - 2] ?? "") : "";
  dir = dir.replace(/^-home-[^-]+-/, "");
  if (dir.length > 28) {
    const palavras = dir.split("-");
    while (palavras.length > 1 && palavras.join("-").length > 28) palavras.shift();
    dir = palavras.join("-");
  }
  const ponto = arquivo.lastIndexOf(".");
  const base = ponto > 0 ? arquivo.slice(0, ponto) : arquivo;
  const nome = base.length > 12 ? `…${base.slice(-6)}${ponto > 0 ? arquivo.slice(ponto) : ""}` : arquivo;
  return dir ? `${dir}/${nome}` : nome;
}

const linha = (i: Issue) => (
  <tr key={`${i.path}:${i.line}`}>
    <td>
      <code title={i.path}>{curto(i.path)}</code>
    </td>
    <td>{i.line}</td>
    <td>{i.reason}</td>
  </tr>
);

export function Ingest() {
  const { data, falhou, tentar } = useBusca<Report>("/api/ingest", useLive());
  // a língua vem do cookie: a página precisa ser lida de novo quando ela troca
  useIdioma();
  return (
    <main className="page">
      <h1>Ingestão</h1>
      {!data && (falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />)}
      {data && (
        <>
          <section className="kpis" data-testid="ingest-kpis" aria-label="Indicadores">
            <Kpi id="kpi-arquivos" titulo="Arquivos lidos (no total)" valor={data.files} zero="Nada encontrado" />
            <Kpi id="kpi-linhas" titulo="Linhas lidas (nesta leitura)" valor={data.linesRead} zero="Nada novo desde a última leitura" />
            <Kpi id="kpi-ignoradas" titulo="Linhas ignoradas (no total)" valor={data.ignored} zero="Nenhuma com problema" />
            <Kpi id="kpi-ultima" titulo="Última leitura (nesta leitura)" valor={dateTime(data.lastAt)} />
          </section>
          {data.conversas.tarefas > 0 && (
            <section className="card" data-testid="ingest-conversas">
              <h2>{t("Conversas das tarefas")}</h2>
              <p>{t("{comentarios} em {tarefas} do Orca.", { comentarios: comentarios(data.conversas.comentarios), tarefas: tarefas(data.conversas.tarefas) })}</p>
              {data.conversas.faltam > 0 && (
                <p className="muted">{t("Lendo agora: {n} de {total}.", { n: int(data.conversas.tarefas - data.conversas.faltam), total: tarefas(data.conversas.tarefas) })}</p>
              )}
            </section>
          )}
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
              <Estado tipo="vazio" texto="✓ Nenhum problema na última leitura" />
            )}
          </section>
        </>
      )}
    </main>
  );
}
