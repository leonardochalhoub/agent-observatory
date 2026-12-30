// Bloco "O que entra e o que sai" (T-20261222-camadas-primeiro e camadas-fundo): tudo, factory, tarefa, agente (as chamadas de 25 em 25)
// e o gráfico no tempo. Clique ou Enter desce; Esc e "Voltar" sobem. A conta vem da leitura da página.
import { useEffect, useRef, useState } from "react";
import { especialistaRotulo, papelNaTela, type Papel } from "@/lib/papel";
import type { Camadas, Caminho, Chamada, Execucao, Linha, Soma } from "@/server/camadas";
import { dateTime, dolar, int, nomeNaTela, traduzTk, tk } from "../format";
import { CamadasGrafico } from "./camadas-grafico";

/** Quantas linhas (de tudo, factory e tarefa) aparecem antes de "Ver todas (n)". As chamadas vêm de 25 em 25 do servidor. */
const LIMITE = 8;
const CHAMADAS_POR_PAGINA = 25;
/** Nome de um nível ou de uma linha no idioma da tela: primeiro o que o servidor montou numa execução, depois o texto de interface. */
const nomeDe = (nome: string) => traduzTk(nomeNaTela({ name: nome }));
/** O mesmo para uma linha: a de tarefa (número, no nível da factory) é título, que é dado e sai como veio. */
const nomeDaLinha = (nivel: string, l: { id: number | string; nome: string }) => (nivel === "factory" && typeof l.id === "number" ? l.nome : nomeDe(l.nome));
/** Foco na primeira linha do nível que chegou (quando a pessoa desce). */
const PRIMEIRA = "primeira";
const TUDO = "tudo";
const SEM_FACTORY = "sem-factory";

interface Props {
  periodo: string;
  dados: Camadas | null;
  /** a leitura do nível pedido ainda não chegou */
  carregando: boolean;
  paginaPedida: number;
  irDePagina: (n: number) => void;
  /** a factory escolhida na página (corta tudo, como o FinOps); `null` sem factory */
  factory: string | null;
  /** o nível do endereço (`tudo`, `f<id>`, `f<id>.fora`, `t<n>` ou `a<n>`); `null` sem parâmetro */
  camada: string | null;
  /** grava o nível no endereço (sem mexer em `factory` nem em `tarefa`) */
  mudaCamada: (camada: string) => void;
  /** leva a página a um intervalo (o gráfico usa com um dia só) */
  irPara: (ini: string, fim: string) => void;
}

/** Tokens que entraram: novos, gravados no cache e relidos; `null` se falta alguma contagem. */
const entrou = (l: Pick<Soma, "nova" | "gravada" | "relida">) =>
  l.nova === null || l.gravada === null || l.relida === null ? null : l.nova + l.gravada + l.relida;
/** Tokens do total: entrou mais o que saiu; `null` se falta alguma parcela. */
const total = (l: Pick<Soma, "nova" | "gravada" | "relida" | "sai">) => {
  const e = entrou(l);
  return e === null || l.sai === null ? null : e + l.sai;
};
/** O valor como porcentagem do máximo. */
const pct = (v: number, m: number) => `${(v / m) * 100}%`;

/** O endereço (`camada`) de um item do caminho; "Fora de tarefa" leva a factory que está antes dele. */
export function enderecoDe(item: Caminho, caminho: Caminho[]): string {
  if (item.nivel === "tudo") return TUDO;
  if (item.nivel === "factory") return `f${item.id}`;
  if (item.nivel === "tarefa") return `t${item.id}`;
  if (item.nivel === "agente") return `a${item.id}`;
  const fabrica = caminho.find((c) => c.nivel === "factory");
  return `f${fabrica?.id ?? ""}.fora`;
}

/** O endereço do nível de cima (o pai do último item do caminho); sem pai, tudo. */
function enderecoDoPai(caminho: Caminho[]): string {
  const pai = caminho[caminho.length - 2];
  return pai ? enderecoDe(pai, caminho) : TUDO;
}

