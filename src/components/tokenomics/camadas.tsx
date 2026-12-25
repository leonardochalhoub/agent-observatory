// Bloco "O que entra e o que sai" (T-20261222-camadas-primeiro): tokens por factory e por tarefa, com clique ou Enter para descer e Esc para subir.
// A conta está em `server/camadas.ts`; aqui só se escreve. A resposta de outro nível nunca aparece: a busca troca de URL e descarta a antiga.
import { useEffect, useRef, useState } from "react";
import type { Camadas, Linha } from "@/server/camadas";
import { useBatida, useBusca } from "../data";
import { dolar, int, traduzTk, tk } from "../format";

/** Quantas linhas aparecem antes de "Ver todas (n)". */
const LIMITE = 8;
/** Foco na primeira linha do nível que chegou (quando a pessoa desce). */
const PRIMEIRA = "primeira";

interface Props {
  periodo: string;
  /** só vale com `periodo` = intervalo */
  de: string;
  ate: string;
  /** a factory escolhida na página (corta tudo, como o FinOps); `null` sem factory */
  factory: string | null;
  /** o nível do endereço (`tudo` ou `f<id>`); `null` sem parâmetro */
  camada: string | null;
  /** grava o nível no endereço (sem mexer em `factory` nem em `tarefa`) */
  mudaCamada: (camada: string) => void;
}

/** Tokens que entraram: novos, gravados no cache e relidos. */
const entrou = (l: Pick<Linha, "nova" | "gravada" | "relida">) => (l.nova ?? 0) + (l.gravada ?? 0) + (l.relida ?? 0);
/** Tokens do total: entrou mais o que saiu. */
const total = (l: Pick<Linha, "nova" | "gravada" | "relida" | "sai">) => entrou(l) + (l.sai ?? 0);

export function CamadasEntraSai({ periodo, de, ate, factory, camada, mudaCamada }: Props) {
  // sem `camada`, uma factory escolhida abre no nível dela; senão, tudo
  const nivelPedido = camada ?? (factory ? `f${factory}` : "tudo");
  const descendo = nivelPedido.startsWith("f");
  const params = new URLSearchParams({ periodo, camada: nivelPedido });
  if (periodo === "intervalo") {
    params.set("from", de);
    params.set("to", ate);
  }
  if (factory) params.set("factory", factory);
  const busca = useBusca<Camadas>(`/api/tokenomics/camadas?${params.toString()}`, useBatida(10_000));
  // a resposta só serve se for do nível que está no endereço (a busca troca de URL e não guarda a antiga)
  const dados = busca.data;

  // "Ver todas" vale só para o nível em que foi pedido; voltar de nível não o fecha sem querer
  const [todasDe, setTodasDe] = useState<string | null>(null);
  const todas = todasDe === nivelPedido;
  // o nível de onde a pessoa desceu (id e posição na lista), para devolver o foco a ele ao subir
  const origem = useRef<{ id: string; posicao: number } | null>(null);
  // linha a focar quando a resposta do nível novo chega
  const foco = useRef<string | null>(null);
  useEffect(() => {
    const alvo = foco.current;
    if (alvo === null || dados === null) return;
    foco.current = null;
    const id = alvo === PRIMEIRA ? dados.linhas[0]?.id : alvo;
    if (id !== undefined) document.querySelector<HTMLElement>(`#camadas [data-linha="${CSS.escape(String(id))}"]`)?.focus();
  }, [dados]);

  const desce = (id: number | string, posicao: number) => {
    origem.current = { id: String(id), posicao };
    foco.current = PRIMEIRA;
    mudaCamada(`f${id}`);
  };
  const sobe = () => {
    // a origem pode estar depois da oitava linha: abre a lista toda, senão a linha não existe para receber o foco
    if ((origem.current?.posicao ?? 0) >= LIMITE) setTodasDe("tudo");
    foco.current = origem.current?.id ?? PRIMEIRA;
    mudaCamada("tudo");
  };

  return (
    <section id="camadas" className="camadas" aria-labelledby="camadas-h" onKeyDown={(e) => { if (e.key === "Escape" && descendo) sobe(); }}>
      <h2 id="camadas-h">{tk("O que entra e o que sai")}</h2>
      <p>{tk("Token é o pedaço de texto que o modelo lê ou escreve, e é por ele que se cobra. Ele relê o contexto a cada passo: por isso lê muito mais do que escreve.")}</p>
      <ul className="camadas-legenda" aria-label={tk("Entrou")}>
        <li><span className="camadas-sw camadas-sw-novo" aria-hidden="true" />{tk("novo")}</li>
        <li><span className="camadas-sw camadas-sw-gravado" aria-hidden="true" />{tk("gravado no cache")}</li>
        <li><span className="camadas-sw camadas-sw-relido" aria-hidden="true" />{tk("relido do cache")}</li>
        <li><span className="camadas-sw camadas-sw-saiu" aria-hidden="true" />{tk("Saiu")}</li>
      </ul>

      {dados === null ? (
        busca.falhou ? (
          <div className="camadas-corpo">
            <p role="alert">{tk("Não foi possível carregar os dados.")}</p>
            <button type="button" onClick={busca.tentar}>{tk("Tentar de novo")}</button>
          </div>
        ) : (
          <div className="camadas-corpo" data-carregando="true">
            <p role="status">{tk("Carregando")}</p>
          </div>
        )
      ) : (
        <Corpo dados={dados} todas={todas} setTodas={(v) => setTodasDe(v ? nivelPedido : null)} desce={desce} sobe={sobe} />
      )}
    </section>
  );
}

