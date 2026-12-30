// Bloco 4: quanta autonomia. A régua dos cinco níveis, o da factory marcado e a regra ao lado.
import type { Conta } from "@/lib/tokenomics";
import { numero, tk, type ChaveTk } from "../format";
import { Ref, type Janela } from "./saiu";

const NIVEIS: readonly [number, ChaveTk, ChaveTk][] = [
  [5, "Você observa", "Vai do pedido à entrega sem parar."],
  [4, "Você aprova", "O agente só para no que é arriscado ou combinado."],
  [3, "Você é consultado", "O agente faz e pergunta a você."],
  [2, "Vocês fazem juntos", "Você e o agente dividem o trabalho."],
  [1, "Você faz", "O agente só obedece."],
];

/** Bloco "Quanta autonomia": o nível (1 a 5) da tarefa ou da factory, "sem dado" se não há, e a régua com as tarefas de cada nível; `abre` mostra a fonte. */
export function Autonomia({ c, abre }: { c: Conta; abre: (j: Janela) => void }) {
  const total = c.nvs.length;
  const um = c.um !== null;
  const nivel = um ? (c.nvs[0] ?? null) : c.nivelF;
  const nome = NIVEIS.find(([n]) => n === nivel)?.[1];
  const frase = um ? "Esta tarefa ficou no nível {n}: {nome}." : c.soManut ? "Estas tarefas estão no nível {n}: {nome}." : "A factory está no nível {n}: {nome}.";
  return (
    <div className="dois">
      <div>
        <h2>{tk("Quanta autonomia")}</h2>
        <p className="abre">{nome ? tk(frase, { n: String(nivel), nome: tk(nome) }) : <b>{tk("sem dado")}</b>}</p>
        <p>
          <b>{tk("A regra.")}</b> {tk("Tarefa sem parada é nível 5. Com 1 ou 2 paradas, nível 4. Com 3 ou mais, nível 3. O nível da factory é o mais alto em que ficam 8 de cada 10 tarefas, contando as que estão acima.")}
        </p>
        <p className="leg">
          {tk("“Parada” é cada vez que o agente precisou esperar por você. Os 5 níveis vêm de Feng, McDonald e Zhang (2025)")}
          <Ref n="A" abre={abre} />. {tk("O corte por número de paradas é nosso.")}
        </p>
      </div>
      <ol className="regua" reversed>
        {NIVEIS.map(([n, titulo, descricao]) => {
          const q = c.nvs.filter((v) => v === n).length;
          const aqui = n === nivel;
          return (
            <li key={n} className={aqui ? "aqui" : undefined} aria-current={aqui ? "true" : undefined}>
              <span className="n">{n}</span>
              <span>
                <b>{tk(titulo)}</b>
                {aqui && ` ${tk("← aqui")}`}
                <br />
                <small>{tk(descricao)}</small>
                <span className="trilho">{q > 0 && <i style={{ width: `${(100 * q) / total}%` }} />}</span>
              </span>
              <span>{um || !total ? "" : q ? tk(q === 1 ? "{n} tarefa" : "{n} tarefas", { n: numero(q) }) : tk("nenhuma")}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