/** O endereço para onde desce a linha clicada; `null` quando a linha não desce ("Sem factory", e a chamada). */
function descidaDa(dados: Camadas, id: number | string): string | null {
  if (dados.nivel === "tudo") return id === SEM_FACTORY ? null : `f${id}`;
  if (dados.nivel === "factory") {
    if (id !== "fora") return `t${id}`;
    const fabrica = dados.caminho.find((c) => c.nivel === "factory");
    return `f${fabrica?.id ?? ""}.fora`;
  }
  if (dados.nivel === "tarefa") return `a${id}`;
  return null;
}

/** "O que entra e o que sai", descendo de factory até chamada. Carregando e período sem dado aparecem como tais. */
export function CamadasEntraSai({ periodo, dados, factory, camada, mudaCamada, irPara, paginaPedida, irDePagina, carregando }: Props) {
  const nivelPedido = camada ?? (factory ? `f${factory}` : TUDO);

  // "Ver todas" vale só para o nível em que foi pedido; voltar de nível não o fecha sem querer
  const [todasDe, setTodasDe] = useState<string | null>(null);
  const todas = todasDe === nivelPedido;
  // a chamada aberta no lugar (uma de cada vez)
  const [aberta, setAberta] = useState<number | null>(null);
  // o nível de onde a pessoa desceu (id e posição na lista), para devolver o foco a ele ao subir
  const origem = useRef<{ id: string; posicao: number } | null>(null);
  // linha a focar quando a resposta do nível novo chega
  const foco = useRef<{ nivel: string; id: string } | null>(null);
  useEffect(() => {
    const alvo = foco.current;
    if (alvo === null || dados === null) return;
    // só a resposta do nível pedido consome o foco
    if (enderecoDe(dados.caminho[dados.caminho.length - 1]!, dados.caminho) !== alvo.nivel) return;
    foco.current = null;
    const id = alvo.id === PRIMEIRA ? dados.linhas[0]?.id : alvo.id;
    if (id !== undefined) document.querySelector<HTMLElement>(`#camadas [data-linha="${CSS.escape(String(id))}"]`)?.focus();
  }, [dados]);

  const pai = dados ? enderecoDoPai(dados.caminho) : TUDO;
  /** Desce um nível e guarda de onde saiu, para devolver o foco na volta. */
  const desce = (endereco: string, id: number | string, posicao: number) => {
    origem.current = { id: String(id), posicao };
    foco.current = { nivel: endereco, id: PRIMEIRA };
    setAberta(null);
    mudaCamada(endereco);
  };
  /** Sobe um nível e marca a linha de origem para receber o foco. */
  const sobe = () => {
    // a origem pode estar depois da oitava linha: abre a lista toda, senão a linha não existe para receber o foco
    if ((origem.current?.posicao ?? 0) >= LIMITE) setTodasDe(pai);
    foco.current = { nivel: pai, id: dados ? String(dados.caminho[dados.caminho.length - 1]!.id) : PRIMEIRA };
    setAberta(null);
    mudaCamada(pai);
  };

  return (
    <section
      id="camadas"
      className="camadas"
      aria-labelledby="camadas-h"
      onKeyDown={(e) => {
        if (e.key === "Escape" && nivelPedido !== TUDO) sobe();
      }}
    >
      <h2 id="camadas-h">{tk("O que entra e o que sai")}</h2>
      <p className={nivelPedido === TUDO ? undefined : "camadas-so-leitor"}>{tk("Token é o pedaço de texto que o modelo lê ou escreve, e é por ele que se cobra. Ele relê o contexto a cada passo: por isso lê muito mais do que escreve.")}</p>
      <ul className="camadas-legenda" aria-label={tk("Entrou")}>
        <li><span className="camadas-sw camadas-sw-novo" aria-hidden="true" />{tk("novo")}</li>
        <li><span className="camadas-sw camadas-sw-gravado" aria-hidden="true" />{tk("gravado no cache")}</li>
        <li><span className="camadas-sw camadas-sw-relido" aria-hidden="true" />{tk("relido do cache")}</li>
        <li><span className="camadas-sw camadas-sw-saiu" aria-hidden="true" />{tk("Saiu")}</li>
      </ul>

      {carregando ? (
        <div className="camadas-corpo" data-carregando="true">
          <p role="status">{tk("Carregando")}</p>
        </div>
      ) : dados === null ? (
        <div className="camadas-sem-dado" data-sem-dado="true" role="status">
          <p>{tk("Não há dado neste período para este nível")}</p>
          {nivelPedido !== TUDO && <button type="button" onClick={sobe}>{tk("Voltar")}</button>}
        </div>
      ) : (
        <>
          <Corpo
            periodo={periodo}
            dados={dados}
            todas={todas}
            setTodas={(v) => setTodasDe(v ? nivelPedido : null)}
            desce={desce}
            sobe={sobe}
            mudaCamada={mudaCamada}
            aberta={aberta}
            setAberta={setAberta}
            pagina={dados.pagina ?? 1}
            irDePagina={irDePagina}
          />
          <CamadasGrafico buckets={dados.noTempo ?? []} hora={periodo === "dia" || periodo === "ontem" || periodo === "24h"} irPara={irPara} />
          <Faixa dados={dados} todas={todas} />
        </>
      )}
    </section>
  );
}

