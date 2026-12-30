import { dataEmDiasUteis } from "@/lib/tokenomics";
import { diaInteiro, numero, numeroAte, tk } from "../format";

/** "n dias úteis", no singular ou no plural. */
export function diasUteis(dias: number) {
  if (dias === 1) return tk("{n} dia útil", { n: numero(dias, 1) });
  return tk("{n} dias úteis", { n: numero(dias) });
}

/** Meses em texto; menos de 0,1 tem frase própria, e sem número é "sem dado". */
export function meses(valor: number | null | undefined, casas: number) {
  if (valor == null || !Number.isFinite(valor)) return tk("sem dado");
  if (valor < 0.1) return tk("menos de 0,1 mês");
  if (Number(valor.toFixed(casas)) === 1) return tk("{m} mês", { m: numero(valor, casas) });
  return tk("{m} meses", { m: numero(valor, casas) });
}

/** Início e fim previstos; sem dia de trabalho, nada. */
export function DatasEquipe({ de, dias }: { de: string; dias: number }) {
  if (dias <= 0) return null;
  /** A data do n-ésimo dia útil. */
  const data = (n: number) => diaInteiro(dataEmDiasUteis(de, n));
  return <p className="eq-datas">{tk("Início {inicio} · Fim {fim}", { inicio: data(1), fim: data(dias) })}</p>;
}

/** Meses pagos vezes o custo mensal. */
export function MesesPagos({ total, custo }: { total: number; custo: string }) {
  const n = numeroAte(total, 2);
  const rotulo = total === 1 ? "{n} mês pago × custo mensal de {custo}" : "{n} meses pagos × custo mensal de {custo}";
  return <p className="leg">{tk(rotulo, { n, custo })}</p>;
}
