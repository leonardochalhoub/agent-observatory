"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

const RETRY_MS = 2000;
// resposta que demora até 30 s chega à tela; só depois disso o pedido é desistido
const TIMEOUT_MS = 30_000;
// o servidor manda heartbeat a cada 15 s: 35 s sem nada é conexão morta
const VIGIA_MS = 35_000;

/** Tudo de uma busca montada. `version` é o último aviso ao vivo recebido; `waiting`, pedido ou nova tentativa pendente; `revision` sobe quando a resposta muda. `certo` é a hora dos números (null = ainda não chegou nenhum); `semResposta` é quando saiu o primeiro pedido que falha em seguida (null = o último deu certo). `ultima` é quando saiu o último pedido (0 = nenhum), e a janela mínima de uma busca conta dele; `nao` é 404 (resposta final, sem nova tentativa). */
type Search = { url: string; data: unknown; revision: number; failed: boolean; waiting: boolean; version: number; run: () => void; certo: number | null; semResposta: number | null; falhas: number; saiu: number | null; proxima: number | null; ultima: number; nao: boolean };

/** Sobe a cada aviso ao vivo, volta e pedido manual: pedido que saiu antes disso não serve a quem chega depois. */
let onda = 0;
type Resposta = { status: number; ok: boolean; data: unknown; dadosDe: string | null };
type Voo = { marca: string; donos: number; controle: AbortController; resposta: Promise<Resposta> };
// pedidos no ar, por URL: só enquanto correm, sem guardar resposta
const noAr = new Map<string, Voo>();

/** Pede a URL, ou entra no pedido dela que está no ar desde a mesma onda. `larga` é de quem não quer mais a resposta: sem ninguém esperando, o pedido é abortado. `estourou` diz se o prazo o cortou. */
function pede(url: string) {
  const marca = `${onda}.${geracao}`;
  let voo = noAr.get(url);
  if (voo?.marca !== marca) {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort("prazo"), TIMEOUT_MS);
    const resposta = fetch(url, { signal: controle.signal })
      .then(async (r): Promise<Resposta> => ({ status: r.status, ok: r.ok, data: r.ok ? await r.json() : null, dadosDe: r.headers.get("x-dados-de") }))
      .finally(() => {
        clearTimeout(prazo);
        if (noAr.get(url)?.controle === controle) noAr.delete(url);
      });
    voo = { marca, donos: 0, controle, resposta };
    noAr.set(url, voo);
  }
  voo.donos++;
  const meu = voo;
  let largado = false;
  return {
    resposta: meu.resposta,
    /** Diz se o pedido foi cortado pelo prazo. */
    estourou: () => meu.controle.signal.reason === "prazo",
    /** Deixa de esperar este pedido; o último a sair o aborta. */
    larga: () => {
      if (largado) return;
      largado = true;
      if (--meu.donos > 0) return;
      meu.controle.abort();
      if (noAr.get(url) === meu) noAr.delete(url);
    },
  };
}

// o único store: a tela lê o seu registro e o aviso global sai dos mesmos registros
const records = new Map<string, Search>();
const listeners = new Set<() => void>();
/** Inscreve um ouvinte do armazém de buscas e devolve a função que o tira. */
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** Avisa todos os ouvintes de que o armazém mudou. */
const emit = () => listeners.forEach((l) => l());
/** Atualiza campos do registro de uma busca e avisa os ouvintes. */
const patch = (key: string, next: Partial<Search>) => {
  records.set(key, { ...records.get(key)!, ...next });
  emit();
};

/** Muda quando alguma busca montada recebe dado diferente do anterior (dado bruto, não o texto exibido). */
export function useRevision(): number {
  return useSyncExternalStore(subscribe, () => [...records.values()].reduce((sum, r) => sum + r.revision, 0), () => 0);
}

// ---------- pílula: pausa e tempo de atualizar ----------

export const TEMPOS_ATUALIZAR_S = [2, 5, 15, 30, 60, 300] as const;
const CHAVE_DO_TEMPO = "obs-atualizar";
let pilulas = 0;
let pausada = false;
// sobe a cada pausa: resposta de pedido que saiu antes dela é descartada
let geracao = 0;
const ouvintesDaPausa = new Set<() => void>();

/** Segundos guardados; fora dos seis (ou nada guardado), 2. */
export function tempoDoAtualizar(valor: string | null): number {
  return TEMPOS_ATUALIZAR_S.find((s) => String(s) === valor) ?? 2;
}

