// A lista "As últimas chamadas" do bloco "Cada centavo tem dono" (folha centavo-cliques): as chamadas da fatia aberta, até o
// corte do gasto (só chamada que já está no total). Atualiza a cada 10 s; a lista anterior fica até a nova chegar.
import { useEffect, useState } from "react";
import { localAtual } from "@/lib/idioma";
import { useBatida, useBusca } from "../data";
import { int, tk } from "../format";

/** Uma chamada da rota `/api/tokenomics/chamadas`. `id`, `modelo` e `trace` não entram na tela. */
interface Chamada {
  id: number;
  em: string;
  papel: string;
  quem: string | null;
  modelo: string | null;
  nano: number | null;
  trace: number;
}

interface Resposta {
  chamadas: Chamada[];
  olhadas: number;
  parcial: boolean;
}

interface Props {
  de: string;
  ate: string;
  factory: string | null;
  /** o corte de `gastos`; `null` = sem gasto medido, e a lista não pede nada */
  corte: string | null;
  /** a fatia aberta: [lado], [lado, papel] ou [lado, papel, especialidade] ("" = sem especialidade) */
  caminho: string[];
}

/** O preço com quatro casas ("US$ 0,0500"); abaixo de um décimo de milésimo, as casas que faltam ("US$ 0,00022"). */
function precoDe(nano: number): string {
  const v = nano / 1e9;
  const loc = localAtual();
  const texto =
    v >= 0.0001 || v === 0
      ? v.toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 4 })
      : Number(v.toPrecision(2)).toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 20 });
  return `US$ ${texto}`;
}

/** A hora de São Paulo da chamada (a tela é desse fuso, como o resto da aba). */
const horaDe = (em: string, loc: string) => new Intl.DateTimeFormat(loc, { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(em));

export function ListaDeChamadas({ de, ate, factory, corte, caminho }: Props) {
  const [quantas, setQuantas] = useState<5 | 10>(5);
  const [lado, papel, quem] = caminho;
  const filtro = new URLSearchParams({ de, ate, quantas: String(quantas) });
  if (factory !== null) filtro.set("factory", factory);
  if (lado !== undefined) filtro.set("lado", lado);
  if (papel !== undefined) filtro.set("papel", papel);
  if (quem !== undefined) filtro.set("quem", quem);
  const url = corte === null ? null : `/api/tokenomics/chamadas?${filtro.toString()}&corte=${encodeURIComponent(corte)}`;
  // a lista anterior segue na tela enquanto a nova chega (a instância é trocada a cada fatia, então nunca mostra outra)
  const busca = useBusca<Resposta>(url, useBatida(10_000), { trocando: true });
  const dados = busca.data;

  // as chamadas que chegaram na última atualização da mesma pergunta (mesmo filtro e mesma quantidade)
  const [novas, setNovas] = useState<number[]>([]);
  const [vistas, setVistas] = useState<{ filtro: string; ids: number[] } | null>(null);
  const chaveDoFiltro = filtro.toString();
  useEffect(() => {
    if (!dados) return;
    const ids = dados.chamadas.map((c) => c.id);
    const antes = vistas !== null && vistas.filtro === chaveDoFiltro ? vistas.ids : null;
    // a atualização trouxe a mesma lista: a marca segue; ela só muda quando chega chamada que não estava antes
    if (antes !== null && ids.length === antes.length && ids.every((id, i) => id === antes[i])) return;
    const chegaram = antes === null ? [] : ids.filter((id) => !antes.includes(id));
    if (antes === null || chegaram.length > 0) setNovas(chegaram);
    setVistas({ filtro: chaveDoFiltro, ids });
  }, [dados]);

  const loc = localAtual();
  return (
    <div className="centavo-lista">
      {corte === null ? (
        <p>{tk("Nenhuma chamada nesta fatia.")}</p>
      ) : dados ? (
        <>
          <div className="centavo-chamadas-cab" aria-hidden="true">
            <span>{tk("Hora")}</span>
            <span>{tk("Especialidade")}</span>
            <span className="num">{tk("Preço")}</span>
          </div>
          <ol className="centavo-chamadas">
            {dados.chamadas.map((c) => (
              <li key={c.id} data-chamada data-nova={novas.includes(c.id) ? "1" : undefined} className="centavo-chamada">
                <time className="centavo-hora" dateTime={c.em}>
                  {horaDe(c.em, loc)}
                </time>
                <span className="centavo-quem">{c.quem ?? tk("sem especialidade")}</span>
                <span className="centavo-preco num">{c.nano === null ? tk("sem preço") : precoDe(c.nano)}</span>
              </li>
            ))}
          </ol>
          {dados.chamadas.length === 0 && <p>{tk("Nenhuma chamada nesta fatia.")}</p>}
          {dados.parcial && <p className="leg">{tk("Só as últimas {n} chamadas foram olhadas; as mais antigas não entram aqui.", { n: int(dados.olhadas) })}</p>}
        </>
      ) : busca.falhou ? (
        <div className="centavo-falha" role="alert">
          <p>{tk("Não deu para ler as chamadas agora.")}</p>
          <button type="button" onClick={busca.tentar}>
            {tk("Tentar de novo")}
          </button>
        </div>
      ) : (
        <ol className="centavo-chamadas" aria-busy="true" />
      )}
      {corte !== null && (
        <button type="button" data-mais onClick={() => setQuantas(quantas === 5 ? 10 : 5)}>
          {quantas === 5 ? tk("Ver 10") : tk("Ver 5")}
        </button>
      )}
    </div>
  );
}
