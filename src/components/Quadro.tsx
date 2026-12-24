"use client";
// F13a quadro-tela: o quadro ao vivo das tarefas, na página principal. Cinco colunas; o que muda de coluna desliza e ganha contorno.
import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import type { quadro } from "@/server/quadro";
import { ICONE_ESTADO } from "@/lib/estado";
import { curto, ha } from "@/lib/indicadores";
import { t, traduz, type Chave } from "@/lib/idioma";
import { livreDaColuna, quantosCabem } from "@/lib/quadro-cabe";
import { LiveStatus } from "./data";
import { Estado } from "./Estado";
import { dataCurta, int, usd } from "./format";
import { useIdioma } from "./Idioma";
import { usePausa } from "./giro";
import "./quadro.css";

type Dados = ReturnType<typeof quadro>;
type Periodo = Dados["periodo"]["chave"];
type Coluna = Dados["colunas"][number];
type Item = Coluna["cartoes"][number];
type IdColuna = Coluna["id"];

/** Até 900 px, os cartões que cada coluna fechada mostra; acima disso, quantos couberem na janela. */
const LIMITE: Record<IdColuna, number> = { planejada: 3, andamento: 3, esperando: 2, erro: 3, concluida: 3 };
const VAZIA: Record<IdColuna, Chave> = {
  planejada: "Nada na fila.",
  andamento: "Ninguém trabalhando agora.",
  esperando: "Nada esperando.",
  erro: "Nenhum erro agora.",
  concluida: "Nenhuma tarefa concluída no período.",
};
const CONCLUIDAS_NO_PERIODO: Record<Periodo, Chave> = { dia: "hoje", semana: "nesta semana", mes: "neste mês", "6meses": "em 6 meses" };
/** Os motivos que escreve o próprio painel: só estes são traduzidos. Qualquer outro foi escrito por alguém e segue como veio. */
const MOTIVOS_DO_PAINEL = [
  "O Orca não informou a situação",
  "A última tentativa falhou",
  "A última tentativa foi parada antes de terminar",
  "Uma etapa terminou. A próxima está na fila.",
  "O agente parou sem avisar.",
] satisfies Chave[];
const motivoDoPainel = (motivo: string): string => {
  const achado = MOTIVOS_DO_PAINEL.find((k) => k === motivo);
  return achado === undefined ? motivo : t(achado);
};
/** Entre duas frases de movimento, cinco segundos; a de erro não espera. */
const INTERVALO_FALA = 5_000;
/** No máximo três cartões deslizam ao mesmo tempo; os outros que mudaram só ganham o contorno. */
const DESLIZAM = 3;

interface Lugar {
  x: number;
  y: number;
  largura: number;
}

/** Em andamento e Com erro têm o anel que gira (ou fica parado, sem nada dentro). As outras colunas não têm anel. */
const temAnel = (c: Coluna): boolean => c.id === "andamento" || c.id === "erro";
/** O anel gira só com algo dentro: alguém trabalhando (em andamento) ou algum erro (com erro). */
const gira = (c: Coluna): boolean => (c.id === "andamento" ? c.cartoes.some((i) => i.estado.codigo === "andamento") : c.id === "erro" && c.cartoes.length > 0);

