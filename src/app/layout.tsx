import type { ReactNode } from "react"
import { cookies } from "next/headers"
import { Geist, Geist_Mono } from "next/font/google"
import { Announcer } from "@/components/Announcer"
import { ProvenanceProvider }from "@/components/Provenance"
import { Stale } from "@/components/data"
import { Abas, ThemeButton } from "@/components/ThemeButton"
import { Caminho, CaminhoProvider } from "@/components/Caminho"
import { COOKIE_TEMA, lerTema } from "@/lib/tema"
import "./globals.css"

export const metadata = { title: "Agent Observatory" }
// o nonce da CSP muda a cada requisição: nada de HTML pré-gerado
export const dynamic = "force-dynamic"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export default async function RootLayout({ children }: { children: ReactNode }) {
  // a escolha vem no cookie: o servidor já entrega a página no tema escolhido (sem piscar)
  const escolha = lerTema((await cookies()).get(COOKIE_TEMA)?.value)
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`} data-theme={escolha}>
      <body>
        <CaminhoProvider>
          <header className="top">
            <strong><a className="marca" href="/">Agent Observatory</a></strong>
            <Abas />
            <ThemeButton escolha={escolha} />
          </header>
          <Caminho />
          <Announcer />
          <div className="shell" data-testid="shell">
            <Stale />
            <ProvenanceProvider>{children}</ProvenanceProvider>
          </div>
        </CaminhoProvider>
      </body>
    </html>
  )
}
