// F60 horas-da-factory: as horas de uma factory e a troca das marcas dos README. Puro: não lê arquivo nem relógio.
import type { Idioma } from "../lib/idioma";
import type { Db } from "./db";
import { type DeclaradaFactory, factoryDasExecucoes } from "./factories";
import { trabalhoDeAgente } from "./tokenomics";

const MS_POR_HORA = 3_600_000;

/**
 * Horas de trabalho de agente da factory `id`: a mesma conta de `trabalhoDeAgente` (tokenomics.ts), sem recorte de período.
 * As esperas de mais de 10 min sem sinal ficam de fora. Arredondado a 2 casas; sem nada, 0.
 */
export function horasDaFactory(db: Db, id: string, declaradas: DeclaradaFactory[]): number {
  const todo = { from: new Date(0), to: new Date(8.64e15) };
  const ms = trabalhoDeAgente(db, todo, factoryDasExecucoes(db, declaradas))[id] ?? 0;
  return Math.round((ms / MS_POR_HORA) * 100) / 100;
}

const NOMES = ["horas", "versao", "data"] as const;

/** As horas com duas casas no formato do idioma. */
function formataHoras(horas: number, idioma: Idioma): string {
  // pt e es usam o mesmo formato; toLocaleString("es") não põe ponto em número de 4 algarismos
  return horas.toLocaleString(idioma === "en" ? "en-US" : "pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: "always",
  });
}

/** A data `AAAA-MM-DD` no formato do idioma; fora do formato, lança. */
function formataData(data: string, idioma: Idioma): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error(`data fora do formato AAAA-MM-DD: ${data}`);
  if (idioma === "en") return data;
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Troca o miolo de uma marca `<!-- nome -->…<!-- /nome -->`. Falta, repetida ou invertida: erro com o nome. */
function trocaUma(texto: string, nome: string, novo: string): string {
  const abre = `<!-- ${nome} -->`;
  const fecha = `<!-- /${nome} -->`;
  const i = texto.indexOf(abre);
  const j = texto.indexOf(fecha);
  const abertas = texto.split(abre).length - 1;
  const fechadas = texto.split(fecha).length - 1;
  if (abertas !== 1 || fechadas !== 1 || j < i) throw new Error(`marca ${nome}: falta, está repetida ou invertida`);
  return texto.slice(0, i + abre.length) + novo + texto.slice(j);
}

/** Troca as três marcas (horas, versao, data) pelo idioma do README. O resto do texto fica igual. */
export function trocaMarcas(texto: string, valores: { horas: number; versao: string; data: string }, idioma: Idioma): string {
  const novos = {
    horas: formataHoras(valores.horas, idioma),
    versao: valores.versao,
    data: formataData(valores.data, idioma),
  };
  let saida = texto;
  for (const nome of NOMES) saida = trocaUma(saida, nome, novos[nome]);
  return saida;
}
