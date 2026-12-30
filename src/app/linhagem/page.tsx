import { Linhagem } from "@/components/Linhagem";
import { openDb, type Db } from "@/server/db";
import { juntaEsquema, MAPA, type DadosLinhagem } from "@/server/linhagem";

// o esquema é lido a cada visita: a página não guarda cópia do banco
export const dynamic = "force-dynamic";

/** Só o esquema do banco: nomes das tabelas, colunas, tipo e chave. Nenhuma linha de tabela é lida, e o banco abre só para leitura. */
function lerEsquema(): { nome: string; colunas: { nome: string; tipo: string; pk: boolean }[] }[] | null {
  let db: Db;
  try {
    db = openDb(process.env.OBS_DB || "data/obs.db", { readOnly: true });
  } catch {
    return null;
  }
  try {
    const nomes = db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[];
    return nomes.map(({ name }) => ({
      nome: name,
      colunas: (db.raw.prepare(`PRAGMA table_info(${name})`).all() as { name: string; type: string; pk: number }[]).map((c) => ({ nome: c.name, tipo: c.type, pk: c.pk > 0 })),
    }));
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** Tela Linhagem: o mapa junto do esquema atual do banco; se o banco não abre ou não se lê, a tela recebe a falta de dados. */
export default function Page() {
  const esquema = lerEsquema();
  const dados: DadosLinhagem | null = esquema ? { tabelas: juntaEsquema(esquema, MAPA), relacoes: MAPA.relacoes, fontes: MAPA.fontes } : null;
  return (
    <main>
      <Linhagem dados={dados} />
    </main>
  );
}