interface CorpoProps {
  periodo: string;
  dados: Camadas;
  todas: boolean;
  setTodas: (v: boolean) => void;
  desce: (endereco: string, id: number | string, posicao: number) => void;
  sobe: () => void;
  mudaCamada: (camada: string) => void;
  aberta: number | null;
  setAberta: (id: number | null) => void;
  pagina: number;
  irDePagina: (n: number) => void;
}

/** O caminho até o nível aberto e as linhas dele (oito até "Ver todas"); nas chamadas, as páginas. */
function Corpo({ periodo, dados, todas, setTodas, desce, sobe, mudaCamada, aberta, setAberta, pagina, irDePagina }: CorpoProps) {
  const { nivel, caminho, linhas } = dados;
  const agente = nivel === "agente";
  const visiveis = agente || todas ? linhas : linhas.slice(0, LIMITE);
  // o eixo comum começa no zero e vai até a maior linha que entrou; o que saiu tem a própria faixa
  const eixo = Math.max(1, ...visiveis.map((l) => entrou(l) ?? 0));

  return (
    <div className="camadas-corpo">
      <nav aria-label={tk("Onde você está")} className="camadas-caminho">
        <ol>
          {caminho.map((c, i) => {
            const ultimo = i === caminho.length - 1;
            return (
              <li key={`${c.nivel}-${c.id}`}>
                {ultimo ? (
                  <span aria-current="page">{c.nivel === "tarefa" ? c.nome : nomeDe(c.nome)}</span>
                ) : (
                  <button type="button" onClick={() => mudaCamada(enderecoDe(c, caminho))}>{c.nivel === "tarefa" ? c.nome : nomeDe(c.nome)}</button>
                )}
              </li>
            );
          })}
        </ol>
        {nivel !== TUDO && (
          <button type="button" className="camadas-voltar" onClick={sobe}>{tk("‹ Voltar")}</button>
        )}
        <p className="leg">{tk("{n} linhas de uso no nível aberto.", { n: int(dados.total.chamadas) })}</p>
      </nav>

      {periodo === "24h" && <p className="leg">{tk("Em 24h, este total usa os dias civis inteiros de São Paulo tocados pelo período.")}</p>}
      {linhas.length === 0 ? (
        <div className="camadas-sem-dado" data-sem-dado="true" role="status">
          <p>{tk("Não há dado neste período para este nível")}</p>
          {nivel !== TUDO && <button type="button" onClick={sobe}>{tk("Voltar")}</button>}
        </div>
      ) : (
        <ul className="camadas-lista" aria-label={agente ? tk("Chamadas") : nivel === "tarefa" ? tk("Execução") : tk("Factory")}>
          {visiveis.map((item, posicao) => (
            <li key={`${dados.nivel}-${String(item.id)}`} className="camadas-item">
              {agente ? (
                <LinhaDeChamada c={item as Chamada} aberta={aberta === item.id} alterna={() => setAberta(aberta === item.id ? null : (item.id as number))} eixo={eixo} />
              ) : (
                <LinhaDeNivel item={item as Linha | Execucao} nivel={nivel} eixo={eixo} desce={desce} posicao={posicao} dados={dados} />
              )}
            </li>
          ))}
        </ul>
      )}

      {!agente && !todas && linhas.length > LIMITE && (
        <button type="button" className="camadas-mais" onClick={() => setTodas(true)}>
          {tk("Ver todas ({n})", { n: linhas.length })}
        </button>
      )}

      {agente && (dados.paginas ?? 1) > 1 && <Paginas pagina={pagina} paginas={dados.paginas ?? 1} quantas={dados.quantas} irDePagina={irDePagina} />}
    </div>
  );
}

