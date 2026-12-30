// F38 respostas-prontas: a última resposta de cada tela pesada fica guardada; quem pede recebe a pronta, e a conta roda uma por vez.
import { type Guardada, VALE_ARQUIVO_MS } from "./respostas-arquivo";

export const VALE_MS = 10_000;
export const ESPERA_MS = 1_000;
export const VELHA_MS = 10 * 60_000;
export const GUARDA = 60;
export const AQUECE_MS = 5_000;
/** Cada aba é refeita antes de a resposta passar de VELHA_MS. */
export const REFAZ_MS = 8 * 60_000;
/** Falhou a volta: tenta de novo nesse tempo. */
const TENTA_DE_NOVO_MS = 60_000;
/** O endereço guardado da aba não leva o host de quem pediu: o navegador acha a conta feita ao ligar. */
export const BASE = "http://painel";

/** O que a rota responde: status e corpo, já em texto. */
export interface Corpo {
  status: number;
  corpo: string;
}

/** `em` é a hora em que a conta começou; `versao` é quantas mudanças do banco já tinham sido avisadas nessa hora. */
export interface Pronta extends Corpo {
  em: number;
  versao: number;
}

interface Conta {
  url: string;
  /** versão e hora são as do começo da conta, não as de quando ela entrou na fila */
  versao: number;
  em: number;
  pronta: Promise<Pronta>;
  resolve: (p: Pronta) => void;
  reject: (e: unknown) => void;
}

/**
 * `naHora`: havendo resposta guardada, ela sai sem esperar a conta nova.
 * `aoGuardar`: roda uma vez por resposta 200 guardada, depois de guardá-la (é o aviso para gravar o arquivo).
 */
export function criaProntas(
  calcula: (url: string) => Promise<Corpo>,
  avisa: () => void,
  relogio: () => number = Date.now,
  naHora = false,
  aoGuardar: () => void = () => {},
) {
  let versao = 0;
  // a ordem do mapa é a de uso: o primeiro é o mais antigo e sai primeiro
  const guardadas = new Map<string, Pronta>();
  // respostas lidas do arquivo: valem até VALE_ARQUIVO_MS na espera, não até VELHA_MS
  const semeadas = new WeakSet<Pronta>();
  const fila: Conta[] = [];
  let emCurso: Conta | null = null;

  /** Cria a conta pendente do endereço, com a promessa e os seus gatilhos. */
  const nova = (url: string): Conta => {
    let resolve!: (p: Pronta) => void;
    let reject!: (e: unknown) => void;
    const pronta = new Promise<Pronta>((a, b) => {
      resolve = a;
      reject = b;
    });
    // quem pediu decide o que fazer com a falha; sem isto, uma conta que ninguém espera viraria erro sem dono
    pronta.catch(() => {});
    return { url, versao: 0, em: 0, pronta, resolve, reject };
  };

  /** Guarda a resposta como a mais recente e descarta a mais antiga quando passa do limite. */
  const guarda = (url: string, p: Pronta) => {
    guardadas.delete(url);
    guardadas.set(url, p);
    if (guardadas.size > GUARDA) {
      const antiga = guardadas.keys().next();
      if (!antiga.done) guardadas.delete(antiga.value);
    }
  };

  /** Começa a primeira conta da fila, se nenhuma está em curso. */
  const proxima = (): void => {
    const primeira = fila[0];
    if (emCurso !== null || primeira === undefined) return;
    fila.shift();
    roda(primeira);
  };

  /** Fecha a conta: guarda a resposta 200, entrega a quem espera, avisa as telas quando cabe e segue a fila. */
  const acaba = (conta: Conta, c: Corpo): void => {
    emCurso = null;
    const p: Pronta = { ...c, em: conta.em, versao: conta.versao };
    const anterior = guardadas.get(conta.url);
    if (c.status === 200) guarda(conta.url, p);
    conta.resolve(p);
    // as telas só são avisadas se a resposta mudou e o banco não mudou de novo durante a conta (esse aviso já sai na mudança);
    // com `naHora`, quem pediu naquele aviso levou a anterior, então este sai assim mesmo
    const trocou = c.status === 200 && anterior !== undefined && anterior.corpo !== c.corpo && (naHora || conta.versao === versao);
    proxima();
    if (trocou) avisa();
    // depois de avisar: se a gravação falhar, a fila e as telas já andaram
    if (c.status === 200) aoGuardar();
  };

  /** Executa a conta anotando versão e hora do começo; falha rejeita quem espera e segue a fila. */
  const roda = (conta: Conta): void => {
    emCurso = conta;
    conta.versao = versao;
    conta.em = relogio();
    // o `new Promise` chama a conta já aqui, e vira falha se ela lançar
    new Promise<Corpo>((ok) => ok(calcula(conta.url))).then((c) => acaba(conta, c), (e: unknown) => {
      emCurso = null;
      conta.reject(e);
      proxima();
    });
  };

  /** Reaproveita a conta em curso ou na fila do mesmo endereço, ou põe uma nova na fila. */
  const junta = (url: string, tem: boolean): Conta => {
    // a conta em curso serve se começou com o banco como está agora; com `naHora` e nada guardado, serve a de qualquer versão
    if (emCurso !== null && emCurso.url === url && (emCurso.versao === versao || (naHora && !tem))) return emCurso;
    const na = fila.find((c) => c.url === url);
    if (na !== undefined) return na;
    const conta = nova(url);
    // quem ainda não tem nada na tela passa na frente de quem já tem a anterior
    if (tem) fila.push(conta);
    else fila.unshift(conta);
    proxima();
    return conta;
  };

  /** Com a anterior, espera a nova até ESPERA_MS; não chegou, ou falhou, devolve a anterior. */
  const espera = (conta: Promise<Pronta>, anterior: Pronta): Promise<Pronta> =>
    new Promise<Pronta>((ok) => {
      const limite = setTimeout(() => ok(anterior), ESPERA_MS);
      conta.then(
        (p) => {
          clearTimeout(limite);
          ok(p.status === 200 ? p : anterior);
        },
        () => {
          clearTimeout(limite);
          ok(anterior);
        },
      );
    });

  /** Devolve a resposta do endereço: a guardada quando ainda serve, ou a da conta nova. */
  const pede = (url: string): Promise<Pronta> => {
    const g = guardadas.get(url);
    if (g !== undefined) {
      guardadas.delete(url);
      guardadas.set(url, g);
    }
    const agora = relogio();
    if (g !== undefined && g.versao === versao && agora - g.em < VALE_MS) return Promise.resolve(g);
    const conta = junta(url, g !== undefined);
    if (naHora && g !== undefined) return Promise.resolve(g);
    const velha = g !== undefined && semeadas.has(g) ? VALE_ARQUIVO_MS : VELHA_MS;
    if (g === undefined || agora - g.em > velha) return conta.pronta;
    return espera(conta.pronta, g);
  };

  /** Põe como anteriores as respostas 200 lidas do arquivo e de até `vale` ms. Não avisa, não muda a versão e não grava de novo. */
  const semeia = (entradas: Guardada[], vale = VALE_ARQUIVO_MS): void => {
    const agora = relogio();
    for (const e of entradas) {
      const idade = agora - e.em;
      if (e.status !== 200 || !(idade >= 0 && idade <= vale)) continue;
      const p: Pronta = { status: e.status, corpo: e.corpo, em: e.em, versao };
      semeadas.add(p);
      guarda(e.url, p);
    }
  };

  /** Conta nova no fim da fila, mesmo havendo uma igual: é a volta do aquecimento. Rejeita se a conta falha. */
  const atualiza = (url: string): Promise<Pronta> => {
    const conta = nova(url);
    fila.push(conta);
    proxima();
    return conta.pronta;
  };

  return {
    /** Registra que o banco mudou, envelhecendo as respostas guardadas. */
    mudou: (): void => {
      versao++;
    },
    pede,
    atualiza,
    semeia,
    /** As respostas 200 guardadas, na ordem de uso (a mais antiga primeiro). O mapa só guarda 200. */
    guardadas: (): Guardada[] => Array.from(guardadas, ([url, p]) => ({ url, status: p.status, corpo: p.corpo, em: p.em })),
  };
}

