"use client";
import { Capped } from "./Capped";
import { Estado } from "./Estado";
import { useBusca, useLive } from "./data";
import { dateTime } from "./format";

type Report = { files: number; linesRead: number; ignored: number; lastAt: string | null; issues: { path: string; line: number; reason: string }[] };

export function Ingest() {
  const { data, falhou, tentar } = useBusca<Report>("/api/ingest", useLive());
  return (
    <main className="page">
      <h1>Ingestão</h1>
      {!data && (falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />)}
      {data && (
        <>
          <dl className="fields wide">
            <div>
              <dt>Arquivos lidos</dt>
              <dd>{data.files}</dd>
            </div>
            <div>
              <dt>Linhas lidas</dt>
              <dd>{data.linesRead}</dd>
            </div>
            <div>
              <dt>Linhas ignoradas</dt>
              <dd>{data.ignored}</dd>
            </div>
            <div>
              <dt>Última leitura</dt>
              <dd>{dateTime(data.lastAt)}</dd>
            </div>
          </dl>
          <h2>Problemas</h2>
          <Capped
            items={data.issues}
            render={(list) => (
              <ul className="events">
                {list.map((i) => (
                  <li key={`${i.path}:${i.line}`}>
                    <code>{`${i.path}:${i.line}`}</code> {i.reason}
                  </li>
                ))}
              </ul>
            )}
          />
          {!data.issues.length && <p>Nenhuma linha ignorada.</p>}
        </>
      )}
    </main>
  );
}
