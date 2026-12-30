// Gráfico no tempo do bloco "O que entra e o que sai": dois painéis, o que entrou e o que saiu, no mesmo eixo de tempo e a partir
// de zero em escalas independentes. Em Hoje, uma barra por hora (texto, não botão); nos outros períodos, uma barra por dia, que leva a página a ele.
// Cada barra tem o número em texto (aria-label), então o gráfico também se lê sem ver; a barra focada ou sob o mouse o escreve na tela.
import { useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { Balde } from "@/server/camadas-tempo";
import { int, tk } from "../format";

interface Props {
  buckets: Balde[];
  /** Hoje: as barras são horas */
  hora: boolean;
  /** leva a página ao intervalo de um dia (`de` e `ate` com a mesma data) */
  irPara: (ini: string, fim: string) => void;
}

/** "dd/mm" da chave de um dia. */
const rotuloDeDia = (chave: string) => `${chave.slice(8, 10)}/${chave.slice(5, 7)}`;
/** "HHh" da chave de uma hora. */
const rotuloDeHora = (chave: string) => `${chave.slice(11, 13)}h`;
/** O valor como porcentagem do máximo, para a altura da barra. */
const altura = (v: number, max: number) => `${(v / max) * 100}%`;

const PAINEIS = ["entrou", "saiu"] as const;
const PARTES = [
  ["nova", "Entrada nova"],
  ["gravada", "Entrada gravada no cache"],
  ["relida", "Entrada lida do cache"],
] as const;

type Ponto = { painel: typeof PAINEIS[number]; chave: string };

/** Diz se o balde traz as três partes da entrada. */
const detalhado = (b: Balde): b is Balde & Required<Pick<Balde, typeof PARTES[number][0]>> =>
  PARTES.every(([parte]) => b[parte] !== undefined);

/** O que entrou e o que saiu por dia ou por hora, cada painel na sua escala. Sem balde com chamada o total é "sem dado"; o clique num dia leva a ele. */
export function CamadasGrafico({ buckets, hora, irPara }: Props) {
  // A saída é muito menor que a entrada: na escala comum o painel dela parecia vazio.
  const maxEntrada = Math.max(0, ...buckets.map((b) => b.entra));
  const maxSaida = Math.max(0, ...buckets.map((b) => b.sai));
  const [foco, setFoco] = useState<Ponto | null>(null);
  const [mouse, setMouse] = useState<Ponto | null>(null);
  const [toque, setToque] = useState<Ponto | null>(null);
  const ativo = mouse ?? foco;
  const visto = buckets.find((b) => b.chave === ativo?.chave);
  const mostraChave = buckets.some(detalhado);
  /** A leitura de um balde: entrada, saída, chamadas e, se houver, as partes da entrada. */
  const textoDe = (b: Balde) => {
    const total = tk("{dia}: entrou {entrou}, saiu {saiu}, {n} chamadas", {
      dia: hora ? rotuloDeHora(b.chave) : rotuloDeDia(b.chave), entrou: int(b.entra), saiu: int(b.sai), n: b.chamadas,
    });
    const partes = detalhado(b) ? PARTES.map(([parte, rotulo]) => `${tk(rotulo)}: ${int(b[parte])}`) : [];
    return [total, ...partes].join(" · ");
  };

  return (
    <div className="camadas-grafico">
      {PAINEIS.map((nome) => {
        const titulo = tk(nome === "entrou" ? "Entrou no período" : "Saiu no período");
        const max = Math.max(1, nome === "entrou" ? maxEntrada : maxSaida);
        // total zero é medida; sem balde com chamada não há medida
        const soma = buckets.some((b) => b.chamadas > 0) ? buckets.reduce((s, b) => s + (nome === "entrou" ? b.entra : b.sai), 0) : null;
        return (
          <div key={nome} className="camadas-grafico-painel" data-grafico={nome} role="group" aria-label={titulo}>
            <p className="camadas-grafico-titulo">
              {titulo} <span className="camadas-selo">{tk(hora ? "Por hora" : "Por dia")}</span>
              {" · "}<b className="num" data-testid="grafico-total">{soma === null ? tk("Total: sem dado") : tk("Total: {n} tokens", { n: int(soma) })}</b>
              {nome === "saiu" && <span> · {tk("Escala própria: de 0 a {max} tokens", { max: int(maxSaida) })}</span>}
            </p>
            <div className="camadas-grafico-leitura">
              {/* O mesmo valor é lido no nome acessível do ponto. */}
              {visto && ativo?.painel === nome && (
                <p className="camadas-grafico-valor" data-testid="barra-valor" aria-hidden="true">{textoDe(visto)}</p>
              )}
            </div>
            {nome === "entrou" && mostraChave && (
              <ul className="camadas-grafico-chave" aria-label={tk("Partes da entrada")}>
                {PARTES.map(([parte, rotulo]) => <li key={parte}><i data-parte={parte} aria-hidden="true" />{tk(rotulo)}</li>)}
              </ul>
            )}
            <div className="camadas-grafico-barras">
              {buckets.map((b) => {
                const valor = nome === "entrou" ? b.entra : b.sai;
                const rotulo = hora ? rotuloDeHora(b.chave) : rotuloDeDia(b.chave);
                const ponto = { painel: nome, chave: b.chave };
                const alvo = {
                  className: "camadas-grafico-alvo",
                  "aria-label": textoDe(b),
                  onFocus: /** O foco do teclado mostra o valor do ponto. */ () => { setMouse(null); setFoco(ponto); },
                  onBlur: /** Sair do ponto esconde o valor do foco e o do toque. */ () => { setFoco(null); setToque(null); },
                  onPointerEnter: /** O mouse em cima mostra o valor. */ (ev: ReactPointerEvent) => { if (ev.pointerType === "mouse") setMouse(ponto); },
                  onPointerLeave: /** O mouse fora esconde o valor. */ (ev: ReactPointerEvent) => { if (ev.pointerType === "mouse") setMouse(null); },
                  onKeyDown: /** Esc fecha o valor mostrado. */ (ev: KeyboardEvent<HTMLElement>) => {
                    if (ev.key === "Escape") {
                      setMouse(null);
                      ev.currentTarget.blur();
                    }
                  },
                };
                const barra = (
                  <span aria-hidden="true" className={`camadas-grafico-barra camadas-grafico-barra-${nome}`} style={{ height: altura(valor, max) }}>
                    {nome === "entrou" && valor > 0 && detalhado(b) && PARTES.map(([parte]) => (
                      <i key={parte} data-parte={parte} style={{ height: altura(b[parte], valor) }} />
                    ))}
                  </span>
                );
                return (
                  <div key={b.chave} className="camadas-grafico-coluna">
                    {hora ? (
                      <span {...alvo} data-hora={b.chave} role="img" tabIndex={0} onClick={(ev) => ev.currentTarget.focus()}>
                        {barra}
                      </span>
                    ) : (
                      <button
                        {...alvo}
                        type="button"
                        data-dia={b.chave}
                        onClick={(ev) => {
                          const porToque = ev.nativeEvent instanceof PointerEvent && ev.nativeEvent.pointerType === "touch";
                          if (porToque && (toque?.chave !== ponto.chave || toque.painel !== ponto.painel)) {
                            ev.currentTarget.focus();
                            setMouse(null);
                            setFoco(ponto);
                            setToque(ponto);
                            return;
                          }
                          ev.currentTarget.blur();
                          setMouse(null);
                          irPara(b.chave, b.chave);
                        }}
                      >
                        {barra}
                      </button>
                    )}
                    <span className="camadas-grafico-rotulo" aria-hidden="true">{rotulo}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