export type Prontas = ReturnType<typeof criaProntas>;

export interface Aba {
  fila: Prontas;
  url: string;
}

/** Espera os ms pedidos (nunca negativos) sem segurar o processo aberto. */
const dorme = (ms: number): Promise<void> =>
  new Promise<void>((ok) => {
    setTimeout(ok, Math.max(0, ms)).unref();
  });

/**
 * Pouco depois de ligar, calcula a resposta de cada aba, uma por vez, na ordem dada. Depois refaz cada uma antes de passar de VELHA_MS,
 * sempre a que começou primeiro; quem falhou tenta de novo em 1 min. Quem pede uma aba sem resposta passa na frente destas voltas.
 */
export function aquece(itens: Aba[]): void {
  type Volta = { aba: Aba; vez: number };
  /** Refaz a resposta de uma aba e marca quando voltar a ela; falha remarca para daqui a 1 min. */
  const refaz = async (volta: Volta): Promise<void> => {
    try {
      const p = await volta.aba.fila.atualiza(volta.aba.url);
      volta.vez = p.status === 200 ? p.em + REFAZ_MS : Date.now() + TENTA_DE_NOVO_MS;
    } catch {
      // sem o erro: pode citar caminho ou conteúdo
      volta.vez = Date.now() + TENTA_DE_NOVO_MS;
    }
  };
  /** Aquece as abas uma por vez e depois refaz sempre a que vence primeiro; sem abas, não faz nada. */
  const roda = async (): Promise<void> => {
    if (itens.length === 0) return;
    await dorme(AQUECE_MS);
    const voltas: Volta[] = itens.map((aba) => ({ aba, vez: 0 }));
    for (const volta of voltas) await refaz(volta);
    for (;;) {
      const primeira = voltas.reduce((a, b) => (b.vez < a.vez ? b : a));
      await dorme(primeira.vez - Date.now());
      await refaz(primeira);
    }
  };
  void roda();
}