/** Janela em ms: a maior entre a mínima da tela e o tempo escolhido em segundos. */
export function intervaloEfetivo(ms: number, segundos: number): number {
  return Math.max(ms, segundos * 1000);
}

/** Tempo de atualizar guardado no navegador, em segundos; sem armazenamento, o padrão. */
function tempoAtual(): number {
  try {
    return tempoDoAtualizar(localStorage.getItem(CHAVE_DO_TEMPO));
  } catch {
    return tempoDoAtualizar(null);
  }
}

/** Janela mínima entre atualizações de uma tela; o tempo escolhido só vale com pílula montada. */
const janela = (ms: number) => (pilulas > 0 ? intervaloEfetivo(ms, tempoAtual()) : ms);

export type EstadoDaPilula = "vivo" | "buscando" | "pausado" | "recente" | "parado" | "velho" | "sem-conexao" | "atrasado";

/** Decide o que a pílula mostra, pela pausa, conexão, falhas, idade do dado e leitura parada. */
export function estadoDaPilula(e: { pausada: boolean; online: boolean; falhas: number; dadosMs: number | null; pedidoDesdeMs: number | null; agora: number; parada?: number | null }): EstadoDaPilula {
  if (e.pausada) return "pausado";
  if (!e.online) return "sem-conexao";
  if (e.falhas === 0 && e.parada != null) return "atrasado";
  if (e.falhas === 0) return e.pedidoDesdeMs !== null && e.agora - e.pedidoDesdeMs > 600 ? "buscando" : "vivo";
  // duas falhas seguidas são "Sem atualizar" mesmo com o dado com mais de 60 s: o "velho" é só para uma falha
  if (e.falhas >= 2) return "parado";
  const idade = e.dadosMs === null ? 0 : e.agora - e.dadosMs;
  if (idade >= 60_000) return "velho";
  return idade >= 30_000 ? "parado" : "recente";
}

/** Pausa e tempo só valem com pílula montada; a última a sair desfaz a pausa. */
export function registraPilula(): () => void {
  pilulas++;
  emit();
  return () => {
    pilulas--;
    emit();
    // troca de lugar na tela desmonta e monta no mesmo passo: conferir depois
    queueMicrotask(() => {
      if (pilulas === 0) pausaAoVivo(false);
    });
  };
}

/** Resume as buscas montadas para a pílula: falhas, horas em ms e próxima tentativa; sem dado, null. */
export function leituraDaPilula(): { pausada: boolean; tempo: number; falhas: number; certo: number | null; ultimoMs: number | null; pedidoDesdeMs: number | null; proxima: number | null; parada: number | null } {
  const buscas = [...records.values()];
  /** Menor valor não nulo da lista, ou null se não houver. */
  const menor = (v: (number | null)[]) => {
    const n = v.filter((x): x is number => x !== null);
    return n.length ? Math.min(...n) : null;
  };
  // a hora dos números é a da resposta mais nova que a tela já mostra: uma tela com várias buscas (o Dashboard) diz a do quadro, que muda a cada 2 s
  const certos = buscas.flatMap((b) => (b.certo === null ? [] : [b.certo]));
  return {
    pausada,
    tempo: tempoAtual(),
    falhas: Math.max(tentativa, ...buscas.map((b) => b.falhas)),
    certo: certos.length ? Math.max(...certos) : null,
    ultimoMs: estado.ultimoMs,
    parada: estado.parada,
    pedidoDesdeMs: menor(buscas.map((b) => b.saiu)),
    proxima: menor([...buscas.map((b) => b.proxima), proximaConexao]),
  };
}

/** Diz se o ao vivo está pausado. */
export const pausadaAgora = (): boolean => pausada;

/** Pausa o ao vivo (solta a conexão e descarta respostas no ar) ou retoma, pedindo de novo na hora. */
export function pausaAoVivo(sim: boolean): void {
  if (pausada === sim) return;
  pausada = sim;
  document.documentElement.toggleAttribute("data-pausado", sim);
  if (sim) {
    geracao++;
    solta();
  } else {
    if (assinantes.size > 0 && document.visibilityState !== "hidden") reconecta();
    // retomar fura a janela mínima: a próxima busca não espera a última
    records.forEach((r, k) => records.set(k, { ...r, ultima: 0 }));
    avisaTodos(true);
    records.forEach((r) => {
      // `saiu` nulo = nenhum pedido no ar
      if ((r.failed || r.data === null) && !r.nao && r.saiu === null) r.run();
    });
  }
  ouvintesDaPausa.forEach((l) => l());
}

