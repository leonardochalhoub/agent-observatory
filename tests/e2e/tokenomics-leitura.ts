// O servidor real sempre manda `leitura` junto de `/api/tokenomics?recorte=1` (o topo e as camadas que a página mostra).
// Aqui ela é montada para as respostas inventadas, a partir dos mesmos mocks do teste: `/api/tokenomics/camadas` e
// `/api/dashboard` são pedidos de dentro da página, então valem as rotas que o teste registrou (sem rota, o servidor de teste).
import type { Page, Route } from "@playwright/test";
import { bucketKey, periodRange, type PeriodKey } from "../../src/lib/period";

interface Resposta {
  janela: { de: string; ate: string; geradoEm?: string };
  leitura?: unknown;
}

/** Página fechada ou recarregada no meio: o pedido já não tem quem o espere. */
const semPagina = (erro: unknown): null => {
  if (/context was destroyed|closed|Test ended|Failed to fetch|ECONNREFUSED/i.test(String(erro))) return null;
  throw erro;
};

async function comLeitura(page: Page, endereco: string, dados: Resposta): Promise<unknown> {
  const q = new URL(endereco).searchParams;
  if (!q.has("recorte") || dados.leitura) return dados;
  const periodo = q.get("periodo") as PeriodKey;
  const agora = new Date(dados.janela.geradoEm ?? `${dados.janela.ate}T12:00:00Z`);
  const faixa = periodRange(periodo, agora, { from: q.get("from") ?? "", to: q.get("to") ?? "" });
  const de = [bucketKey(faixa.from, "day"), dados.janela.de].sort()[1]!;
  const ate = [bucketKey(new Date(faixa.to.getTime() - 1), "day"), dados.janela.ate].sort()[0]!;

  const busca = (url: string) => page.evaluate(async (u) => {
    const r = await fetch(u);
    return r.ok ? ((await r.json()) as unknown) : null;
  }, url).catch(semPagina);
  const datas: Record<string, string> = periodo === "intervalo" ? { from: q.get("from")!, to: q.get("to")! } : {};
  const factory = q.get("factory");
  const camadas = (camada: string, pagina: string | null) => busca(`/api/tokenomics/camadas?${new URLSearchParams({
    periodo, camada, ...(pagina ? { pagina } : {}), ...datas, ...(factory ? { factory } : {}),
  })}`);
  // o servidor real manda o resumo inteiro (`origens`, `porFactory`); mock de resumo mais antigo completa com o do servidor de teste
  const resumo = `/api/dashboard?${new URLSearchParams({ periodo, ...datas })}`;
  const falso = (await busca(resumo)) as Record<string, unknown> | null;
  const topo = falso && !falso.origens
    ? { ...((await page.request.get(new URL(resumo, endereco).href).then((r) => r.json()).catch(semPagina)) as object | null), ...falso }
    : falso;
  // (um resumo que o teste faz falhar continua `null`)
  const raiz = factory ? `f${factory}` : "tudo";
  const camadasRaiz = await camadas(raiz, null);
  const pedida = q.get("camada") ?? raiz;
  return {
    ...dados,
    leitura: {
      de, ate, em: agora.toISOString(),
      topo,
      camadasRaiz,
      camadas: pedida === raiz && !q.get("pagina") ? camadasRaiz : await camadas(pedida, q.get("pagina")),
    },
  };
}

/** Como `page.route` em `/api/tokenomics`: o `fulfill` do teste ganha a `leitura` que o servidor real mandaria. */
export function rotaTokenomics(page: Page, responde: (r: Pick<Route, "request" | "fulfill" | "continue">) => unknown): Promise<unknown> {
  return page.route(/\/api\/tokenomics(\?.*)?$/, async (route) => {
    await responde({
      request: () => route.request(),
      continue: (o) => route.continue(o),
      fulfill: async (o) => {
        if (!o?.json) return route.fulfill(o);
        const json = await comLeitura(page, route.request().url(), o.json as Resposta).catch(semPagina);
        if (json !== null) await route.fulfill({ ...o, json });
      },
    });
  });
}
