import type { ReactNode } from "react";
import { FonteDoIndicador } from "./Provenance";
import { t } from "@/lib/idioma";
import { horasDePessoa, int, NO_DATA, usd } from "./format";

/** Nano-dólares por centavo: `usd` recebe nano-dólar, e a faixa guarda centavos (os dois fecham no servidor). */
const NANO_POR_CENTAVO = 10_000_000;
/** Converte centavos de dólar em nano dólar e devolve o valor formatado para a tela. */
const usdDeCentavos = (centavos: number) => usd(centavos * NANO_POR_CENTAVO);

/** Um bloco da faixa: horas (`null` quando falta o dado) e centavos de US$ (`null` quando o custo não se calcula). */
export interface Parte {
  horas: number | null;
  centavos: number | null;
}

/**
 * Os blocos da faixa, já fechados pelo servidor (`origens`). Dentro de uma factory, `semVinculo` é a parcela global e fica
 * fora do total dela. `aberto` é tempo parado: só horas, fora da soma.
 */
export interface DadosDaFaixa {
  agentes: Parte;
  conversas: Parte;
  semVinculo: Parte;
  total: Parte;
  aberto: number | null;
  daFactory: boolean;
}

/** Endereço da lista de cada parte; sem ele, o número não é link. */
export interface ListasDaFaixa {
  agentes?: string;
  conversas?: string;
  total?: string;
  semVinculo?: string;
}

type Id = "agentes" | "conversas" | "semVinculo" | "total" | "aberto";

/** O nome de uma parte com horas: o custo, ou o motivo de faltar. Sem horas, diz que o período não tem dado. */
function comCusto(parte: Parte, custa: (valor: string) => string, semCusto: string): string {
  if (parte.horas === null) return t("sem dado neste período");
  return parte.centavos === null ? semCusto : custa(usdDeCentavos(parte.centavos));
}

/** Um bloco: a marca, o número (com unidade quando há), e o nome com o custo embaixo. Sem dado, a palavra no lugar do número. */
function BlocoDeTempo({ id, valor, nome, carregando, lista, detalhe }: { id: Id; valor: number | null; nome: string; carregando: boolean; lista?: string; detalhe?: ReactNode }) {
  // carregando: a barra no lugar do número, na mesma geometria
  let numero: ReactNode;
  if (carregando) numero = <span className="esqueleto" aria-hidden="true" />;
  else if (valor === null) numero = t(NO_DATA);
  else numero = lista ? <a className="abre" href={lista}>{int(valor)}</a> : int(valor);
  return (
    <div className="tempo-bloco" data-testid={`tempo-${id}`}>
      <span className="tempo-medida"><span className={`tempo-marca ${id}`} aria-hidden="true" /><span className="tempo-numero">{numero}</span>{!carregando && valor !== null && <span className="tempo-unidade">h</span>}</span>
      <span className="tempo-nome">{nome}</span>
      {detalhe}
    </div>
  );
}

