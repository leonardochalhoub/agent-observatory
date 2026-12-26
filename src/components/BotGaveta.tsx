"use client";
// A gaveta de um bot: só o que /api/bots já traz.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { contagem, dataCurta, int, modeloCurto, NO_DATA, porcento, usd } from "./format";
import { somaFerramentas } from "@/lib/bots-tela";
import { t, type Chave } from "@/lib/idioma";
import { estadoDaTarefa } from "@/lib/tarefa";
import type { LinhaDoBot } from "@/server/bots";

/** Soma das cinco categorias; sem nenhuma, `null`, nunca 0. */
const totalDeTokens = (tokens: LinhaDoBot["proprio"]["tokens"]) => {
  const com = tokens ? Object.values(tokens).filter((v) => v !== null) : [];
  return com.length ? com.reduce((a, b) => a + b, 0) : null;
};

const Barra = ({ parte }: { parte: number }) => (
  <span className="bots-barra" aria-hidden="true">
    <i style={{ width: `${parte * 100}%` }} />
  </span>
);

function Bloco({ nome, titulo, vazio, children }: { nome: string; titulo: Chave; vazio: boolean; children: ReactNode }) {
  return (
    <section data-bloco={nome}>
      <h3>{t(titulo)}</h3>
      {vazio ? <p>{t(NO_DATA)}</p> : children}
    </section>
  );
}

export function BotGaveta({ linha, aoFechar }: { linha: LinhaDoBot; aoFechar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = dialogo.current!;
    if (!d.open) d.showModal();
  }, []);

  const { proprio, modelos, onde, ferramentas, tarefas } = linha;
  const custoTotal = modelos.reduce((soma, m) => soma + (m.nanoUsd ?? 0), 0);
  const como = somaFerramentas(ferramentas);
  const maior = como[0]?.chamadas ?? 0;
  const situacoes = new Map<string, LinhaDoBot["tarefas"]>();
  for (const tarefa of tarefas) {
    const { texto } = estadoDaTarefa(tarefa.estado);
    situacoes.set(texto, [...(situacoes.get(texto) ?? []), tarefa]);
  }
  const numeros: [string, Chave, string][] = [
    ["sessoes", "Sessões", proprio.sessoes === 0 && proprio.chamadasModelo === 0 ? t(NO_DATA) : int(proprio.sessoes)],
    ["tokens", "Tokens", int(totalDeTokens(proprio.tokens))],
    ["custo", "Custo ≈ US$", usd(proprio.nanoUsd, proprio.semPreco)],
    ["ultima", "Última vez", dataCurta(linha.ultimaVez)],
  ];

  return (
    <dialog ref={dialogo} className="bots-gaveta" aria-labelledby={id} onClose={aoFechar}>
      <header>
        <h2 id={id}>{linha.nome}</h2>
        <button type="button" className="bots-fecha" aria-label={t("Fechar")} onClick={() => dialogo.current!.close()}>
          <span aria-hidden="true">✕</span>
        </button>
      </header>
      <dl>
        {numeros.map(([chave, rotulo, valor]) => (
          <div key={chave} data-numero={chave}>
            <dt>{t(rotulo)}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <Bloco nome="modelos" titulo="Por modelo" vazio={!modelos.length}>
        <ul>
          {modelos.map((m) => {
            const parte = m.nanoUsd !== null && custoTotal > 0 ? m.nanoUsd / custoTotal : null;
            return (
              <li key={m.modelo ?? ""}>
                <b>{modeloCurto(m.modelo) ?? t(NO_DATA)}</b>
                <span className="bots-detalhes">
                  <span>
                    {t("Tokens")} {int(totalDeTokens(m.tokens))}
                  </span>
                  <span>{usd(m.nanoUsd, m.semPreco)}</span>
                  {parte !== null && <span>{parte > 0 && parte < 0.005 ? t("menos de 1%") : porcento(Math.round(parte * 100))}</span>}
                </span>
                {parte !== null && <Barra parte={parte} />}
              </li>
            );
          })}
        </ul>
      </Bloco>
      <Bloco nome="onde" titulo="Onde" vazio={!onde.length}>
        <ul>
          {onde.map((o) => (
            <li key={o.projeto}>
              <b>{o.projeto}</b>
              <span className="bots-detalhes">
                <span>{contagem(o.agentes, "{n} agente", "{n} agentes")}</span>
                {o.inferidos > 0 && <span>{contagem(o.inferidos, "{n} deduzido", "{n} deduzidos")}</span>}
              </span>
            </li>
          ))}
        </ul>
      </Bloco>
      <Bloco nome="como" titulo="Como" vazio={!como.length}>
        <ul>
          {como.map((f) => (
            <li key={f.nome}>
              <b>{f.nome}</b> <span className="bots-num">{int(f.chamadas)}</span>
              <Barra parte={maior > 0 ? f.chamadas / maior : 0} />
            </li>
          ))}
        </ul>
      </Bloco>
      <Bloco nome="tarefas" titulo="Tarefas" vazio={!tarefas.length}>
        {[...situacoes].map(([texto, lista]) => (
          <div key={texto} data-estado={lista[0]!.estado ?? "desconhecido"}>
            <h4>
              {t(texto as Chave)} {int(lista.length)}
            </h4>
            <ul>
              {lista.map((tarefa) => (
                <li key={tarefa.numero}>
                  <a href={`/tarefas/${tarefa.numero}`}>
                    {tarefa.numero} · {tarefa.titulo}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Bloco>
    </dialog>
  );
}
