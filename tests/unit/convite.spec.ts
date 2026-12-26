// Folha convite-em-arquivo (R-6, A-4): o texto do arquivo de agenda (.ics, RFC 5545), montado por uma função pura.
// Testes do supervisor, commitados antes do bind. Dados inventados ("Loja Aurora").
import { expect, test } from "vitest";
import { montaConvite, nomeDoConvite } from "../../src/lib/convite";

const base = {
  uid: "Planning.2026-12-14.loja-aurora@agent-observatory",
  titulo: "Planning",
  dia: "2026-12-14",
  inicio: 600,
  duracao: 120,
  pauta: "Objetivo da sprint:\n• vitrine",
  agora: new Date("2026-12-22T15:00:00-03:00"),
};
const bytes = (s: string) => new TextEncoder().encode(s).length;
/** Desfaz a dobra (CRLF + espaço) e separa as linhas lógicas. */
const logicas = (ics: string) => ics.replace(/\r\n[ \t]/g, "").split("\r\n").filter(Boolean);
const valor = (ics: string, nome: string) => logicas(ics).filter((l) => l.startsWith(`${nome}:`) || l.startsWith(`${nome};`));

test("C-1 B-1 um calendário com um evento, no fuso de São Paulo, com dia, hora, UID e DTSTAMP", () => {
  const ics = montaConvite(base);
  expect(logicas(ics)).toEqual([
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//agent-observatory//convite//PT",
    "BEGIN:VTIMEZONE",
    "TZID:America/Sao_Paulo",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    "UID:Planning.2026-12-14.loja-aurora@agent-observatory",
    "DTSTAMP:20261222T180000Z",
    "DTSTART;TZID=America/Sao_Paulo:20261214T100000",
    "DTEND;TZID=America/Sao_Paulo:20261214T120000",
    "SUMMARY:Planning",
    "DESCRIPTION:Objetivo da sprint:\\n• vitrine",
    "END:VEVENT",
    "END:VCALENDAR",
  ]);
  // toda quebra é CRLF, inclusive a última
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
});

test("C-2 B-2 escapa barra invertida, ponto e vírgula, vírgula e quebra de linha; tira caractere de controle", () => {
  const ics = montaConvite({ ...base, titulo: "Demo; fase 2, parte 1 \\ fim", pauta: "a\r\nb\rc\nd;e,f\\n\u0000\u0007g\th" });
  expect(valor(ics, "SUMMARY")).toEqual(["SUMMARY:Demo\\; fase 2\\, parte 1 \\\\ fim"]);
  expect(valor(ics, "DESCRIPTION")).toEqual(["DESCRIPTION:a\\nb\\nc\\nd\\;e\\,f\\\\ng\th"]);
});

test("C-3 B-3 nenhuma linha passa de 75 octetos, a dobra não parte um caractere e nada se perde", () => {
  const pauta = `${"ação da Loja Aurora • ".repeat(20)}${"🛒".repeat(50)}${"x".repeat(200)}`;
  for (const prefixo of ["", "a", "ab", "abc"]) {
    const ics = montaConvite({ ...base, pauta: prefixo + pauta });
    for (const linha of ics.split("\r\n")) {
      expect(bytes(linha), linha).toBeLessThanOrEqual(75);
      // meio par substituto: o caractere foi partido pela dobra
      expect(linha).not.toMatch(/\p{Cs}/u);
    }
    expect(valor(ics, "DESCRIPTION")).toEqual([`DESCRIPTION:${prefixo}${pauta}`]);
  }
});

test("C-4 B-1 o fim soma a duração aos minutos do dia; o contato e o convidado não existem no arquivo", () => {
  const ics = montaConvite({ ...base, dia: "2026-12-24", inicio: 1035, duracao: 45 });
  expect(logicas(ics)).toContain("DTSTART;TZID=America/Sao_Paulo:20261224T171500");
  expect(logicas(ics)).toContain("DTEND;TZID=America/Sao_Paulo:20261224T180000");
  expect(ics).not.toMatch(/ATTENDEE|ORGANIZER|METHOD|mailto:/i);
});

test("C-5 B-4 o nome do arquivo tem o tipo e o dia, sem o título", () => {
  expect(nomeDoConvite("Planning", "2026-12-14")).toBe("planning-2026-12-14.ics");
  expect(nomeDoConvite("Retrospectiva", "2026-12-24")).toBe("retrospectiva-2026-12-24.ics");
});
