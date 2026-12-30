"use client";
// Tokenomics, folha tokenomics-apresentacao (tarefa 293, parte 5): o botão da barra que baixa a apresentação.
// A entrada é o que a aba já calculou (calc, contaDaEquipe, dados e fabricas); nada aqui recalcula a conta.
import { useRef, useState } from "react";
import { equipeDoConfig } from "@/lib/equipe";
import { geraApresentacao, nomeDoArquivo, tr, type EntradaApresentacao, type Orientacao, type Tokens } from "@/lib/apresentacao";
import { IDIOMAS } from "@/lib/idioma";
import { calc, contaDaEquipe, custoFactory, soma, type Cambio, type Conta, type ContasJson, type TokenomicsConfig } from "@/lib/tokenomics";
import { diaCurto, tk } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { RECORTE } from "@/components/tokenomics/cena";
import type { CenaFactory, Escolha } from "@/components/tokenomics/filtro";
import { diasEntre, duasContas, minutosDoDia } from "@/components/tokenomics/horas24-conta";
import { resumo, type Gastos } from "@/lib/gastos";
import "./apresentacao.css";

type Props = {
  c: Conta;
  dados: ContasJson & { cambio?: Cambio; gastos?: Gastos };
  cena: CenaFactory[];
  cfg: TokenomicsConfig;
  e: Escolha;
  de: string;
  ate: string;
};

/** As cores da aba nos dois temas: o probe oculto com a classe `tk` lê os `--tk-*` com o tema da raiz (o seletor depende dela). */
function lerTokens(): { claro: Tokens; escuro: Tokens } {
  const raiz = document.documentElement;
  const antes = raiz.getAttribute("data-theme");
  /** Põe o tema dado na raiz da página e devolve as cores `--tk-*` dele, lidas de um elemento oculto que é removido em seguida. */
  const ler = (tema: "light" | "dark"): Tokens => {
    raiz.setAttribute("data-theme", tema);
    const probe = document.createElement("div");
    probe.className = "tk";
    probe.setAttribute("aria-hidden", "true");
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    document.body.appendChild(probe);
    const estilo = getComputedStyle(probe);
    /** Valor, sem espaços nas pontas, da cor `--tk-<nome>`; texto vazio se não definida. */
    const v = (nome: string) => estilo.getPropertyValue(`--tk-${nome}`).trim();
    const cores: Tokens = { paper: v("paper"), card: v("card"), ink: v("ink"), muted: v("muted"), team: v("team"), fact: v("fact"), me: v("me"), line: v("line"), fora: v("fora") };
    probe.remove();
    return cores;
  };
  const claro = ler("light");
  const escuro = ler("dark");
  // o tema da raiz volta ao que era: a aba não pode mudar por causa do download
  if (antes === null) raiz.removeAttribute("data-theme");
  else raiz.setAttribute("data-theme", antes);
  return { claro, escuro };
}

/** O tema que está na tela agora: a escolha no atributo vence; sem ela, vale o do sistema. */
const escuroAgora = (): boolean => {
  const atual = document.documentElement.getAttribute("data-theme");
  return atual !== null ? atual === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
};

/** O recorte como a linha do que será baixado mostra: o nome do período, ou as duas datas do intervalo. */
const recorteDaAba = (p: Props): string => (p.e.p === "intervalo" ? tk("de {de} a {ate}", { de: diaCurto(p.de), ate: diaCurto(p.ate) }) : tk(RECORTE[p.e.p]));

/** A entrada do gerador: os números que a aba mostra no momento do clique. Ausência é `null`. */
function entradaDe(p: Props, tokens: { claro: Tokens; escuro: Tokens }, tema: "claro" | "escuro"): EntradaApresentacao {
  const { c, dados, cena, cfg, e, de, ate } = p;
  const cambio = dados.cambio ?? cfg.cambio;
  const agente = soma(c.dias, (x) => x.horasAgente).v;
  // os gastos são os da aba: o mesmo `resumo` que o Centavo usa, em nano-dólar (1 dólar = 1e9); sem gastos, nada é número
  const r = dados.gastos ? resumo(dados.gastos, { de, ate, factory: e.f || null }) : null;
  const factorias = (e.f ? cena.filter((f) => f.id === e.f) : cena).map((f) => {
    const cf = calc(dados, cfg, { de, ate, f: f.id, t: null });
    return { nome: f.nome, horas: soma(cf.dias, (x) => x.horasAgente).v, custo: custoFactory(cf, cambio).tot.v, tarefas: cf.base.length };
  });
  // as horas do dia somam os dias do recorte; sem minuto medido em nenhum, não há conta por hora
  let horaDoDia: number[] | null = null;
  if (dados.horasDoDia) {
    const minutos = Array.from({ length: 24 }, () => 0);
    for (const dia of diasEntre(de, ate)) minutosDoDia(dados.horasDoDia, e.f, dia)?.forEach((m, i) => (minutos[i] = (minutos[i] ?? 0) + m));
    horaDoDia = minutos.some((m) => m > 0) ? minutos.map((m) => m / 60) : null;
  }
  // a equipe: os três tamanhos da comparação; a tarefa 295 não está aceita, então o arquivo marca "conta em revisão"
  const equipe = [3, 8, 20].map((pessoas) => {
    const dias = contaDaEquipe(c, cfg, equipeDoConfig(cfg.equipe, pessoas)).prazo?.diasUteis;
    return { pessoas, provavel: dias ? dias[1] : null, faixa: dias ? ([dias[0], dias[2]] as [number, number]) : null };
  });
  /** Nome da factory pelo id (o da cena, depois o dos dados); sem nenhum, o próprio id. */
  const nomeDaFactory = (id: string) => cena.find((f) => f.id === id)?.nome ?? dados.factories.find((f) => f.id === id)?.nome ?? id;
  return {
    geradoEm: dados.janela.geradoEm ?? `${dados.janela.ate}T12:00:00Z`,
    de,
    ate,
    periodo: e.p,
    factory: e.f ? nomeDaFactory(e.f) : null,
    tema,
    tokens,
    total: agente,
    // a conversa aberta é a mesma conta da aba (linha "todas", ou a da factory escolhida); sem o dado por hora, é nula
    tres: { agentes: agente, bots: null, aberto: dados.horasDoDia ? duasContas(dados.dias, dados.horasDoDia, e.f, diasEntre(de, ate)).aberta : null },
    // os bots não são de nenhuma factory: com uma factory escolhida, a linha dos bots não entra no recorte (B-20)
    custo: {
      total: r ? r.total / 1e9 : null,
      bots: r && !e.f ? r.bots / 1e9 : null,
      factorias: r ? r.dentro / 1e9 : null,
      ligado: soma(c.base, (x) => x.usd).v,
      tarefas: c.base.length,
    },
    factorias,
    bots: { horas: null, custo: null },
    dias: c.dias.map((x) => ({ dia: x.dia, agente: x.horasAgente, relogio: x.horasRelogio })),
    horaDoDia,
    equipe,
  };
}

