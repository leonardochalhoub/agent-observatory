"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";
import type { RegistroTesteSimples } from "@/server/teste-simples";
import { PercursoPergunta } from "./PercursoPergunta";

const frase = (chave: Chave) => t(chave);
// prazo de uma pergunta em andamento: passado ele, sem envio em curso a tela para de reler; com envio, a espera é cancelada no mesmo prazo
const PRAZO_EM_CURSO_MS = 16 * 60 * 1000;

function estadoDo(estado: RegistroTesteSimples["estado"]): string {
  const chave: Record<RegistroTesteSimples["estado"], Chave> = {
    "em andamento": "Em andamento", concluido: "Concluído", falhou: "Falhou", timeout: "Timeout", cancelado: "Cancelado", ocupado: "Ocupado",
  };
  return frase(chave[estado]);
}

export function TesteSimples() {
  const { idioma } = useIdioma();
  const [pergunta, setPergunta] = useState("");
  const [historico, setHistorico] = useState<RegistroTesteSimples[]>([]);
  const [atual, setAtual] = useState<RegistroTesteSimples | null>(null);
  const [aguardando, setAguardando] = useState(false);
  const [perguntaEnviada, setPerguntaEnviada] = useState("");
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

  // com envio em curso, o percurso é só a pergunta enviada em "em andamento"; sem envio, a mais recente que não está "ocupado" (ocupado nunca é o percurso)
  const percursoRegistro = aguardando
    ? historico.find((registro) => registro.pergunta === perguntaEnviada && registro.estado === "em andamento") ?? null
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

  const exibe = (registro: RegistroTesteSimples) => (
    <article key={registro.id}>
      <time dateTime={registro.em}>{registro.em}</time>
      <p><strong>{frase("Pergunta")}</strong></p>
      <p>{registro.pergunta}</p>
      <p><strong>{frase("Resposta")}</strong></p>
      <p>{registro.resposta || registro.motivo || frase("Não medido")}</p>
      <dl>
        <dt>{frase("Estado")}</dt><dd>{estadoDo(registro.estado)}</dd>
        <dt>{frase("Supervisor")} · {frase("Dispatch")}</dt><dd>{registro.supervisor?.dispatch ?? frase("Não informado")}</dd>
        <dt>{frase("Supervisor")} · {frase("Especialista")}</dt><dd>{registro.supervisor?.especialista ?? frase("Não informado")}</dd>
        <dt>{frase("Primeiro Worker")} · {frase("Dispatch")}</dt><dd>{registro.worker?.dispatch ?? frase("Não informado")}</dd>
        <dt>{frase("Primeiro Worker")} · {frase("Especialista")}</dt><dd>{registro.worker?.especialista ?? frase("Não informado")}</dd>
        <dt>{frase("Até o supervisor")}</dt>
        <dd>{registro.tempos?.supervisorMs === null || registro.tempos?.supervisorMs === undefined ? frase("Não medido") : `${registro.tempos.supervisorMs} ${frase("ms")}`}{registro.tempos?.motivos?.supervisor && <small> — {registro.tempos.motivos.supervisor}</small>}</dd>
        <dt>{frase("Até o primeiro worker")}</dt>
        <dd>{registro.tempos?.primeiroWorkerMs === null || registro.tempos?.primeiroWorkerMs === undefined ? frase("Não medido") : `${registro.tempos.primeiroWorkerMs} ${frase("ms")}`}{registro.tempos?.motivos?.primeiroWorker && <small> — {registro.tempos.motivos.primeiroWorker}</small>}</dd>
        <dt>{frase("Até a resposta")}</dt>
        <dd>{registro.tempos?.respostaMs === null || registro.tempos?.respostaMs === undefined ? frase("Não medido") : `${registro.tempos.respostaMs} ${frase("ms")}`}{registro.tempos?.motivos?.resposta && <small> — {registro.tempos.motivos.resposta}</small>}</dd>
      </dl>
      {registro.motivo && <p><strong>{frase("Motivo")}:</strong> {registro.motivo}</p>}
    </article>
  );

  const anteriores = historico.filter((registro) => registro.id !== atual?.id);
  return (
    <main>
      <h1>{frase("Pergunte à Factory")}</h1>
      <p>{frase("Faça uma pergunta pelo fluxo atual da Factory.")}</p>
      <form onSubmit={enviar}>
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
        <button type="submit" disabled={aguardando || !pergunta.trim()}>{frase("Enviar")}</button>
        {aguardando && <button type="button" onClick={() => cancelador.current?.abort()}>{frase("Cancelar espera")}</button>}
      </form>
      <PercursoPergunta registro={percursoRegistro} />
      {erro && <p role="alert">{erro}</p>}
      {atual && exibe(atual)}
      <section aria-labelledby="teste-simples-historico">
        <h2 id="teste-simples-historico">{frase("Histórico")}</h2>
        {anteriores.length ? anteriores.map(exibe) : !atual && <p>{frase("Ainda não há perguntas registradas.")}</p>}
      </section>
    </main>
  );
}
