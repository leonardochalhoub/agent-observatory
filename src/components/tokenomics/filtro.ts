// O recorte da aba: o que a pessoa escolheu, como vai para o endereço e como volta dele.
import { periodo, type ContasJson } from "@/lib/tokenomics";

export type Periodo = "tudo" | "7" | "3" | "outro";
/** `de` e `ate` só valem com o período "outro"; nos demais saem da janela de agora. */
export type Escolha = { p: Periodo; de: string; ate: string; f: string; t: string | null };

export const INICIO: Escolha = { p: "tudo", de: "", ate: "", f: "", t: null };

export const chaveDaTarefa = (x: { n: number; factory: string }) => `${x.n}|${x.factory}`;

export function datasDe(e: Escolha, janela: ContasJson["janela"]): { de: string; ate: string } {
  return e.p === "outro" ? { de: e.de, ate: e.ate } : periodo(e.p, janela);
}

/** Factories que têm tarefa ou hora registrada: as que o filtro oferece. */
export const comDado = (dados: ContasJson) =>
  dados.factories.filter((f) => dados.tarefas.some((x) => x.factory === f.id) || dados.dias.some((x) => x.factory === f.id && ((x.horasAgente ?? 0) > 0 || (x.horasRelogio ?? 0) > 0)));

const dataBoa = (s: string | null): s is string => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Entrada ruim é ignorada: sobra o que se entende. */
export function doEndereco(busca: string, dados: ContasJson): Escolha {
  const q = new URLSearchParams(busca);
  const [de, ate, f, t] = [q.get("de"), q.get("ate"), q.get("factory"), q.get("tarefa")];
  const e: Escolha = { ...INICIO };
  if (t && dados.tarefas.some((x) => chaveDaTarefa(x) === t)) e.t = t;
  else if (f && comDado(dados).some((x) => x.id === f)) e.f = f;
  if (dataBoa(de) || dataBoa(ate)) {
    const a = dataBoa(de) ? de : dados.janela.de;
    const b = dataBoa(ate) ? ate : dados.janela.ate;
    if (a <= b) Object.assign(e, { p: "outro", de: a, ate: b });
  }
  return e;
}

export function paraEndereco(e: Escolha, janela: ContasJson["janela"]): string {
  const q = new URLSearchParams();
  if (e.p !== "tudo") {
    const { de, ate } = datasDe(e, janela);
    q.set("de", de);
    q.set("ate", ate);
  }
  if (e.f) q.set("factory", e.f);
  if (e.t) q.set("tarefa", e.t);
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}