function Corpo({ dados, todas, setTodas, desce, sobe }: { dados: Camadas; todas: boolean; setTodas: (v: boolean) => void; desce: (id: number | string, posicao: number) => void; sobe: () => void }) {
  const { nivel, caminho, linhas } = dados;
  const visiveis = todas ? linhas : linhas.slice(0, LIMITE);
  // o eixo comum começa no zero e vai até a maior linha que entrou; o que saiu tem a própria faixa
  const eixo = Math.max(1, ...linhas.map(entrou));
  const eixoSaiu = Math.max(1, ...linhas.map((l) => l.sai ?? 0));
  const pct = (v: number, m: number) => `${(v / m) * 100}%`;
  const ehTarefa = nivel === "factory";

  return (
    <div className="camadas-corpo">
      <nav aria-label={tk("Onde você está")} className="camadas-caminho">
        <ol>
          {caminho.map((c, i) => {
            const ultimo = i === caminho.length - 1;
            return (
              <li key={`${c.nivel}-${c.id}`}>
                {ultimo ? (
                  <span aria-current="page">{traduzTk(c.nome)}</span>
                ) : (
                  <button type="button" onClick={sobe}>{traduzTk(c.nome)}</button>
                )}
              </li>
            );
          })}
        </ol>
        {ehTarefa && (
          <button type="button" className="camadas-voltar" onClick={sobe}>{tk("‹ Voltar")}</button>
        )}
      </nav>

      <ul className="camadas-lista" aria-label={ehTarefa ? tk("Tarefa") : tk("Factory")}>
        {visiveis.map((l, posicao) => {
          const soma = total(l);
          const nano = l.nanoUsd;
          return (
            <li key={String(l.id)} className="camadas-item">
              <button
                type="button"
                className="camadas-linha"
                data-linha={String(l.id)}
                onClick={() => { if (!ehTarefa) desce(l.id, posicao); }}
              >
                <span className="camadas-nome">{traduzTk(l.nome)}</span>
                <span className="camadas-total num" title={`${int(soma)} ${tk("tokens")}`}>{int(soma)}</span>
                <span className="camadas-trilha">
                  <span data-barra="entrou" className="camadas-barra" style={{ width: pct(entrou(l), eixo) }}>
                    <span className="camadas-seg camadas-seg-novo" style={{ flexGrow: l.nova ?? 0 }} />
                    <span className="camadas-seg camadas-seg-gravado" style={{ flexGrow: l.gravada ?? 0 }} />
                    <span className="camadas-seg camadas-seg-relido" style={{ flexGrow: l.relida ?? 0 }} />
                  </span>
                </span>
                <span className="camadas-trilha camadas-trilha-fina">
                  <span data-barra="saiu" className="camadas-barra camadas-barra-saiu" style={{ width: (l.sai ?? 0) > 0 ? `max(3px, ${pct(l.sai ?? 0, eixo)})` : "0%" }} />
                </span>
                <span className="camadas-meta">
                  <span>{tk("Entrou")} <b className="num">{int(entrou(l))}</b></span>
                  <span>{tk("Saiu")} <b className="num">{int(l.sai)}</b></span>
                  <span>{tk("Chamadas")} <b className="num">{int(l.chamadas)}</b></span>
                  <span>{tk("Ferramentas")} <b className="num">{int(l.ferramentas)}</b></span>
                  <span>
                    {tk("Custo de tabela")}{" "}
                    <b className="num">{nano === null ? tk("custo não calculado: falta o preço deste modelo") : dolar(nano / 1e9)}</b>
                  </span>
                  {l.semPreco > 0 && <span className="camadas-parcial">{tk("parcial")}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {!todas && linhas.length > LIMITE && (
        <button type="button" className="camadas-mais" onClick={() => setTodas(true)}>
          {tk("Ver todas ({n})", { n: linhas.length })}
        </button>
      )}

      <div className="camadas-faixa" data-faixa="saiu" role="group" aria-labelledby="camadas-faixa-h">
        <p id="camadas-faixa-h">
          <span className="camadas-selo">{tk("outra escala")}</span> {tk("Só o que sai, em escala própria")}
        </p>
        {visiveis.map((l) => (
          <div key={String(l.id)} className="camadas-faixa-linha">
            <span className="camadas-nome">{traduzTk(l.nome)}</span>
            <span className="num">{int(l.sai)}</span>
            <span className="camadas-trilha camadas-trilha-fina">
              <span className="camadas-barra camadas-barra-saiu" style={{ width: (l.sai ?? 0) > 0 ? `max(3px, ${pct(l.sai ?? 0, eixoSaiu)})` : "0%" }} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