/** Guarda no navegador o tempo de atualizar escolhido; sem armazenamento, não faz nada. */
export function escolheTempo(segundos: number): void {
  try {
    localStorage.setItem(CHAVE_DO_TEMPO, String(segundos));
  } catch {
    // sem armazenamento: fica o padrão
  }
}

/** Inscreve um ouvinte da pausa e devolve a função que o tira. */
export function ouveAPausa(l: () => void): () => void {
  ouvintesDaPausa.add(l);
  return () => void ouvintesDaPausa.delete(l);
}

/** Reconecta e refaz agora as buscas sem pedido no ar; pausado, não faz nada. */
export function tentaAgora(): void {
  if (pausada) return;
  onda++;
  reconecta();
  records.forEach((r) => {
    if (r.saiu === null) r.run();
  });
}

/** Sobe a cada `ms` (ou no tempo escolhido, se maior), para o que muda sem aviso do servidor; pausada não bate. */
export function useBatida(ms: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let ultima = Date.now();
    const id = setInterval(() => {
      // 100 ms de folga: o intervalo do navegador não é exato
      if (pausada || Date.now() - ultima < janela(ms) - 100) return;
      ultima = Date.now();
      setN((x) => x + 1);
    }, ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}

// ---------- ao vivo: uma conexão SSE por página, contada pelos assinantes ----------

/** `run` é a execução da página (null = a lista, que vê todo aviso); `sobe` avisa o contador. */
type Assinante = { run: number | null; sobe: (jaJa?: boolean) => void };
const assinantes = new Set<Assinante>();
let estado: { conectado: boolean; ultimoMs: number | null; parada: number | null } = { conectado: false, ultimoMs: null, parada: null };
let fonte: EventSource | null = null;
let pausa: ReturnType<typeof setTimeout> | undefined;
let tentativa = 0;
let caiu = false;
let vigia: ReturnType<typeof setTimeout> | undefined;
let ultimoAviso: string | null = null;
let proximaConexao: number | null = null;

/** Aplica mudança parcial ao estado da conexão ao vivo. */
const mudaEstado = (parcial: Partial<typeof estado>) => {
  estado = { ...estado, ...parcial };
};

/** Espera antes da tentativa n (a primeira é a 0): 1 s, 2 s, 4 s… até 30 s. */
export function esperaDe(n: number): number {
  return Math.min(1000 * 2 ** n, 30_000);
}

/** O aviso traz `runIds`; atinge a execução `run` se estiver na lista (null = a lista, qualquer id válido). */
export function atinge(runIds: unknown, run: number | null): boolean {
  if (!Array.isArray(runIds) || runIds.length === 0 || !runIds.every((id) => typeof id === "number")) return false;
  return run === null || runIds.includes(run);
}

/** `runIds` do aviso; aviso ilegível vira undefined, que avisa todos. */
const runIdsDe = (dados: string | undefined): unknown => {
  try {
    return JSON.parse(dados ?? "null")?.runIds;
  } catch {
    return undefined;
  }
};

/** Desde quando a leitura está parada, pelo sinal `vivo`; em dia (`1`), ilegível ou sem o campo, null. */
const paradaDe = (dados: string | undefined): number | null => {
  try {
    const ms = Date.parse(JSON.parse(dados ?? "null")?.parada);
    return Number.isNaN(ms) ? null : ms;
  } catch {
    return null;
  }
};

/** Aviso do servidor. Sem lista de `runIds` (o servidor não disse o quê), avisa todos. */
function avisa(runIds: unknown) {
  mudaEstado({ ultimoMs: Date.now() });
  onda++;
  if (document.visibilityState === "hidden") return;
  assinantes.forEach((a) => {
    if (!Array.isArray(runIds) || atinge(runIds, a.run)) a.sobe();
  });
}

/** Sobe todos os contadores: ao reconectar (avisos perdidos na queda) e ao voltar para a aba. */
function avisaTodos(jaJa?: boolean) {
  if (document.visibilityState === "hidden") return;
  onda++;
  assinantes.forEach((a) => a.sobe(jaJa));
}

/** Qualquer sinal da conexão (abertura, aviso, heartbeat) zera o relógio de silêncio. */
function rearma(s: EventSource) {
  clearTimeout(vigia);
  vigia = setTimeout(() => cai(s), VIGIA_MS);
}

/** Queda do navegador e vigia estourado fazem o mesmo: fecha e refaz com espera crescente. Conexão velha não faz nada. */
function cai(s: EventSource) {
  if (fonte !== s) return;
  clearTimeout(vigia);
  // o EventSource reconectaria sozinho com espera fixa: fecha e refaz com a espera crescente
  s.close();
  fonte = null;
  caiu = true;
  mudaEstado({ conectado: false });
  const espera = esperaDe(tentativa++);
  proximaConexao = Date.now() + espera;
  pausa = setTimeout(abre, espera);
}

/** Abre a conexão de avisos do servidor e liga os tratadores de abertura, mudança, sinal de vida e erro. */
function abre() {
  proximaConexao = null;
  const s = new EventSource("/api/stream");
  fonte = s;
  rearma(s);
  s.addEventListener("open", () => {
    if (fonte !== s) return;
    rearma(s);
    tentativa = 0;
    mudaEstado({ conectado: true });
    if (caiu) {
      caiu = false;
      avisaTodos();
    }
  });
  s.addEventListener("change", (e) => {
    if (fonte !== s) return;
    rearma(s);
    const dados = (e as MessageEvent).data;
    // aviso repetido (mesmo texto do último) não entra de novo
    if (dados === ultimoAviso) return;
    ultimoAviso = dados;
    avisa(runIdsDe(dados));
  });
  // heartbeat do servidor: zera o relógio e diz se a leitura parou; não é dado novo
  s.addEventListener("vivo", (e) => {
    if (fonte !== s) return;
    rearma(s);
    const parada = paradaDe((e as MessageEvent).data);
    if (parada !== estado.parada) mudaEstado({ parada });
  });
  s.addEventListener("error", () => cai(s));
}

/** Aba escondida solta a conexão (o navegador dá só seis por site, somando as abas) e não abre outra; à vista, religa na hora e pede tudo de novo. Não mexe em `estado`: a volta não pisca "reconectando…". */
function aoTrocarDeAba() {
  if (pausada) return;
  if (document.visibilityState !== "hidden") {
    reconecta();
    avisaTodos();
    return;
  }
  solta();
}

/** Fecha a conexão e as esperas dela, sem mexer em `estado`. */
function solta() {
  clearTimeout(pausa);
  clearTimeout(vigia);
  fonte?.close();
  fonte = null;
  proximaConexao = null;
}

/** Passa a observar a troca de aba e abre a conexão se a página está à vista e sem pausa. */
function liga() {
  document.addEventListener("visibilitychange", aoTrocarDeAba);
  if (!pausada && document.visibilityState !== "hidden") abre();
}

/** Fecha a conexão com a saída do último assinante e zera o estado dela. */
function desliga() {
  document.removeEventListener("visibilitychange", aoTrocarDeAba);
  solta();
  caiu = false;
  tentativa = 0;
  ultimoAviso = null;
  mudaEstado({ conectado: false, ultimoMs: null, parada: null });
}

/** Estado da conexão ao vivo, sem assinar. */
export function estadoAoVivo(): { conectado: boolean; ultimoMs: number | null; parada: number | null } {
  return estado;
}

/** A conexão abre com o primeiro assinante e fecha com o último. */
export function assina(a: Assinante): () => void {
  if (assinantes.size === 0) liga();
  assinantes.add(a);
  return () => {
    assinantes.delete(a);
    if (assinantes.size === 0) desliga();
  };
}

/** Sobe a cada aviso do servidor que atinge esta execução (`run`); sem argumento, todo aviso. */
export function useLive(run?: string): number {
  const alvo = run === undefined ? null : Number(run);
  const [contador, setContador] = useState(0);
  useEffect(() => assina({ run: alvo, sobe: /** Soma um ao contador de avisos desta execução. */ () => setContador((c) => c + 1) }), [alvo]);
  return contador;
}

/** Sobe no máximo uma vez por janela: o primeiro na hora; os que chegam antes do fim viram um só. `jaJa` (retomar a pausa) fura a janela. */
function comJanela(ms: number, sobe: () => void) {
  const aberta = Date.now();
  let ultimo = -Infinity;
  let pendente: ReturnType<typeof setTimeout> | undefined;
  /** Entrega o aviso agora e marca a hora; pausado, descarta. */
  const dispara = () => {
    clearTimeout(pendente);
    pendente = undefined;
    if (pausada) return;
    ultimo = Date.now();
    sobe();
  };
  return {
    /** Entrega o aviso ou o agenda para o fim da janela; com um já agendado, ignora. */
    aviso: (jaJa?: boolean) => {
      if (jaJa) return dispara();
      if (pendente !== undefined) return;
      // tempo escolhido acima de 2 s: a primeira janela conta da abertura da tela
      const base = ultimo === -Infinity && pilulas > 0 && tempoAtual() > 2 ? aberta : ultimo;
      const espera = base + janela(ms) - Date.now();
      if (espera <= 0) dispara();
      else pendente = setTimeout(dispara, espera);
    },
    /** Cancela o aviso agendado. */
    fim: () => clearTimeout(pendente),
  };
}

/** Como `useLive()`, mas no máximo um aviso a cada `ms` (ou no tempo escolhido, com pílula): o último nunca se perde. */
export function useLiveCalmo(ms: number): number {
  const [contador, setContador] = useState(0);
  useEffect(() => {
    const j = comJanela(ms, () => setContador((c) => c + 1));
    const fim = assina({ run: null, sobe: j.aviso });
    return () => {
      j.fim();
      fim();
    };
  }, [ms]);
  return contador;
}

/** Abre a conexão agora, sem esperar a espera da queda. Não faz nada se já há uma aberta. */
export function reconecta() {
  if (fonte) return;
  clearTimeout(pausa);
  abre();
}

/** Quem assina por esta URL: `null` = a lista (todo aviso), número = a execução, `undefined` = ninguém (não abre conexão). */
const alvoDaUrl = (url: string | null): number | null | undefined => {
  if (url === null) return undefined;
  // a lista (com ou sem página e filtro) atinge com qualquer aviso ao vivo
  if (url === "/api/runs" || url.startsWith("/api/runs?")) return null;
  // a tarefa inteira (`/api/tarefas/<n>`) atinge com qualquer aviso: a janela dela é a de `useBusca`
  if (/^\/api\/tarefas\/\d+$/.test(url)) return null;
  // o trace e os passos dele (`/api/traces/<n>`, `/api/traces/<n>/passos`) também: a janela é a de `useBusca`
  if (/^\/api\/traces\/\d+(\/passos)?$/.test(url)) return null;
  const m = /^\/api\/runs\/(\d+)\/(?:tree|spans)$/.exec(url);
  return m ? Number(m[1]) : undefined;
};

/** JSON de uma rota local. Ao recarregar a mesma URL, mantém o que já estava na tela. Lista e execução buscam de novo com o aviso que as atinge. */
export function useJson<T>(url: string | null, version = 0): T | null {
  return useBusca<T>(url, version).data;
}

/**
 * Busca de uma rota local: `falhou` vale para erro de rede ou de status; prazo estourado sem dado é espera, e a tela volta a carregar sem falha; `tentar` pede de novo agora, sem esperar a nova tentativa automática.
 * `opcoes.minimo` (ms, 0 = nenhum) é a janela entre duas buscas desta URL, de qualquer causa (aviso, relógio ou volta); com pílula montada, vale o tempo escolhido quando for maior.
 * `nao` é 404: a resposta é final, sem nova tentativa nem nova busca pelo relógio.
 * `opcoes.parado`: a busca não assina o ao vivo (dado que não muda mais, como o de tarefa encerrada).
 * Buscas da mesma URL dividem o pedido que está no ar.
 * `opcoes.trocando`: o último dado segue na tela enquanto a URL nova responde (`trocando` diz isso).
 */
export function useBusca<T>(url: string | null, version = 0, opcoes: { minimo?: number; trocando?: boolean; parado?: boolean } = {}): { data: T | null; falhou: boolean; nao: boolean; tentar: () => void; certo: number | null; trocando: boolean } {
  const minimo = opcoes.minimo ?? 0;
  const key = useId();
  const record = useSyncExternalStore(subscribe, () => records.get(key), () => undefined);
  // avisos ao vivo que atingem esta URL somam à versão; as outras URLs não assinam
  const alvo = opcoes.parado ? undefined : alvoDaUrl(url);
  const [avisos, setAvisos] = useState(0);
  useEffect(() => {
    if (alvo === undefined) return;
    const j = comJanela(minimo, () => setAvisos((c) => c + 1));
    const fim = assina({ run: alvo, sobe: j.aviso });
    return () => {
      j.fim();
      fim();
    };
  }, [alvo, minimo]);
  const efetiva = version + avisos;
  // a janela conta da última busca (`ultima`), de qualquer causa: relógio e aviso que chegam antes do fim dela esperam
  /** Diz se já passou a janela mínima desde o último pedido desta busca. */
  const pode = (r: Search) => minimo === 0 || Date.now() - r.ultima >= janela(minimo) - 100;

  useEffect(() => {
    if (!url) return;
    let dropped = false;
    let pedido: ReturnType<typeof pede> | undefined;
    let retry: ReturnType<typeof setTimeout>;
    /** Faz o pedido e guarda a resposta; 404 é final, e falha marca nova tentativa. */
    const run = async () => {
      // pedido manual ou automático: a espera pendente não dispara outro
      clearTimeout(retry);
      const served = records.get(key)!.version;
      const saiu = Date.now();
      const minha = geracao;
      patch(key, { waiting: true, saiu, proxima: null, ultima: saiu });
      // saiu antes da pausa: não troca a tela; se já retomou, pede de novo
      /** Descarta a resposta de pedido anterior a uma pausa e, se já retomou, pede de novo. */
      const descarta = () => {
        if (minha === geracao) return false;
        patch(key, { waiting: false, saiu: null });
        if (!pausada) run();
        return true;
      };
      pedido?.larga();
      const meu = pede(url);
      pedido = meu;
      try {
        const r = await meu.resposta;
        if (r.status === 404) {
          if (dropped || descarta()) return;
          // não existe: resposta final, sem nova tentativa (a tela diz "não encontrada")
          patch(key, { nao: true, failed: true, waiting: false, saiu: null, proxima: null });
          return;
        }
        if (!r.ok) throw new Error(String(r.status));
        const { data } = r;
        if (dropped || descarta()) return;
        const { data: before, revision } = records.get(key)!;
        const changed = before !== null && JSON.stringify(before) !== JSON.stringify(data);
        // a hora dos números é a que o servidor diz; sem ela (ou estragada), a da chegada
        const certo = Date.parse(r.dadosDe ?? "") || Date.now();
        patch(key, { data, revision: changed ? revision + 1 : revision, failed: false, waiting: false, certo, semResposta: null, falhas: 0, saiu: null, nao: false });
        // houve aviso no meio do pedido: busca mais uma vez, se a janela já passou
        if (records.get(key)!.version !== served && pode(records.get(key)!)) run();
      } catch {
        if (dropped || descarta()) return;
        const { data, semResposta, falhas } = records.get(key)!;
        if (meu.estourou() && data === null) {
          // prazo estourado sem dado é espera, não falha: a tela segue carregando e pede de novo
          patch(key, { failed: false, semResposta: null, falhas: 0, saiu: null, proxima: pausada ? null : Date.now() + RETRY_MS });
        } else {
          // erro de rede, erro de status ou estouro com dado na tela: falha, como antes
          // `waiting` segue ligado: a nova tentativa está marcada, e um aviso não a adianta
          patch(key, { failed: true, semResposta: semResposta ?? saiu, falhas: falhas + 1, saiu: null, proxima: pausada ? null : Date.now() + RETRY_MS });
        }
        retry = setTimeout(() => {
          if (!pausada) run();
        }, RETRY_MS);
      }
    };
    records.set(key, { url, data: null, revision: 0, failed: false, waiting: false, version: efetiva, run, certo: null, semResposta: null, falhas: 0, saiu: null, proxima: null, ultima: 0, nao: false });
    run();
    // outra URL descarta tudo de uma vez (resposta, falha e espera)
    return () => {
      dropped = true;
      pedido?.larga();
      clearTimeout(retry);
      records.delete(key);
      emit();
    };
  }, [key, url]);

  // aviso novo não cancela o pedido em andamento
  useEffect(() => {
    const current = records.get(key);
    if (!current || current.version === efetiva) return;
    patch(key, { version: efetiva });
    if (!current.waiting && !pausada && !current.nao && pode(current)) current.run();
  }, [key, efetiva, minimo]);

  // até o efeito trocar o registro, o da URL anterior não é mostrado
  const atual = record?.url === url ? record : undefined;
  const dado = atual ? (atual.data as T | null) : null;
  // com `trocando`, o último dado segue na tela enquanto o da URL nova chega; com erro, ele sai
  const ultimo = useRef<T | null>(null);
  if (dado !== null) ultimo.current = dado;
  const falhou = !!atual?.failed;
  const antigo = opcoes.trocando && dado === null && !falhou && url !== null ? ultimo.current : null;
  return { data: dado ?? antigo, falhou, nao: !!atual?.nao, tentar: /** Pede a busca de novo agora, sem aproveitar pedido que já estava no ar. */ () => {
    onda++;
    records.get(key)?.run();
  }, certo: atual?.certo ?? null, trocando: antigo !== null };
}
