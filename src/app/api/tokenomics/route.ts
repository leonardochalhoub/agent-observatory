import { bucketKey, CHAVES_DE_PERIODO, periodRange } from "@/lib/period";
import { montaCamadas } from "@/server/camadas";
import { dashboard } from "@/server/dashboard";
import { comDonasFixas, lerDeclaracao } from "@/server/factories";
import { badRequest, now, reply } from "@/server/runtime";
import { montaContas } from "@/server/tokenomics";

const CAMADA = /^(tudo|f[a-z0-9]+(?:-[a-z0-9]+)*(?:\.fora)?|t\d+|a\d+)$/;
const FACTORY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Diz se o texto é um dia AAAA-MM-DD que existe no calendário. */
const diaValido = (dia: string) => /^\d{4}-\d{2}-\d{2}$/.test(dia)
  && Number.isFinite(Date.parse(dia)) && new Date(dia).toISOString().slice(0, 10) === dia;

/** Conta histórica por padrão. A aba pede as bases comparáveis na mesma transação de leitura. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (!q.has("recorte")) return reply((db) => montaContas(db, now()), request);
  const periodo = CHAVES_DE_PERIODO.find((p) => p === q.get("periodo"));
  const from = q.get("from") ?? "";
  const to = q.get("to") ?? "";
  const factory = q.get("factory") || undefined;
  const camada = q.get("camada") || undefined;
  const pagina = Number(q.get("pagina") ?? 1);
  if (!periodo || (periodo === "intervalo" && !(diaValido(from) && diaValido(to)))
      || (factory && !FACTORY.test(factory)) || (camada && !CAMADA.test(camada))
      || !Number.isSafeInteger(pagina) || pagina < 1) return badRequest();

  // a conta de donas vale para a resposta inteira: contas, camadas e topo
  return reply((db) => comDonasFixas(db, () => {
    db.raw.exec("BEGIN");
    try {
      const agora = now();
      const dados = montaContas(db, agora);
      const faixa = periodRange(periodo, agora, { from, to });
      const de = [bucketKey(faixa.from, "day"), dados.janela.de].sort()[1]!;
      const ate = [bucketKey(new Date(faixa.to.getTime() - 1), "day"), dados.janela.ate].sort()[0]!;
      const custom = { from: de, to: ate };
      const raiz = { periodo, de, ate, factory, agora, civil: true } as const;
      const camadasRaiz = de > ate ? null : montaCamadas(db, raiz) ?? null;
      const resposta = {
        ...dados,
        leitura: {
          de, ate, em: agora.toISOString(),
          topo: de > ate ? null : dashboard(db, "intervalo", agora, lerDeclaracao(), undefined, custom),
          camadasRaiz,
          camadas: de > ate ? null : camada || pagina > 1 ? montaCamadas(db, { ...raiz, camada, pagina }) ?? null : camadasRaiz,
        },
      };
      db.raw.exec("COMMIT");
      return resposta;
    } catch (erro) {
      db.raw.exec("ROLLBACK");
      throw erro;
    }
  }), request);
}
