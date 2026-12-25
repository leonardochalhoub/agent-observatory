// Bloco "Cada centavo tem dono", logo depois de "O que saiu": o primeiro nível do gasto, em centavos, do período e da factory da página.
// A conta está em `lib/gastos.ts`; aqui só se escreve. Sem gastos na resposta, diz "sem dado" (nunca zero).
import { centavosDe, especialidadeDe, parteDeN, resumo, todoCentavo, type Gastos } from "@/lib/gastos";
import { dolar, int, porcento, tk } from "../format";

const CENTAVO = 10_000_000;
/** As linhas do primeiro nível, na ordem da tela. `papel` vai no `data-papel` e na cor da fatia. */
const LINHAS = [
  { papel: "supervisor", nome: "Supervisores" },
  { papel: "worker", nome: "Workers" },
  { papel: "juiz", nome: "Juízes" },
  { papel: "agente", nome: "Outros agentes" },
  { papel: "bot", nome: "Conversas com os bots" },
  { papel: "avulso", nome: "Agentes sem factory" },
] as const;

interface Props {
  dados: { gastos?: Gastos };
  de: string;
  ate: string;
  factory: string | null;
}

export function Centavo({ dados, de, ate, factory }: Props) {
  const g = dados.gastos;
  if (!g)
    return (
      <section id="centavo" className="centavo" aria-labelledby="centavo-h">
        <h2 id="centavo-h">{tk("Cada centavo tem dono")}</h2>
        <p>{tk("sem dado")}</p>
      </section>
    );

  const r = resumo(g, { de, ate, factory });
  // em dois passos: dentro das factories contra fora delas (no total); depois, os papéis de cada lado contra os centavos do lado
  const [cDentro = 0, cFora = 0] = centavosDe([r.dentro, r.bots + r.avulsos], r.total);
  const [cSup = 0, cWork = 0, cJuiz = 0, cAgente = 0] = centavosDe([r.porPapel.supervisor, r.porPapel.worker, r.porPapel.juiz, r.porPapel.agente], cDentro * CENTAVO);
  const [cBots = 0, cAvulsos = 0] = centavosDe([r.bots, r.avulsos], cFora * CENTAVO);
  const cTotal = cDentro + cFora;
  const porLinha: Record<string, number> = { supervisor: cSup, worker: cWork, juiz: cJuiz, agente: cAgente, bot: cBots, avulso: cAvulsos };
  // zero não entra na lista: "US$ 0,00" aqui seria zero inventado
  const linhas = LINHAS.map((l) => ({ ...l, c: porLinha[l.papel] ?? 0 })).filter((l) => l.c > 0);

  const N = parteDeN(r);
  const esp = especialidadeDe(r);
  const frase =
    r.dentro === 0
      ? tk(factory === null ? "Nenhum gasto dentro das factories neste período." : "Nenhum gasto dentro dela neste período.")
      : todoCentavo(r)
        ? tk(factory === null ? "Cada centavo gasto dentro das factories foi para eles." : "Cada centavo gasto dentro dela foi para eles.")
        : tk(factory === null ? "De cada dólar gasto dentro das factories, {n} centavos vão para eles." : "De cada dólar gasto dentro dela, {n} centavos vão para eles.", { n: N ?? 0 });

  return (
    <section id="centavo" className="centavo" aria-labelledby="centavo-h">
      <h2 id="centavo-h">{tk("Cada centavo tem dono")}</h2>
      <p>{tk("O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas.")}</p>
      <p>{frase}</p>
      {factory !== null && <p className="leg">{tk("As conversas com os bots não são de nenhuma factory.")}</p>}
      {cTotal > 0 && (
        <p className="centavo-total">
          {tk("Total")} <strong data-total>{dolar(cTotal / 100)}</strong>
        </p>
      )}
      <div className="centavo-trilha" aria-hidden="true">
        {linhas.map((l) => (
          <span key={l.papel} className={`centavo-fatia centavo-${l.papel}`} style={{ width: `${(l.c / cTotal) * 100}%` }} />
        ))}
      </div>
      <ul className="centavo-linhas" aria-labelledby="centavo-h">
        {linhas.map((l) => (
          <li key={l.papel} data-papel={l.papel} className="centavo-linha">
            <span className="centavo-nome">{tk(l.nome)}</span>
            <span className="num">{dolar(l.c / 100)}</span>
            <span className="num">{porcento((l.c / cTotal) * 100)}</span>
          </li>
        ))}
      </ul>
      {r.chamadas > 0 && (
        <p>
          {r.semPreco === 0
            ? tk("{n} chamadas ao modelo, nenhuma sem preço", { n: int(r.chamadas) })
            : tk("{n} chamadas ao modelo, {sem} sem preço", { n: int(r.chamadas), sem: int(r.semPreco) })}
        </p>
      )}
      {esp !== null && <p>{tk("{p} do que eles gastaram tinha especialidade declarada", { p: porcento(esp) })}</p>}
      <p>{tk("ainda medindo")}</p>
      {r.linhas.length === 0 && <p>{tk("até uma chamada aparecer aqui")}</p>}
      <p className="leg">{tk("Preço de tabela da API: o que estas chamadas custariam pela API. Não é cobrança.")}</p>
    </section>
  );
}
