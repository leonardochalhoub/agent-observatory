"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useIdioma } from "./Idioma";
import { t, traduz, type Chave } from "@/lib/idioma";
import type { RegistroTesteSimples } from "@/server/teste-simples";
import { dateTime, duration } from "./format";
import { PercursoPergunta } from "./PercursoPergunta";
import "./teste-simples.css";

const frase = (chave: Chave) => t(chave);
// prazo de uma pergunta em andamento: passado ele, sem envio em curso a tela para de reler; com envio, a espera é cancelada no mesmo prazo
const PRAZO_EM_CURSO_MS = 16 * 60 * 1000;

// rótulo e cor de cada estado; a cor vai em data-cor, e as cores estão em globals.css
const ESTADO: Record<RegistroTesteSimples["estado"], { rotulo: Chave; cor: string }> = {
  "em andamento": { rotulo: "Em andamento", cor: "andamento" },
  concluido: { rotulo: "Concluído", cor: "concluido" },
  falhou: { rotulo: "Falhou", cor: "falhou" },
  timeout: { rotulo: "Timeout", cor: "falhou" },
  cancelado: { rotulo: "Cancelado", cor: "sem-resultado" },
  ocupado: { rotulo: "Ocupado", cor: "esperando" },
  "sem retorno": { rotulo: "Sem retorno", cor: "sem-sinal" },
};

/** Tempo legível: "120 ms" abaixo de 1 s; depois "12 s" ou "1 min 23 s". */
function tempo(ms: number): string {
  return ms < 1000 ? `${ms} ${frase("ms")}` : duration(ms);
}

/** O que falta no registro, pelo nome da tela. A tela junta tudo numa frase só, nunca numa linha por item. */
function faltas(registro: RegistroTesteSimples): string[] {
  const falta = (valor: unknown) => valor === null || valor === undefined;
  const itens: [boolean, string][] = [
    [falta(registro.supervisor?.dispatch), `${frase("Supervisor")} · ${frase("Dispatch")}`],
    [falta(registro.supervisor?.especialista), `${frase("Supervisor")} · ${frase("Especialista")}`],
    [falta(registro.worker?.dispatch), `${frase("Primeiro Worker")} · ${frase("Dispatch")}`],
    [falta(registro.worker?.especialista), `${frase("Primeiro Worker")} · ${frase("Especialista")}`],
    [falta(registro.tempos?.supervisorMs), frase("Até o supervisor")],
    [falta(registro.tempos?.primeiroWorkerMs), frase("Até o primeiro worker")],
    [falta(registro.tempos?.respostaMs), frase("Até a resposta")],
  ];
  return itens.filter(([ausente]) => ausente).map(([, nome]) => nome);
}