/** Linha de factory, de tarefa ou de execução: desce quando tem para onde (`descidaDa`). */
function LinhaDeNivel({ item, nivel, eixo, desce, posicao, dados }: { item: Linha | Execucao; nivel: string; eixo: number; desce: CorpoProps["desce"]; posicao: number; dados: Camadas }) {
  const endereco = descidaDa(dados, item.id);
  const nome = nomeDaLinha(dados.nivel, item);
  const corpo = (
    <>
      <span className="camadas-nome">{nome}</span>
      <span className="camadas-total num" title={`${int(total(item))} ${tk("tokens")}`}>{int(total(item))}</span>
      <Trilhas l={item} eixo={eixo} />
      <Medidas l={item}>
      {nivel === "tarefa" && "papel" in item && (
        <>
          <span>{item.papel === null ? tk("papel não declarado") : papelNaTela(item.papel as Papel)}</span>
          <span>{item.especialista === null ? tk("especialidade não declarada") : especialistaRotulo({ especialista: item.especialista, catalogo: null })}</span>
          <span>{tk("Modelo")} <b>{item.modelos.length > 0 ? item.modelos.join(", ") : tk("modelo não registrado")}</b></span>
        </>
      )}
      </Medidas>
    </>
  );
  if (endereco === null) return <div className="camadas-linha camadas-linha-fixa" data-linha={String(item.id)}>{corpo}</div>;
  return (
    <button type="button" className="camadas-linha" data-linha={String(item.id)} onClick={() => desce(endereco, item.id, posicao)}>
      {corpo}
    </button>
  );
}

/** Uma chamada: a hora, o modelo e os números; clique ou Enter abre no lugar, com o link ao texto na aba Traces. */
function LinhaDeChamada({ c, aberta, alterna, eixo }: { c: Chamada; aberta: boolean; alterna: () => void; eixo: number }) {
  const nano = c.nanoUsd;
  return (
    <>
      <button type="button" className="camadas-linha" data-linha={String(c.id)} aria-expanded={aberta} onClick={alterna}>
        <span className="camadas-nome">{dateTime(c.em)} · {c.modelo ?? tk("modelo não registrado")}</span>
        <span className="camadas-total num">{int(total(c))}</span>
        <Trilhas l={c} eixo={eixo} />
        <span className="camadas-meta">
          <span>{tk("Entrou")} <b className="num">{int(entrou(c))}</b></span>
          <span>{tk("Saiu")} <b className="num">{int(c.sai)}</b></span>
          <span>
            {tk("Custo de tabela")}{" "}
            <b className="num">{nano === null ? tk("custo não calculado: falta o preço deste modelo") : dolar(nano / 1e9)}</b>
          </span>
          {c.semPreco > 0 && <span className="camadas-parcial">{tk("parcial")}</span>}
        </span>
      </button>
      {aberta && (
        <p className="camadas-texto">
          <a href={c.trace}>{tk("Ver o texto na aba Traces")}</a>
        </p>
      )}
    </>
  );
}

