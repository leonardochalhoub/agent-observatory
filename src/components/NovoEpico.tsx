"use client";
// O diálogo "Novo épico" da aba Agile. Vai dentro de `.agile`: as cores vêm das variáveis de lá.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useBusca } from "./data";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";

interface Epico { chave: string; factory: string; nome: string; cor: string }

const CORES: [string, Chave][] = [["terracota", "Terracota"], ["petroleo", "Petróleo"], ["ocre", "Ocre"], ["ameixa", "Ameixa"], ["oliva", "Oliva"], ["ardosia", "Ardósia"], ["rosa", "Rosa"], ["pedra", "Pedra"]];
const PRAZO_MS = 30_000;

/** Nome sem acentos e em minúsculas, para comparar. */
const igual = (nome: string) => nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** A cor menos usada na factory; no empate, a primeira da lista. */
function menosUsada(epicos: Epico[], factory: string): string {
  /** Quantos épicos da factory já usam a cor. */
  const usos = (cor: string) => epicos.filter((e) => e.factory === factory && e.cor === cor).length;
  return CORES.map(([cor]) => cor).reduce((a, b) => (usos(b) < usos(a) ? b : a));
}

/** Lê os épicos; status de erro ou demora lança. */
async function lerEpicos(): Promise<Epico[]> {
  const r = await fetch("/api/agile", { signal: AbortSignal.timeout(PRAZO_MS) });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { epicos: Epico[] }).epicos;
}

interface Props {
  aberto: boolean;
  factory: { id: string; nome: string };
  /** só quando o épico nasce numa tarefa */
  tarefa?: { numero: number; antes: string | null };
  /** `chave` vem vazia se o épico foi criado e a releitura falhou */
  aoFechar: (epicoNovo: { chave: string; nome: string } | null) => void;
}

/** Diálogo de épico novo, só quando aberto. */
export function NovoEpico(props: Props) {
  return props.aberto ? <Dialogo {...props} /> : null;
}

/** Formulário do épico novo, com nome conferido contra os existentes e cor sugerida; falha é avisada. */
function Dialogo({ factory, tarefa, aoFechar }: Props) {
  useIdioma();
  const { data } = useBusca<{ epicos: Epico[] }>("/api/agile");
  const [nome, setNome] = useState("");
  const [objetivo, setObjetivo] = useState("");
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [erro, setErro] = useState<"vazio" | "repetido" | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [gravando, setGravando] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const montado = useRef(true);
  const cor = escolhida ?? menosUsada(data?.epicos ?? [], factory.id);

  useEffect(() => {
    montado.current = true;
    if (!dialogo.current?.open) dialogo.current?.showModal();
    campo.current?.focus();
    return () => {
      montado.current = false;
    };
  }, []);

  /** Marca o nome como vazio ou repetido e devolve o foco. */
  const recusa = (motivo: "vazio" | "repetido") => {
    setErro(motivo);
    campo.current?.focus();
  };

  /** Confere o nome numa lista fresca e cria o épico. */
  const cria = async (ev: FormEvent) => {
    ev.preventDefault();
    const limpo = nome.trim();
    setFalhou(false);
    setErro(null);
    if (!limpo) return recusa("vazio");
    setGravando(true);
    try {
      // lista fresca: o nome é conferido contra o que existe agora
      const epicos = await lerEpicos();
      if (!montado.current) return;
      if (epicos.some((e) => e.factory === factory.id && igual(e.nome) === igual(limpo))) {
        setGravando(false);
        return recusa("repetido");
      }
      const r = await fetch("/api/agile/epicos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          factory: factory.id,
          nome: limpo,
          objetivo: objetivo.trim(),
          cor: escolhida ?? menosUsada(epicos, factory.id),
          ...(tarefa && { tarefa: tarefa.numero, antes: tarefa.antes }),
        }),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (!r.ok) throw new Error(String(r.status));
      // já foi gravado: falha na releitura não pode pedir para criar de novo
      const depois = await lerEpicos().catch(() => []);
      if (!montado.current) return;
      const chave = depois.find((e) => e.factory === factory.id && e.nome === limpo)?.chave ?? "";
      dialogo.current?.close();
      aoFechar({ chave, nome: limpo });
    } catch {
      if (!montado.current) return;
      setGravando(false);
      setFalhou(true);
      // o botão desligado perdeu o foco: ele volta para dentro do diálogo
      campo.current?.focus();
    }
  };

  return (
    <dialog ref={dialogo} className="agile-dialogo" aria-labelledby="ne-t" onClose={() => aoFechar(null)}>
      <form onSubmit={cria}>
        <h2 id="ne-t">{t("Novo épico")}</h2>
        <p>{factory.nome}</p>
        <label className="rotulo" htmlFor="ne-nome">{t("Nome do épico")}</label>
        <input
          ref={campo}
          id="ne-nome"
          maxLength={70}
          placeholder={t("O que muda para quem usa")}
          autoComplete="off"
          readOnly={gravando}
          value={nome}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "ne-erro" : undefined}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(null);
          }}
        />
        {erro && (
          <div className="erro" id="ne-erro" role="alert">
            {erro === "vazio" ? t("Dê um nome ao épico.") : t("{factory} já tem um épico com este nome.", { factory: factory.nome })}
          </div>
        )}
        <label className="rotulo" htmlFor="ne-obj">{t("Objetivo")}</label>
        <textarea id="ne-obj" rows={2} maxLength={300} placeholder={t("Por que isso existe")} readOnly={gravando} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} />
        <span className="rotulo" id="ne-cor">{t("Cor")}</span>
        <div className="agile-cores" role="radiogroup" aria-labelledby="ne-cor">
          {CORES.map(([valor, chave]) => (
            <label key={valor} data-cor-epico={valor} title={t(chave)}>
              <input type="radio" name="cor" value={valor} aria-label={t(chave)} checked={cor === valor} onChange={() => setEscolhida(valor)} />
              <i>
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </i>
            </label>
          ))}
        </div>
        {falhou && (
          <div className="campo-falha" role="alert">
            <span>{t("Não consegui criar o épico.")}</span>
            <button type="submit">{t("Tentar de novo")}</button>
          </div>
        )}
        <div className="pe">
          <button type="button" onClick={() => dialogo.current?.close()}>{t("Cancelar")}</button>
          <button type="submit" disabled={gravando}>{t("Criar épico")}</button>
        </div>
      </form>
    </dialog>
  );
}