/** Miniatura do formato: um retângulo com as faixas do que vai na tela (só tokens, pela classe). */
function Miniatura({ em }: { em: boolean }) {
  return (
    <svg className={em ? "apr-mini apr-mini-em" : "apr-mini"} viewBox={em ? "0 0 54 96" : "0 0 96 54"} aria-hidden="true" focusable="false">
      <rect className="apr-moldura" x=".5" y=".5" width={em ? 53 : 95} height={em ? 95 : 53} rx="3" />
      <rect className="apr-barra-t" x="8" y="8" width={em ? 38 : 40} height="5" />
      <rect className="apr-bloco-a" x="8" y="18" width={em ? 38 : 14} height={em ? 20 : 28} />
      <rect className="apr-bloco-b" x={em ? 8 : 28} y={em ? 46 : 28} width={em ? 38 : 14} height={em ? 14 : 18} />
    </svg>
  );
}

/** O botão da barra da aba: abre o diálogo de formato e baixa o arquivo com o que a aba mostra agora. */
export function ApresentacaoBotao(p: Props) {
  const { idioma } = useIdioma();
  const [orientacao, setOrientacao] = useState<Orientacao>("deitado");
  const dlg = useRef<HTMLDialogElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const factoria = p.e.f ? (p.cena.find((f) => f.id === p.e.f)?.nome ?? p.dados.factories.find((f) => f.id === p.e.f)?.nome ?? p.e.f) : tk("todas as factories");

  /** Abre o diálogo de formato, com "deitado" marcado. */
  const abre = () => {
    setOrientacao("deitado");
    dlg.current?.showModal();
  };
  /** Fecha o diálogo de formato. */
  const fecha = () => dlg.current?.close();
  /** Gera o HTML da apresentação com o que a aba mostra, no tema e na orientação escolhidos, baixa o arquivo e fecha o diálogo. */
  const baixa = () => {
    const tema = escuroAgora() ? "escuro" : "claro";
    const entrada = entradaDe(p, lerTokens(), tema);
    const html = geraApresentacao(entrada, { orientacao, idioma });
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeDoArquivo(entrada.geradoEm, orientacao);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    fecha();
  };

  return (
    <>
      <button ref={botao} type="button" className="apr-botao" data-testid="baixar-apresentacao" aria-haspopup="dialog" onClick={abre}>
        {tr("Baixar apresentação")}
        <svg className="apr-seta" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M8 2v9M4 7.5 8 11.5l4-4M3 14h10" />
        </svg>
      </button>
      <dialog ref={dlg} className="apr-dialogo" aria-labelledby="apr-titulo" onClose={() => botao.current?.focus()}>
        <h2 id="apr-titulo">{tr("Formato da apresentação")}</h2>
        <div className="apr-opcs" role="radiogroup" aria-labelledby="apr-titulo">
          <label className="apr-opc" data-sel={orientacao === "deitado"}>
            <input type="radio" name="apr-formato" value="deitado" checked={orientacao === "deitado"} onChange={() => setOrientacao("deitado")} />
            <Miniatura em={false} />
            <span>{tr("Deitado · 16:9 · para tela e projetor")}</span>
          </label>
          <label className="apr-opc" data-sel={orientacao === "em-pe"}>
            <input type="radio" name="apr-formato" value="em-pe" checked={orientacao === "em-pe"} onChange={() => setOrientacao("em-pe")} />
            <Miniatura em />
            <span>{tr("Em pé · 9:16 · para celular")}</span>
          </label>
        </div>
        <p className="apr-nota">{tr("O arquivo é salvo no seu computador e não vai a lugar nenhum.")}</p>
        <p className="apr-vai">{tr("Vai baixar: {periodo}; {factory}; idioma {idioma}.", { periodo: recorteDaAba(p), factory: factoria, idioma: IDIOMAS[idioma].nome })}</p>
        <div className="apr-acoes">
          <button type="button" onClick={fecha}>{tk("Cancelar")}</button>
          <button type="button" className="primario" data-testid="baixar-ir" onClick={baixa}>{tr("Baixar")}</button>
        </div>
      </dialog>
    </>
  );
}