/** As trilhas de entrou (com as três cores) e de saiu, na escala do nível. */
function Trilhas({ l, eixo }: { l: Soma; eixo: number }) {
  return (
    <>
      <span className="camadas-trilha">
        <span data-barra="entrou" className="camadas-barra" style={{ width: pct(entrou(l) ?? 0, eixo) }}>
          <span className="camadas-seg camadas-seg-novo" style={{ flexGrow: l.nova ?? 0 }} />
          <span className="camadas-seg camadas-seg-gravado" style={{ flexGrow: l.gravada ?? 0 }} />
          <span className="camadas-seg camadas-seg-relido" style={{ flexGrow: l.relida ?? 0 }} />
        </span>
      </span>
      <span className="camadas-trilha camadas-trilha-fina">
        <span data-barra="saiu" className="camadas-barra camadas-barra-saiu" style={{ width: (l.sai ?? 0) > 0 ? `max(3px, ${pct(l.sai ?? 0, eixo)})` : "0%" }} />
      </span>
    </>
  );
}

/** Os números de uma linha de factory, tarefa ou execução: chamadas, ferramentas, custo e "parcial". */
function Medidas({ l, children }: { l: Soma; children?: React.ReactNode }) {
  const nano = l.nanoUsd;
  return (
    <span className="camadas-meta">
      <span>{tk("Entrou")} <b className="num">{int(entrou(l))}</b></span>
      <span>{tk("Saiu")} <b className="num">{int(l.sai)}</b></span>
      <span>{tk("Chamadas")} <b className="num">{int(l.chamadas)}</b></span>
      <span>{tk("Ferramentas")} <b className="num">{int(l.ferramentas)}</b></span>
      <span>
        {tk("Custo de tabela")}{" "}
        <b className="num">{nano === null ? tk("custo não calculado: falta o preço deste modelo") : dolar(nano / 1e9)}</b>
      </span>
      {l.semPreco > 0 && <span className="camadas-parcial">{tk("parcial")}</span>}
      {children}
    </span>
  );
}

/** Paginação das chamadas: "Próximas {n}" leva à página seguinte, com quantas chamadas ela tem. */
function Paginas({ pagina, paginas, quantas, irDePagina }: { pagina: number; paginas: number; quantas: number; irDePagina: (n: number) => void }) {
  const proximas = Math.min(CHAMADAS_POR_PAGINA, quantas - pagina * CHAMADAS_POR_PAGINA);
  return (
    <div className="camadas-paginas">
      <p>{tk("Página {n} de {m}", { n: pagina, m: paginas })}</p>
      {pagina > 1 && (
        <button type="button" data-pagina="anterior" onClick={() => irDePagina(pagina - 1)}>{tk("Anteriores {n}", { n: CHAMADAS_POR_PAGINA })}</button>
      )}
      {pagina < paginas && (
        <button type="button" data-pagina="proxima" onClick={() => irDePagina(pagina + 1)}>{tk("Próximas {n}", { n: proximas })}</button>
      )}
    </div>
  );
}

/** Faixa só do que sai, em escala própria, para as linhas que a lista mostra. */
function Faixa({ dados, todas }: { dados: Camadas; todas: boolean }) {
  // as chamadas não têm nome próprio: a faixa é das linhas de factory, de tarefa e de execução
  if (dados.nivel === "agente") return null;
  const linhas = (todas ? dados.linhas : dados.linhas.slice(0, LIMITE)) as (Linha | Execucao)[];
  if (linhas.length === 0) return null;
  const eixoSaiu = Math.max(1, ...linhas.map((l) => l.sai ?? 0));
  return (
    <div className="camadas-faixa" data-faixa="saiu" role="group" aria-labelledby="camadas-faixa-h">
      <p id="camadas-faixa-h">
        <span className="camadas-selo">{tk("outra escala")}</span> {tk("Só o que sai, em escala própria")}
      </p>
      {linhas.map((l) => (
        <div key={`${dados.nivel}-${String(l.id)}`} className="camadas-faixa-linha">
          <span className="camadas-nome">{nomeDaLinha(dados.nivel, l)}</span>
          <span className="num">{int(l.sai)}</span>
          <span className="camadas-trilha camadas-trilha-fina">
            <span className="camadas-barra camadas-barra-saiu" style={{ width: (l.sai ?? 0) > 0 ? `max(3px, ${pct(l.sai ?? 0, eixoSaiu)})` : "0%" }} />
          </span>
        </div>
      ))}
    </div>
  );
}
