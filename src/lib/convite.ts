// O convite de um ritual como arquivo de agenda (.ics, RFC 5545). Puro: sem DOM, sem relógio, sem idioma.
import type { Tipo } from "./rituais";

interface Convite {
  uid: string;
  titulo: string;
  /** AAAA-MM-DD */
  dia: string;
  /** minutos do dia em São Paulo */
  inicio: number;
  /** minutos */
  duracao: number;
  pauta: string;
  agora: Date;
}

const FUSO = "America/Sao_Paulo";

/** Escapa um texto para o .ics (barra, ponto e vírgula, vírgula e quebra) e remove caracteres de controle. */
const escapa = (s: string): string =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "")
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\n/g, "\\n");

/** Dobra em até 75 octetos UTF-8, sem partir caractere; a continuação começa por espaço, que conta nos 75. */
function dobra(linha: string): string {
  const codificador = new TextEncoder();
  let saida = "";
  let octetos = 0;
  for (const c of linha) {
    const n = codificador.encode(c).length;
    if (octetos + n > 75) {
      saida += "\r\n ";
      octetos = 1;
    }
    saida += c;
    octetos += n;
  }
  return saida;
}

/** Número com pelo menos dois dígitos. */
const dois = (n: number): string => String(n).padStart(2, "0");
/** Data e hora local do .ics (AAAAMMDDTHHMM00); `min` conta desde 00:00, e acima de 1439 não vira o dia. */
const local = (dia: string, min: number): string => `${dia.replace(/-/g, "")}T${dois(Math.floor(min / 60))}${dois(min % 60)}00`;

/** Gera o .ics de um ritual no horário de São Paulo, com CRLF e linhas dobradas; `inicio` e `duracao` em minutos. */
export function montaConvite(d: Convite): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//agent-observatory//convite//PT",
    "BEGIN:VTIMEZONE",
    `TZID:${FUSO}`,
    "BEGIN:STANDARD",
    // o Brasil não tem horário de verão desde 2019: sempre -03:00
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${escapa(d.uid)}`,
    `DTSTAMP:${d.agora.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;TZID=${FUSO}:${local(d.dia, d.inicio)}`,
    `DTEND;TZID=${FUSO}:${local(d.dia, d.inicio + d.duracao)}`,
    `SUMMARY:${escapa(d.titulo)}`,
    `DESCRIPTION:${escapa(d.pauta)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map((linha) => `${dobra(linha)}\r\n`)
    .join("");
}

/** Nome do arquivo do convite: tipo em minúsculas, dia e `.ics`. */
export const nomeDoConvite = (tipo: Tipo, dia: string): string => `${tipo.toLowerCase()}-${dia}.ics`;
