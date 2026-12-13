"use client";
import { createElement, useEffect, useId, useState, useSyncExternalStore } from "react";

const RETRY_MS = 2000;
const TIMEOUT_MS = 10_000;

/** Tudo de uma busca montada. `version` é o último aviso ao vivo recebido; `waiting`, pedido ou nova tentativa pendente; `revision` sobe quando a resposta muda. */
type Search = { url: string; data: unknown; revision: number; failed: boolean; waiting: boolean; version: number; run: () => void };

// o único store: a tela lê o seu registro e o aviso global sai dos mesmos registros
const records = new Map<string, Search>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const emit = () => listeners.forEach((l) => l());
const patch = (key: string, next: Partial<Search>) => {
  records.set(key, { ...records.get(key)!, ...next });
  emit();
};

/** Aviso único no layout: algum número na tela pode estar velho. */
export function Stale() {
  const stale = useSyncExternalStore(subscribe, () => [...records.values()].some((r) => r.failed), () => false);
  return stale ? createElement("p", { role: "alert", className: "stale" }, "Dados desatualizados: a busca falhou. Tentando de novo…") : null;
}

/** Muda quando alguma busca montada recebe dado diferente do anterior (dado bruto, não o texto exibido). */
export function useRevision(): number {
  return useSyncExternalStore(subscribe, () => [...records.values()].reduce((sum, r) => sum + r.revision, 0), () => 0);
}

/** Sobe a cada aviso do servidor (SSE). */
export function useLive(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const source = new EventSource("/api/stream");
    const bump = () => setVersion((v) => v + 1);
    source.addEventListener("change", bump);
    // o servidor não repete avisos perdidos: ao reconectar, busca tudo de novo
    let lost = false;
    source.addEventListener("error", () => (lost = true));
    source.addEventListener("open", () => {
      if (lost) bump();
      lost = false;
    });
    return () => source.close();
  }, []);
  return version;
}

/** JSON de uma rota local. Ao recarregar a mesma URL, mantém o que já estava na tela. */
export function useJson<T>(url: string | null, version = 0): T | null {
  const key = useId();
  const record = useSyncExternalStore(subscribe, () => records.get(key), () => undefined);

  useEffect(() => {
    if (!url) return;
    let dropped = false;
    let request: AbortController;
    let retry: ReturnType<typeof setTimeout>;
    const run = async () => {
      const served = records.get(key)!.version;
      patch(key, { waiting: true });
      request = new AbortController();
      const limit = setTimeout(() => request.abort(), TIMEOUT_MS);
      try {
        const r = await fetch(url, { signal: request.signal });
        if (!r.ok) throw new Error(String(r.status));
        const data: unknown = await r.json();
        if (dropped) return;
        const { data: before, revision } = records.get(key)!;
        const changed = before !== null && JSON.stringify(before) !== JSON.stringify(data);
        patch(key, { data, revision: changed ? revision + 1 : revision, failed: false, waiting: false });
        // houve aviso no meio do pedido: busca mais uma vez
        if (records.get(key)!.version !== served) run();
      } catch {
        if (dropped) return;
        patch(key, { failed: true });
        retry = setTimeout(run, RETRY_MS);
      } finally {
        clearTimeout(limit);
      }
    };
    records.set(key, { url, data: null, revision: 0, failed: false, waiting: false, version, run });
    run();
    // outra URL descarta tudo de uma vez (resposta, falha e espera)
    return () => {
      dropped = true;
      request.abort();
      clearTimeout(retry);
      records.delete(key);
      emit();
    };
  }, [key, url]);

  // aviso novo não cancela o pedido em andamento
  useEffect(() => {
    const current = records.get(key);
    if (!current || current.version === version) return;
    patch(key, { version });
    if (!current.waiting) current.run();
  }, [key, version]);

  // até o efeito trocar o registro, o da URL anterior não é mostrado
  return record?.url === url ? (record.data as T | null) : null;
}
