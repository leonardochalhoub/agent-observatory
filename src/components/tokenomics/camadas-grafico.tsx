// Gráfico no tempo do bloco "O que entra e o que sai": dois painéis, o que entrou e o que saiu, no mesmo eixo de tempo e a partir
// de zero na mesma escala. Em Hoje, uma barra por hora (texto, não botão); nos outros períodos, uma barra por dia, que leva a página a ele.
// Cada barra tem o número em texto (aria-label), então o gráfico também se lê sem ver; a barra focada ou sob o mouse o escreve na tela.
import { useState } from "react";
import type { Balde } from "@/server/camadas-tempo";
import { int, tk } from "../format";

interface Props {
  buckets: Balde[];
  /** Hoje: as barras são horas */
  hora: boolean;
  /** leva a página ao intervalo de um dia (`de` e `ate` com a mesma data) */
  irPara: (ini: string, fim: string) => void;
}

const rotuloDeDia = (chave: string) => `${chave.slice(8, 10)}/${chave.slice(5, 7)}`;
const rotuloDeHora = (chave: string) => `${chave.slice(11, 13)}h`;
const altura = (v: number, max: number) => `${(v / max) * 100}%`;

export function CamadasGrafico({ buckets, hora, irPara }: Props) {
  // a mesma escala para os dois painéis, do zero ao maior balde de qualquer um
  const max = Math.max(1, ...buckets.flatMap((b) => [b.entra, b.sai]));
  const paineis = ["entrou", "saiu"] as const;
  // guarda a chave, não o texto: o valor mostrado acompanha a leitura nova
  const [foco, setFoco] = useState<string | null>(null);
  const [mouse, setMouse] = useState<string | null>(null);
  const textoDe = (b: Balde) => tk("{dia}: entrou {entrou}, saiu {saiu}, {n} chamadas", { dia: hora ? rotuloDeHora(b.chave) : rotuloDeDia(b.chave), entrou: int(b.entra), saiu: int(b.sai), n: b.chamadas });
  const visto = buckets.find((b) => b.chave === (mouse ?? foco));
  const eventos = (chave: string) => ({
    onFocus: () => setFoco(chave),
    onBlur: () => setFoco(null),
    onMouseEnter: () => setMouse(chave),
    onMouseLeave: () => setMouse(null),
  });
  return (
    <div className="camadas-grafico">
      {/* aria-hidden: o leitor de tela já ouve o mesmo texto no aria-label da barra */}
      <p className="camadas-grafico-valor" data-testid="barra-valor" aria-hidden="true">{visto ? textoDe(visto) : ""}</p>
      {paineis.map((nome) => {
        const titulo = tk(nome === "entrou" ? "Entrou no período" : "Saiu no período");
        return (
          <div key={nome} className="camadas-grafico-painel" data-grafico={nome} role="group" aria-label={titulo}>
            <p className="camadas-grafico-titulo">
              {titulo} <span className="camadas-selo">{tk(hora ? "Por hora" : "Por dia")}</span>
            </p>
            <div className="camadas-grafico-barras">
              {buckets.map((b) => {
                const valor = nome === "entrou" ? b.entra : b.sai;
                const rotulo = hora ? rotuloDeHora(b.chave) : rotuloDeDia(b.chave);
                const texto = textoDe(b);
                const estilo = { height: altura(valor, max) };
                return (
                  <div key={b.chave} className="camadas-grafico-coluna">
                    {hora ? (
                      <span data-hora={b.chave} role="img" tabIndex={0} aria-label={texto} title={texto} className={`camadas-grafico-barra camadas-grafico-barra-${nome}`} style={estilo} {...eventos(b.chave)} />
                    ) : (
                      <button
                        {...eventos(b.chave)}
                        type="button"
                        data-dia={b.chave}
                        aria-label={texto}
                        title={texto}
                        className={`camadas-grafico-barra camadas-grafico-barra-${nome}`}
                        style={estilo}
                        onClick={() => irPara(b.chave, b.chave)}
                      />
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