export function TesteSimples() {
  const { idioma } = useIdioma();
  const [pergunta, setPergunta] = useState("");
  const [historico, setHistorico] = useState<RegistroTesteSimples[]>([]);
  const [atual, setAtual] = useState<RegistroTesteSimples | null>(null);
  const [aguardando, setAguardando] = useState(false);
  const [perguntaEnviada, setPerguntaEnviada] = useState("");
  const [idsAntes, setIdsAntes] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const cancelador = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/teste-simples", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("history");
        const body = await response.json();
        setHistorico(Array.isArray(body.registros) ? body.registros : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro(frase("Não foi possível carregar o histórico."));
      });
    return () => controller.abort();
  }, [idioma]);

  // com envio em curso, o percurso é a pergunta enviada cujo id não estava no histórico antes do envio, em qualquer estado menos "ocupado": ao concluir, a tela segue nela; sem envio, a mais recente que não está "ocupado" (ocupado nunca é o percurso)
  const percursoRegistro = aguardando
    ? historico.find((registro) => registro.pergunta === perguntaEnviada && registro.estado !== "ocupado" && !idsAntes.includes(registro.id)) ?? null
    : historico.find((registro) => registro.estado !== "ocupado") ?? (atual && atual.estado !== "ocupado" ? atual : null);
  // com envio em curso, relê o histórico a cada 2 s. Sem envio, só relê uma pergunta "em andamento" dentro do prazo: uma linha presa não faz a tela reler para sempre.
  const frescaEmAndamento = percursoRegistro?.estado === "em andamento" && Date.now() - Date.parse(percursoRegistro.em) <= PRAZO_EM_CURSO_MS;
  const emCurso = aguardando || frescaEmAndamento;
  useEffect(() => {
    if (!emCurso) return;
    const intervalo = window.setInterval(() => {
      fetch("/api/teste-simples", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => {
          if (body && Array.isArray(body.registros)) setHistorico(body.registros);
        })
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(intervalo);
  }, [emCurso]);

  const enviar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pergunta.trim() || aguardando) return;
    const controller = new AbortController();
    cancelador.current = controller;
    setAguardando(true);
    setPerguntaEnviada(pergunta.trim());
    setIdsAntes(historico.map((registro) => registro.id));
    setErro("");
    const limite = window.setTimeout(() => controller.abort(), PRAZO_EM_CURSO_MS);
    try {
      const response = await fetch("/api/teste-simples", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pergunta: pergunta.trim() }),
        signal: controller.signal,
      });
      const body = await response.json();
      if (body.registro) setAtual(body.registro as RegistroTesteSimples);
      else setErro(frase("Não foi possível enviar a pergunta."));
      if (response.ok) setPergunta("");
      const history = await fetch("/api/teste-simples", { cache: "no-store" });
      if (history.ok) {
        const saved = await history.json();
        setHistorico(Array.isArray(saved.registros) ? saved.registros : []);
      }
    } catch {
      setErro(frase(controller.signal.aborted ? "A espera foi cancelada." : "Não foi possível enviar a pergunta."));
      fetch("/api/teste-simples", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((body) => {
        if (body && Array.isArray(body.registros)) setHistorico(body.registros);
      }).catch(() => {});
    } finally {
      window.clearTimeout(limite);
      if (cancelador.current === controller) cancelador.current = null;
      setAguardando(false);
    }
  };

  // um cartão por pergunta, a mais nova primeiro; a recém-enviada entra mesmo antes de a leitura trazê-la
  const exibe = (registro: RegistroTesteSimples) => {
    const estado = ESTADO[registro.estado];
    const pendencias = faltas(registro);
    const resposta = registro.resposta
      || (registro.estado === "sem retorno"
        ? frase("O fim desta pergunta não foi gravado: o painel parou ou o prazo passou. Envie de novo para ter a resposta.")
        : traduz(registro.motivo ?? ""));
    const sup = registro.supervisor;
    const wk = registro.worker;
    return (
      <article key={registro.id} className="pergunte-cartao pergunte-item">
        <div className="pergunte-topo">
          <span className="pergunte-estado" data-cor={estado.cor}>{frase(estado.rotulo)}</span>
          <time dateTime={registro.em}>{dateTime(registro.em)}</time>
        </div>
        <h3>{registro.pergunta}</h3>
        <p id={`resposta-${registro.id}`} tabIndex={-1} className="pergunte-resposta" data-vazia={resposta ? undefined : ""}>{resposta || frase("Aguardando a resposta.")}</p>
        <dl className="pergunte-quem">
          {(sup?.especialista || sup?.dispatch) && (
            <div><dt>{frase("Supervisor")}</dt><dd>{sup?.especialista}{sup?.dispatch && <small>{sup.dispatch}</small>}</dd></div>
          )}
          {(wk?.especialista || wk?.dispatch) && (
            <div><dt>{frase("Primeiro Worker")}</dt><dd>{wk?.especialista}{wk?.dispatch && <small>{wk.dispatch}</small>}</dd></div>
          )}
          {([
            ["Até o supervisor", registro.tempos?.supervisorMs],
            ["Até o primeiro worker", registro.tempos?.primeiroWorkerMs],
            ["Até a resposta", registro.tempos?.respostaMs],
          ] as const).map(([chave, ms]) => typeof ms === "number" && (
            <div key={chave}><dt>{frase(chave)}</dt><dd>{tempo(ms)}</dd></div>
          ))}
        </dl>
        {pendencias.length > 0 && <p className="pergunte-falta">{t("Sem registro de: {itens}", { itens: pendencias.join(", ") })}</p>}
      </article>
    );
  };

  const lista = atual && !historico.some((registro) => registro.id === atual.id) ? [atual, ...historico] : historico;
  return (
    <main className="pergunte">
      <header className="pergunte-cab">
        <h1>{frase("Pergunte à Factory")}</h1>
        <p>{frase("Faça uma pergunta pelo fluxo atual da Factory.")}</p>
      </header>
      <form className="pergunte-form pergunte-cartao" onSubmit={enviar}>
        <label htmlFor="teste-simples-pergunta">{frase("Pergunta")}</label>
        <textarea
          id="teste-simples-pergunta"
          aria-label={frase("Pergunta")}
          value={pergunta}
          onChange={(event) => setPergunta(event.target.value)}
          placeholder={frase("Escreva sua pergunta")}
          maxLength={16_000}
          rows={5}
          required
          disabled={aguardando}
        />
        <div className="pergunte-acoes">
          {aguardando && <button type="button" onClick={() => cancelador.current?.abort()}>{frase("Cancelar espera")}</button>}
          <button type="submit" disabled={aguardando || !pergunta.trim()}>{frase("Enviar")}</button>
        </div>
      </form>
      <PercursoPergunta registro={percursoRegistro} />
      {erro && <p role="alert">{erro}</p>}
      <section aria-labelledby="teste-simples-historico">
        <h2 id="teste-simples-historico">{frase("Histórico")}</h2>
        <div className="pergunte-historico">
          {lista.length ? lista.map(exibe) : <p>{frase("Ainda não há perguntas registradas.")}</p>}
        </div>
      </section>
    </main>
  );
}