/** A faixa "Tempo dos agentes": agentes, conversas, sem vínculo, total e tempo aberto numa linha, com metadados e explicação. */
export function TempoDosAgentes({ dados, listas = {}, periodo, factory, fontesHref, horaDaLeitura }: { dados: DadosDaFaixa | null; listas?: ListasDaFaixa; periodo: string; factory: string; fontesHref: string; horaDaLeitura?: string | null }) {
  const carregando = dados === null;
  const daFactory = dados?.daFactory ?? false;
  // os pedaços da barra, proporcionais às horas: agentes, conversas e tempo aberto. Sem agentes ou sem aberto, não há barra;
  // hora zero (ou sem dado) não tem pedaço
  const pedacos =
    dados && dados.agentes.horas !== null && dados.aberto !== null
      ? [
          { id: "agentes", horas: dados.agentes.horas },
          { id: "conversas", horas: dados.conversas.horas },
          { id: "aberto", horas: dados.aberto },
        ].filter((p): p is { id: string; horas: number } => p.horas !== null && p.horas > 0)
      : [];
  // o custo de conversas na explicação; sem custo calculado, diz por que falta (nunca zero)
  const custoDasConversas = dados && dados.conversas.centavos !== null ? usdDeCentavos(dados.conversas.centavos) : null;

  // os nomes: o custo do FinOps no rótulo; sem custo calculado, diz por que falta; carregando, só o nome da parte
  const nomeAgentes = !dados ? t("agentes trabalhando") : comCusto(dados.agentes, (u) => t("agentes trabalhando · custa {usd}", { usd: u }), t("agentes trabalhando · custo não calculado"));
  const nomeConversas = !dados ? t("conversas") : comCusto(dados.conversas, (u) => t("conversas · custa {usd}", { usd: daFactory ? u : u.replace("US$ ", "US$\u00a0") }), t("conversas · custo não calculado"));
  const nomeSemVinculo = !dados
    ? t("sem vínculo")
    : daFactory
      ? comCusto(dados.semVinculo, (u) => t("sem vínculo · fora desta factory · custa {usd}", { usd: u }), t("sem vínculo · fora desta factory · custo não calculado"))
      : dados.semVinculo.horas === null
        ? t("sem dado neste período")
        : dados.semVinculo.centavos === null
          ? t("sem vínculo · custo não calculado")
          : <>{t("sem vínculo ·")}{" "}<span className="tempo-custo">{usdDeCentavos(dados.semVinculo.centavos)}</span></>;
  const nomeTotal = !dados ? t("total") : comCusto(dados.total, (u) => t("total · custa {usd}", { usd: u }), t("total · custo não calculado"));
  const nomeAberto = dados && dados.aberto === null ? t("sem dado neste período") : t("tempo só aberto · não custa");
  const horasSemVinculo = dados?.semVinculo.horas ?? null;
  const detalheSemVinculo = dados && (
    <div className={daFactory ? "tempo-sem-vinculo" : "tempo-sem-vinculo tempo-sem-vinculo-global"} data-testid="tempo-semVinculo">
      <span className="tempo-marca semVinculo" aria-hidden="true" />
      {!daFactory && horasSemVinculo !== null && <>{t("Dessas conversas,")}{" "}</>}
      <span className="tempo-medida">
        <span className="tempo-sem-vinculo-valor">
          {horasSemVinculo === null ? t(NO_DATA) : listas.semVinculo ? <a className="abre" href={listas.semVinculo}>{int(horasSemVinculo)}</a> : int(horasSemVinculo)}
        </span>
        {horasSemVinculo !== null && <>{" "}<span className="tempo-unidade">h</span></>}
      </span>{" "}
      <span className="tempo-sem-vinculo-texto">{nomeSemVinculo}</span>
    </div>
  );

  return (
    <section className="tempos" data-testid="tempos-faixa" aria-busy={carregando}>
      <h2>
        {t("Tempo dos agentes")} ·{" "}
        {carregando ? <span className="esqueleto" aria-hidden="true" /> : horasDePessoa(dados?.agentes.horas ?? null)}
      </h2>
      <div className="tempo-partes">
        <BlocoDeTempo id="agentes" valor={dados?.agentes.horas ?? null} nome={nomeAgentes} carregando={carregando} lista={listas.agentes} />
        <BlocoDeTempo id="conversas" valor={dados?.conversas.horas ?? null} nome={nomeConversas} carregando={carregando} lista={listas.conversas} detalhe={!daFactory ? detalheSemVinculo : undefined} />
        <BlocoDeTempo id="total" valor={dados?.total.horas ?? null} nome={nomeTotal} carregando={carregando} lista={listas.total} />
        <BlocoDeTempo id="aberto" valor={dados?.aberto ?? null} nome={nomeAberto} carregando={carregando} />
      </div>
      {daFactory && detalheSemVinculo}
      <FonteDoIndicador
        nome={t("Tempo dos agentes")}
        cartao="tempo"
        valor={dados?.agentes.horas == null ? null : horasDePessoa(dados.agentes.horas)}
        periodo={periodo}
        factory={factory}
        significado={t("Horas de trabalho e de conversas por origem, com o tempo só aberto separado.")}
        fonteLocal={{ rule: "As horas e os centavos são rateados por origem. O tempo só aberto fica fora do total.", note: "Registros de trabalho de agentes e conversas" }}
        horaDaLeitura={horaDaLeitura}
        href={listas.agentes}
        fontesHref={fontesHref}
        rotuloBotao={t("Explicar os três tempos")}
        classeBotao="tempo-explica"
        detalhes={
          <div data-testid="tempo-explicacao">
            <p>{t("Agentes trabalhando: WORKERS e SUPERVISORES em tarefas das factories. Custa.")}</p>
            {daFactory ? (
              <>
                <p>{t("Conversas: só entra a conversa ligada por vínculo comprovado a uma tarefa desta factory.")}</p>
                <p>{t("Sem vínculo: conversa que não tem tarefa de factory, de todas as factories. Não entra no total desta factory.")}</p>
              </>
            ) : (
              <>
                <p>
                  {custoDasConversas === null
                    ? t("Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custo não calculado.")
                    : t("Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custa {usd}; o valor é o do FinOps no mesmo período.", { usd: custoDasConversas })}
                </p>
                <p>{t("Sem vínculo: conversa que não tem tarefa de factory. Ela entra em conversas e no total.")}</p>
              </>
            )}
            <p>{t("Tempo só aberto: sessão aberta e parada, sem ninguém trabalhando. Não custa.")}</p>
          </div>
        }
      />
      {/* sempre no DOM, com ou sem pedaços: os 4 px de altura (abaixo de 984 px, no fluxo) não mudam quando o número chega */}
      <div className="tempo-barra" aria-hidden="true">
        {pedacos.map((p) => (
          <span key={p.id} className={p.id} style={{ flexGrow: p.horas }} />
        ))}
      </div>
    </section>
  );
}
