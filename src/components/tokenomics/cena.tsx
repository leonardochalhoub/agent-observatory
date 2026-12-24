// Bloco 1: a equipe (estimativa, tracejada) ao lado de uma pessoa e a factory (medido, cheio).
import { mediana, type Conta } from "@/lib/tokenomics";
import { horas, minutos, minutosDeHoras, numero, tk } from "../format";

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const horasCurtas = (h: number) => (h < 1 ? minutosDeHoras(h) : horas(h));

function Boneco({ x, y, escala, classe }: { x: number; y: number; escala: number; classe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`} className={classe}>
      <circle cx="0" cy="-19" r="8" />
      <path d="M-13 9Q-13-8 0-8T13 9Z" />
    </g>
  );
}

function Barra({ v, estimada }: { v: number | null | undefined; estimada: boolean }) {
  return (
    <>
      <rect x="20" y="204" width="320" height="16" rx="8" className="trilha" />
      {finito(v) && <rect x="20" y="204" width={Math.max(3, (320 * Math.min(v, 24)) / 24)} height="16" rx="8" className={estimada ? "cheia-est" : "cheia-med"} />}
    </>
  );
}

export function Cena({ c, escolhida }: { c: Conta; escolhida: boolean }) {
  const tm = c.tm;
  const um = escolhida ? c.um : null;
  const u = tm?.horasUteisDia[1];
  const rel = mediana(c.dias.map((x) => x.horasRelogio));
  const ag = mediana(c.dias.map((x) => x.horasAgente));
  const picos = c.dias.map((x) => x.pico).filter(finito);
  const pico = picos.length ? Math.max(...picos) : null;
  const qa = um ? um.agentes : pico;
  const n = finito(qa) ? Math.min(qa, 20) : 0;
  const semRegistro = um !== null && !finito(um.relogioMin) && !finito(um.horasAgente);
  const diaTipico = rel !== null && ag !== null ? tk("Dia típico: {rel} de relógio, {ag} de agente", { rel: horasCurtas(rel), ag: horasCurtas(ag) }) : tk("sem dado");
  const linhaDaTarefa = um && !semRegistro ? tk("{rel} de relógio, {ag} de agente", { rel: minutos(um.relogioMin), ag: minutosDeHoras(um.horasAgente) }) : tk("Não há registro de tempo desta tarefa.");
  const agentes = um
    ? finito(qa)
      ? tk(qa === 1 ? "{n} agente trabalhou nesta tarefa" : "{n} agentes trabalharam nesta tarefa", { n: numero(qa) })
      : semRegistro
        ? tk("o trabalho desta tarefa")
        : tk("quantos agentes: sem registro")
    : n
      ? tk(pico === 1 ? "até {n} agente ao mesmo tempo" : "até {n} agentes ao mesmo tempo", { n: numero(pico) })
      : tk("sem dado");
  const colunas = tm ? Math.min(tm.pessoas, tm.pessoas > 10 ? 10 : 4) : 1;
  return (
    <div className="cena">
      <svg viewBox="0 0 360 270" role="img" aria-label={tk("Estimativa: uma equipe de {n} pessoas, {m} delas construindo, cerca de {u} horas úteis por dia.", { n: numero(tm?.pessoas), m: numero(tm?.constroem), u: numero(u) })}>
        <defs>
          <pattern id="h1p" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" className="hachura" />
          </pattern>
        </defs>
        <text x="20" y="28" fontSize="18" fontWeight="600">{tk("Uma equipe de {n} pessoas", { n: numero(tm?.pessoas) })}</text>
        <text className="mu" x="20" y="48" fontSize="13">{tk("{n} constroem (preenchidas)", { n: numero(tm?.constroem) })}</text>
        {tm &&
          Array.from({ length: tm.pessoas }, (_, i) => (
            <Boneco key={i} x={20 + (320 / colunas) * (i % colunas) + 160 / colunas} y={104 + Math.floor(i / colunas) * (tm.pessoas > 10 ? 40 : 52)} escala={tm.pessoas > 10 ? 0.8 : 1.1} classe={i < tm.constroem ? "gente constroi" : "gente"} />
          ))}
        <Barra v={u} estimada />
        <text x="20" y="240" fontSize="13">{finito(u) ? tk("{u} horas úteis em um dia de 24", { u: numero(u, u % 1 ? 1 : 0) }) : tk("sem dado")}</text>
        <text x="20" y="260" fontSize="13" fontWeight="600" className="t-equipe">{tk("Estimativa (tracejado)")}</text>
      </svg>
      <svg viewBox="0 0 360 270" role="img" aria-label={tk("Medido: uma pessoa e a factory. {texto}", { texto: um ? linhaDaTarefa : diaTipico })}>
        <text x="20" y="28" fontSize="18" fontWeight="600">{tk("1 pessoa e a factory")}</text>
        <text className="mu" x="20" y="48" fontSize="13">{agentes}</text>
        {Array.from({ length: n }, (_, i) => {
          const x = 136 + (i % 5) * 42;
          const y = 76 + Math.floor(i / 5) * 30;
          return (
            <g key={i}>
              <path d={`M68 120L${x} ${y + 10}`} className="fio" />
              <rect x={x} y={y} width="26" height="20" rx="5" className="robo" />
              <circle cx={x + 9} cy={y + 9} r="2.4" className="olho" />
              <circle cx={x + 18} cy={y + 9} r="2.4" className="olho" />
            </g>
          );
        })}
        <Boneco x={46} y={126} escala={1.5} classe="eu" />
        <text x="46" y="158" fontSize="13" textAnchor="middle">{tk("você")}</text>
        <Barra v={um ? (finito(um.relogioMin) ? um.relogioMin / 60 : null) : rel} estimada={false} />
        <text x="20" y="240" fontSize="13">{um ? linhaDaTarefa : diaTipico}</text>
        {!semRegistro && <text x="20" y="260" fontSize="13" fontWeight="600" className="t-factory">{tk("Medido nos registros (cheio)")}</text>}
      </svg>
    </div>
  );
}
