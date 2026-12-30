import { CHAVES_DE_PERIODO } from "@/lib/period";
import { intervaloDoPedido, lerDeclaracao } from "@/server/factories";
import { BASE, type Pronta } from "@/server/prontas";
import { lerRecorte, sessoesDe } from "@/server/recorte";
import { badRequest, now, reply, runtime } from "@/server/runtime";
import { filtraLinhas, listTraces, paginaDeTraces, porFactoryDas, SORT_KEYS, tabelaDeTraces, type FiltroDaPagina, type TabelaDeTraces } from "@/server/traces";

// a última tabela lida: o JSON dela é lido uma vez, pela hora em que a conta começou
let lida: { em: number; tabela: TabelaDeTraces } | undefined;

/** Tabela de traces da resposta pronta; só relê o JSON quando a hora da conta muda. */
function tabelaDe({ em, corpo }: Pronta): TabelaDeTraces {
  if (lida?.em !== em) lida = { em, tabela: JSON.parse(corpo) as TabelaDeTraces };
  return lida.tabela;
}

// intervalo pede from e to (aaaa-mm-dd): sem eles, ou com dia que não existe, a resposta é 400

/** Valor da lista; undefined se ausente, null se fora dela (vira 400). */
function escolha<T extends string>(raw: string | null, valores: readonly T[]): T | undefined | null {
  if (raw === null) return undefined;
  return valores.find((v) => v === raw) ?? null;
}

/** Página da lista de traces com filtros, ordem, `limit` (1 a 200, padrão 30) e `offset`; 400 para parâmetro inválido. Usa a tabela pronta se houver. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const sort = escolha(params.get("sort"), SORT_KEYS);
  const dir = escolha(params.get("dir"), ["asc", "desc"] as const);
  const periodo = escolha(params.get("periodo"), CHAVES_DE_PERIODO);
  // tarefa só com dígitos é a do Orca (recorte, F26); com texto, o título da folha, como antes
  const tarefaRaw = params.get("tarefa");
  const tarefaDoOrca = tarefaRaw !== null && /^\d+$/.test(tarefaRaw) ? tarefaRaw : undefined;
  const tarefaTexto = (tarefaRaw !== null && tarefaDoOrca === undefined ? tarefaRaw : "").slice(0, 200) || undefined;
  const recorte = lerRecorte({ run: params.get("run"), tarefa: tarefaDoOrca, factory: params.get("factory") });
  const intervalo = periodo === "intervalo" ? intervaloDoPedido(params) : undefined;
  if (sort === null || dir === null || periodo === null || recorte === null || intervalo === null) return badRequest();
  const limitRaw = params.get("limit");
  if (limitRaw !== null && !(/^\d{1,3}$/.test(limitRaw) && Number(limitRaw) >= 1 && Number(limitRaw) <= 200)) return badRequest();
  const offsetRaw = params.get("offset") ?? "0";
  if (!/^\d{1,6}$/.test(offsetRaw)) return badRequest();
  const filtro: FiltroDaPagina = {
    papel: params.get("papel") || undefined,
    tarefa: tarefaTexto,
    projeto: params.get("projeto") || undefined,
    modelo: params.get("modelo") || undefined,
    estado: params.get("estado") || undefined,
    periodo,
    intervalo: intervalo ?? undefined,
    erro: params.get("erro") === "1",
    q: (params.get("q") ?? "").slice(0, 200),
    sort,
    dir,
    limit: Number(limitRaw ?? 30),
    offset: Number(offsetRaw),
  };
  // sem factory escolhida, a resposta leva quantas sessões filtradas cada uma tem
  const contaFactories = params.get("factory") === null;
  /** Corta a página da tabela; sem `factory` no endereço, junta `porFactory`, a contagem das sessões filtradas. */
  const pagina = (tabela: TabelaDeTraces, f: FiltroDaPagina) => {
    const agora = now();
    const resposta = paginaDeTraces(tabela, f, agora);
    return contaFactories ? { ...resposta, porFactory: porFactoryDas(filtraLinhas(tabela, f, agora), lerDeclaracao().declaradas) } : resposta;
  };
  // sem tabela pronta: a conta inteira; para contar por factory, a tabela vem com a factory de cada sessão
  /** Caminho sem tabela pronta: faz a conta lendo o banco. */
  const deAntes = () =>
    reply((db) => {
      const dentro = recorte === undefined ? undefined : sessoesDe(db, recorte);
      return contaFactories ? pagina(tabelaDeTraces(db, true), { ...filtro, dentro }) : listTraces(db, { ...filtro, dentro }, now());
    }, request);
  const { naHora } = runtime();
  if (!naHora) return deAntes();
  return naHora.pede(BASE + "/interno/traces").then((pronta) => {
    if (pronta.status !== 200) return deAntes();
    const daTabela: FiltroDaPagina = {
      ...filtro,
      // por execução, a árvore de sessões ainda vem do banco; tarefa e factory já estão na tabela
      dentro: recorte?.tipo === "run" ? sessoesDe(runtime().db, recorte) : undefined,
      tarefaNumero: recorte?.tipo === "tarefa" ? recorte.numero : undefined,
      factory: recorte?.tipo === "factory" ? recorte.id : undefined,
    };
    return Response.json(pagina(tabelaDe(pronta), daTabela), { headers: { "x-dados-de": new Date(pronta.em).toISOString() } });
  }, deAntes);
}