/** Texto do resumo: só as partes que existem; zero não se escreve. */
export function resumo(c: Coluna, periodo: Periodo): string {
  const cs = c.cartoes;
  switch (c.id) {
    case "planejada":
      return t("na fila");
    case "andamento": {
      // só as partes que existem: zero não se escreve
      const comAlguem = cs.filter((i) => i.estado.codigo === "andamento").length;
      const entre = cs.filter((i) => i.estado.codigo === "ocioso").length;
      const semNinguem = cs.filter((i) => i.estado.codigo === "sem-sinal").length;
      return [
        comAlguem > 0 && t("{n} com alguém", { n: int(comAlguem) }),
        entre > 0 && t("{n} entre etapas", { n: int(entre) }),
        semNinguem > 0 && t("{n} sem ninguém", { n: int(semNinguem) }),
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "esperando": {
      // só as partes que existem: zero não se escreve
      const voce = cs.filter((i) => i.esperaVoce).length;
      const outra = cs.length - voce;
      // ninguém espera o dono: o número já está em cima, então a linha só diz o que espera
      if (voce === 0 && outra > 0) return outra === 1 ? t("espera outra coisa") : t("esperam outra coisa");
      return [voce === 1 && t("1 espera você"), voce > 1 && t("{n} esperam você", { n: int(voce) }), outra > 0 && t("{n} outra coisa", { n: int(outra) })]
        .filter(Boolean)
        .join(" · ");
    }
    case "erro":
      return t("parou com falha, ninguém refaz");
    case "concluida":
      return t(CONCLUIDAS_NO_PERIODO[periodo]);
  }
}

/** Aba inicial: quem espera o dono; senão, erro com ninguém em andamento; senão, em andamento. Só vale na primeira vez. */
function padrao(d: Dados): IdColuna {
  const coluna = (id: IdColuna) => d.colunas.find((c) => c.id === id);
  if (coluna("esperando")?.cartoes.some((i) => i.esperaVoce)) return "esperando";
  if ((coluna("erro")?.total ?? 0) > 0 && !coluna("andamento")?.cartoes.some((i) => i.estado.codigo === "andamento")) return "erro";
  return "andamento";
}

function Meta({ c, agora }: { c: Item; agora: number }) {
  const tot = c.total;
  // cada frase inteira na tabela: "Começou em {quando}" não é montada com pedaços
  const quando: Chave = c.estado.codigo === "andamento" ? "Começou em {quando}" : c.estado.codigo === "concluido" ? "Terminou em {quando}" : c.estado.codigo === "falhou" ? "Parou em {quando}" : "Última mudança em {quando}";
  return (
    <span className="quadro-meta" data-testid="quadro-meta">
      <span>{c.bot}</span>
      {tot.nanoUsd !== null && (
        <span>
          {usd(tot.nanoUsd)}
          {tot.missing > 0 ? ` ${t("parcial")}` : ""}
        </span>
      )}
      {tot.durationMs !== null && <span>{curto(tot.durationMs)}</span>}
      {c.workers > 0 && <span>{c.workers === 1 ? t("1 worker") : t("{n} workers", { n: int(c.workers) })}</span>}
      {c.desde !== null && <span title={t(quando, { quando: dataCurta(c.desde) })}>{ha(c.desde, agora)}</span>}
    </span>
  );
}

function CartaoQuadro({ c, agora }: { c: Item; agora: number }) {
  // motivo e relato juntos, com o texto inteiro no title; o CSS corta em três linhas
  const motivo = [c.motivo && motivoDoPainel(c.motivo), c.relato].filter(Boolean).join(": ") || null;
  return (
    <a href={`/tarefas/${c.numero}`} className="quadro-cartao" data-testid="quadro-cartao" data-numero={c.numero} data-estado={c.estado.codigo} data-espera={c.esperaVoce ? "" : undefined}>
      <span className="quadro-cabeca">
        <span aria-hidden="true" className="quadro-icone">
          {ICONE_ESTADO[c.estado.codigo]}
        </span>
        <span className="quadro-titulo" data-testid="quadro-titulo">
          {c.titulo}
        </span>
      </span>
      <span className="sr-only">. {traduz(c.estado.texto)}. </span>
      {(c.estado.codigo === "ocioso" || c.estado.codigo === "sem-sinal" || c.estado.texto === "Esperando o teste do GitHub") && (
        <span className="quadro-agora" aria-hidden="true">
          {traduz(c.estado.texto)}
        </span>
      )}
      {motivo && (
        <span className="quadro-motivo" data-testid="quadro-motivo" title={motivo}>
          {motivo}
        </span>
      )}
      <Meta c={c} agora={agora} />
    </a>
  );
}

function Lista({ itens, agora }: { itens: Item[]; agora: number }) {
  return (
    <ul className="quadro-lista">
      {itens.map((i) => (
        <li key={i.numero}>
          <CartaoQuadro c={i} agora={agora} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Quantos cartões a coluna fechada mostra. Mede os que estão na tela e, se todos couberem, desenha mais um para medir;
 * tudo antes de pintar. A altura guardada vale para o mesmo dado e a mesma largura.
 */
function useCabem(secao: { current: HTMLElement | null }, cs: Item[], limite: number, aberta: boolean): number {
  const [quantos, setQuantos] = useState(limite);
  const [, refaz] = useReducer((n: number) => n + 1, 0);
  // só o observador e a janela esvaziam: conferir a largura na conta entraria em laço quando o cartão a mais traz a barra de rolagem
  const guardadas = useRef(new WeakMap<Item, number>());

  useEffect(() => {
    const denovo = () => {
      guardadas.current = new WeakMap();
      refaz();
    };
    // a coluna muda de tamanho quando a fonte chega ou a largura muda; a janela, quando a pessoa a redimensiona
    const observa = new ResizeObserver(denovo);
    if (secao.current) observa.observe(secao.current);
    window.addEventListener("resize", denovo);
    return () => {
      observa.disconnect();
      window.removeEventListener("resize", denovo);
    };
  }, [secao]);

  // sem lista de dependências: o que está acima (avisos, indicadores) também muda onde a lista começa
  useLayoutEffect(() => {
    if (aberta) return;
    if (window.matchMedia("(max-width: 900px)").matches) {
      setQuantos(limite);
      return;
    }
    const lista = secao.current?.querySelector(".quadro-lista");
    if (!lista || lista.clientWidth === 0) return;
    const alturas = guardadas.current;
    lista.querySelectorAll('[data-testid="quadro-cartao"]').forEach((el, i) => alturas.set(cs[i]!, el.getBoundingClientRect().height));
    const conhecidas: number[] = [];
    for (const c of cs) {
      const altura = alturas.get(c);
      if (altura === undefined) break;
      conhecidas.push(altura);
    }
    const livre = livreDaColuna({
      janela: window.innerHeight,
      rodape: document.querySelector('[data-testid="rodape"]')?.getBoundingClientRect().height ?? 0,
      topo: lista.getBoundingClientRect().top + window.scrollY,
      pe: false,
    });
    const k = quantosCabem(livre, conhecidas);
    setQuantos(k === conhecidas.length && k < cs.length ? k + 1 : Math.max(k, 1));
  });

  return quantos;
}

function ColunaQuadro({ c, periodo, agora, escolhida, pausa }: { c: Coluna; periodo: Periodo; agora: number; escolhida: boolean; pausa: boolean }) {
  const id = useId();
  const [pedida, setAberta] = useState(false);
  const secao = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const cs = c.cartoes;
  const aberta = pedida && cs.length > 0;
  // a coluna que esvazia aberta volta ao normal
  if (pedida && !aberta) setAberta(false);
  const quantos = useCabem(secao, cs, LIMITE[c.id], aberta);

  // recolher volta ao alto da página e devolve o foco à setinha; o efeito roda depois que a lista encolhe
  const devolve = useRef(false);
  useEffect(() => {
    if (devolve.current) {
      devolve.current = false;
      window.scrollTo(0, 0);
      botao.current?.focus({ preventScroll: true });
    }
  }, [aberta]);
  const alterna = () => {
    devolve.current = aberta;
    // globals.css desliga animação e transição: o giro da setinha sai por animate
    if (!pausa && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      botao.current?.querySelector("svg")?.animate([{ transform: `rotate(${aberta ? 180 : 0}deg)` }, { transform: `rotate(${aberta ? 0 : 180}deg)` }], { duration: 200, easing: "ease-out" });
    setAberta(!aberta);
  };

  const voce = cs.filter((i) => i.esperaVoce);
  const outra = cs.filter((i) => !i.esperaVoce);
  // esperando aberta separa "Esperam você" de "Esperam outra coisa", quando há dos dois
  const separa = c.id === "esperando" && aberta && voce.length > 0 && outra.length > 0;
  const anel = temAnel(c) ? (gira(c) ? "gira" : "parado") : undefined;

  return (
    <section
      ref={secao}
      className="quadro-coluna"
      data-testid={`coluna-${c.id}`}
      data-coluna={c.id}
      data-vazia={cs.length === 0 ? "" : undefined}
      data-aberta={aberta ? "" : undefined}
      data-escolhida={escolhida ? "true" : "false"}
      data-anel={anel}
      aria-labelledby={`${id}-nome`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberta) alterna();
      }}
    >
      {anel && <span className="quadro-anel" aria-hidden="true" />}
      <div className="quadro-coluna-cab">
        <h3 id={`${id}-nome`}>{traduz(c.nome)}</h3>
        <p className="quadro-total" data-testid="coluna-total">
          {c.total}
          <span className="sr-only">{` ${c.total === 1 ? t("tarefa") : t("tarefas")}`}</span>
        </p>
        <p className="quadro-resumo" data-testid="coluna-resumo">
          {resumo(c, periodo)}
        </p>
        {(aberta || quantos < cs.length) && (
          <button type="button" className="quadro-mais" data-testid="coluna-mais" aria-expanded={aberta} aria-label={aberta ? t("Recolher") : t("Ver todas ({n})", { n: c.total })} ref={botao} onClick={alterna}>
            <span className="quadro-mais-texto">{aberta ? t("Recolher") : t("Ver todas")}</span>
            <span className="quadro-mais-seta">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </span>
          </button>
        )}
      </div>
      {cs.length === 0 && <p className="quadro-vazia">{t(VAZIA[c.id])}</p>}
      {separa ? (
        <>
          <p className="quadro-grupo">{t("Esperam você")}</p>
          <Lista itens={voce} agora={agora} />
          <p className="quadro-grupo">{t("Esperam outra coisa")}</p>
          <Lista itens={outra} agora={agora} />
        </>
      ) : (
        <Lista itens={aberta ? cs : cs.slice(0, quantos)} agora={agora} />
      )}
    </section>
  );
}

/** Quadro ao vivo. `dados` é a última resposta boa (fica na tela durante a troca de período); `pendente` marca a troca. */
export function Quadro({ dados, pendente, falhou, tentar }: { dados: Dados | null; pendente: boolean; falhou: boolean; tentar: () => void }) {
  useIdioma();
  const [pausa, alterna] = usePausa();
  const id = useId();
  const [escolhida, setEscolhida] = useState<IdColuna | null>(null);
  const [fala, setFala] = useState("");
  const agora = Date.now();

  const grade = useRef<HTMLDivElement>(null);
  // a última rodada: em qual coluna estava cada tarefa (todas) e onde estava cada cartão na tela
  const colunasAntes = useRef<Map<number, IdColuna> | null>(null);
  const lugaresAntes = useRef<Map<number, Lugar>>(new Map());
  const periodoAntes = useRef<Periodo | null>(null);
  // o cartão com o foco, para o foco ir com ele quando anda
  const foco = useRef<number | null>(null);
  const ultimaFala = useRef(-Infinity);
  const falaPendente = useRef<string | null>(null);
  const timerFala = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dizAgora = (texto: string) => {
    ultimaFala.current = Date.now();
    setFala(texto);
  };
  // erro fala na hora (e cancela a frase que esperava); as outras esperam 5 s desde a última
  const anuncia = (texto: string, urgente: boolean) => {
    if (urgente) {
      clearTimeout(timerFala.current);
      timerFala.current = undefined;
      falaPendente.current = null;
      dizAgora(texto);
      return;
    }
    const espera = ultimaFala.current + INTERVALO_FALA - Date.now();
    if (timerFala.current === undefined && espera <= 0) {
      dizAgora(texto);
      return;
    }
    falaPendente.current = texto;
    if (timerFala.current === undefined) {
      timerFala.current = setTimeout(() => {
        timerFala.current = undefined;
        const t = falaPendente.current;
        falaPendente.current = null;
        if (t !== null) dizAgora(t);
      }, Math.max(espera, 0));
    }
  };

  useEffect(() => () => clearTimeout(timerFala.current), []);
  useEffect(() => {
    if (dados && escolhida === null) setEscolhida(padrao(dados));
  }, [dados, escolhida]);

  useLayoutEffect(() => {
    const caixa = grade.current;
    if (!dados) {
      colunasAntes.current = null;
      return;
    }
    // o foco segue o cartão que trocou de coluna: se a página ficou sem foco, vai para ele, sem rolar
    if (foco.current !== null && (document.activeElement === null || document.activeElement === document.body)) {
      const el = caixa?.querySelector<HTMLElement>(`[data-testid="quadro-cartao"][data-numero="${foco.current}"]`);
      if (el) el.focus({ preventScroll: true });
      else foco.current = null;
    }

    const colunasAgora = new Map<number, IdColuna>();
    const titulos = new Map<number, string>();
    for (const col of dados.colunas)
      for (const i of col.cartoes) {
        colunasAgora.set(i.numero, col.id);
        titulos.set(i.numero, i.titulo);
      }
    const base = caixa?.getBoundingClientRect();
    const lugaresAgora = new Map<number, Lugar>();
    const els = new Map<number, HTMLElement>();
    caixa?.querySelectorAll<HTMLElement>('[data-testid="quadro-cartao"]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const n = Number(el.dataset.numero);
      els.set(n, el);
      lugaresAgora.set(n, { x: r.left - base!.left, y: r.top - base!.top, largura: r.width });
    });

    const colunasEra = colunasAntes.current;
    const mesmoPeriodo = periodoAntes.current === dados.periodo.chave;
    const lugaresEra = lugaresAntes.current;
    colunasAntes.current = colunasAgora;
    lugaresAntes.current = lugaresAgora;
    periodoAntes.current = dados.periodo.chave;
    // primeira resposta, ou outro período: não é mudança de coluna
    if (!colunasEra || !mesmoPeriodo) return;

    const movidos: { numero: number; para: IdColuna; titulo: string }[] = [];
    for (const [numero, para] of colunasAgora) {
      const de = colunasEra.get(numero);
      if (de !== undefined && de !== para) movidos.push({ numero, para, titulo: titulos.get(numero) ?? "" });
    }
    if (movidos.length === 0) return;

    let deslizaram = 0;
    for (const m of movidos) {
      const el = els.get(m.numero);
      const antes = lugaresEra.get(m.numero);
      const atual = lugaresAgora.get(m.numero);
      if (!el || !antes || !atual) continue;
      const cor = getComputedStyle(el).getPropertyValue("--cor").trim();
      el.animate([{ outlineColor: cor }, { outlineColor: "transparent" }], { duration: 2600, easing: "linear" });
      // com o movimento parado (pausa ou "reduzir movimento") só o contorno
      if (pausa || antes.largura === 0 || deslizaram >= DESLIZAM) continue;
      deslizaram++;
      el.style.zIndex = "2";
      const anima = el.animate(
        [{ transform: `translate(${antes.x - atual.x}px, ${antes.y - atual.y}px)` }, { transform: "translate(0px, 0px)" }],
        { duration: 450, easing: "ease-out" },
      );
      anima.onfinish = () => {
        el.style.zIndex = "";
      };
    }

    const nome = (id: IdColuna) => traduz(dados.colunas.find((c) => c.id === id)?.nome ?? id);
    const erros = movidos.filter((m) => m.para === "erro");
    if (erros.length === 1) anuncia(t("A tarefa “{titulo}” foi para {coluna}.", { titulo: erros[0]!.titulo, coluna: nome("erro") }), true);
    else if (erros.length > 1) anuncia(t("{n} tarefas foram para {coluna}.", { n: int(erros.length), coluna: nome("erro") }), true);
    else if (movidos.length === 1) anuncia(t("A tarefa “{titulo}” foi para {coluna}.", { titulo: movidos[0]!.titulo, coluna: nome(movidos[0]!.para) }), false);
    else anuncia(t("{n} tarefas mudaram de coluna.", { n: int(movidos.length) }), false);
  }, [dados, pausa]);

  const temMovimento = dados?.colunas.some(gira) ?? false;
  const erroVazia = (dados?.colunas.find((c) => c.id === "erro")?.cartoes.length ?? 0) === 0;
  // a aba inicial sai já na primeira resposta (sem piscar em outra coluna); o efeito acima a fixa para depois
  const aba = escolhida ?? (dados ? padrao(dados) : "andamento");

  return (
    <section data-testid="quadro" className="quadro" aria-busy={pendente} aria-labelledby={`${id}-titulo`} data-pausado={pausa ? "" : undefined}>
      <div className="quadro-cab">
        <h2 id={`${id}-titulo`}>{t("Quadro Kanban")}</h2>
        <div className="quadro-cab-direita">
          <LiveStatus />
          {temMovimento && (
            <button type="button" className="quadro-pausa" data-testid="quadro-pausa" onClick={alterna}>
              {t(pausa ? "Retomar movimento" : "Pausar movimento")}
            </button>
          )}
        </div>
      </div>
      {dados && (
        <div role="group" aria-label={t("Escolher coluna")} className="quadro-abas">
          {dados.colunas.map((c) => (
            <button key={c.id} type="button" data-testid={`aba-${c.id}`} aria-pressed={aba === c.id} onClick={() => setEscolhida(c.id)}>
              {traduz(c.nome)} {c.total}
            </button>
          ))}
        </div>
      )}
      {falhou && <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />}
      {!dados && !falhou && (
        <div className="quadro-grade" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="quadro-coluna">
              <span className="esqueleto" />
              <span className="esqueleto" />
              <span className="esqueleto" />
            </div>
          ))}
        </div>
      )}
      {dados && dados.total === 0 && <p className="quadro-vazia-geral">{t("Nenhuma tarefa registrada ainda.")}</p>}
      {dados && dados.total > 0 && (
        <div
          ref={grade}
          className="quadro-grade"
          data-erro={erroVazia ? "vazia" : "cheia"}
          onFocus={(e) => {
            const cartao = (e.target as HTMLElement).closest<HTMLElement>('[data-testid="quadro-cartao"]');
            if (cartao) foco.current = Number(cartao.dataset.numero);
          }}
          onBlur={(e) => {
            // o blur de quem saiu com o cartão ainda na tela; quando o cartão sai do DOM, o foco fica para o próximo quadro
            if ((e.target as Node).isConnected) foco.current = null;
          }}
        >
          {dados.colunas.map((c) => (
            <ColunaQuadro key={c.id} c={c} periodo={dados.periodo.chave} agora={agora} escolhida={c.id === aba} pausa={pausa} />
          ))}
        </div>
      )}
      <p data-testid="quadro-fala" role="status" className="sr-only">
        {fala}
      </p>
    </section>
  );
}
