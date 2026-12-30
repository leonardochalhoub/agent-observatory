import type { ReactNode } from "react"
import { cookies } from "next/headers"
import { Fraunces, Geist, Geist_Mono } from "next/font/google"
import { Announcer } from "@/components/Announcer"
import { ProvenanceProvider }from "@/components/Provenance"
import { Abas, ThemeButton } from "@/components/ThemeButton"
import { CaminhoProvider } from "@/components/Caminho"
import { FactoryNoTopo } from "@/components/FactoryNoTopo"
import { COOKIE_LOGO, COOKIE_TEMA, lerTema } from "@/lib/tema"
import { COOKIE_IDIOMA, IDIOMAS, lerIdioma } from "@/lib/idioma"
import { IdiomaProvider, SeletorDeIdioma } from "@/components/Idioma"
import { Marca } from "@/components/Marca"
import { Titulo } from "@/components/Titulo"
import { idiomaDoFuso } from "@/server/pais"
import { lerDeclaracao } from "@/server/factories"
import { Rodape } from "@/components/Rodape"
import pkg from "../../package.json"
import "./globals.css"

// o nonce da CSP muda a cada requisição: nada de HTML pré-gerado
export const dynamic = "force-dynamic"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })
const fraunces = Fraunces({ subsets: ["latin"], axes: ["opsz"], variable: "--font-fraunces" })

/** Moldura de todas as telas: cabeçalho, faixa da factory e rodapé, já no tema e no idioma do cookie; sem cookie de idioma, vale o do país do fuso deste computador. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  // a escolha vem no cookie: o servidor já entrega a página no tema escolhido (sem piscar)
  const jar = await cookies()
  const escolha = lerTema(jar.get(COOKIE_TEMA)?.value)
  // o idioma escolhido vem no cookie; sem ele, vale o do país do fuso do computador (o servidor já entrega a página nele, sem JavaScript também)
  const idioma = lerIdioma(jar.get(COOKIE_IDIOMA)?.value, idiomaDoFuso(Intl.DateTimeFormat().resolvedOptions().timeZone))
  // os nomes vão no HTML: a lista da faixa abre sem esperar as contas de /api/factories (do servidor saem só id e nome)
  const fabricas = lerDeclaracao().declaradas.map(({ id, nome }) => ({ id, nome }))
  return (
    <html lang={IDIOMAS[idioma].lang} suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable}`} data-theme={escolha}>
      <body>
        <IdiomaProvider inicial={idioma}>
          <CaminhoProvider>
            <Titulo />
            <header className="top">
              <Marca inicial={jar.has(COOKIE_LOGO)} />
              <Abas />
              <SeletorDeIdioma />
              <ThemeButton escolha={escolha} />
            </header>
            <FactoryNoTopo fabricas={fabricas} />
            <Announcer />
            <div className="shell" data-testid="shell">
              <ProvenanceProvider>{children}</ProvenanceProvider>
            </div>
            <Rodape versao={pkg.version} atualizadoEm={process.env.OBS_ATUALIZADO_EM!} />
          </CaminhoProvider>
        </IdiomaProvider>
      </body>
    </html>
  )
}
