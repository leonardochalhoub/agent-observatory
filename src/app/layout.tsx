import type { ReactNode } from "react"
import { Geist, Geist_Mono } from "next/font/google"
import { Announcer } from "@/components/Announcer"
import { ProvenanceProvider }from "@/components/Provenance"
import { Stale } from "@/components/data"
import { Abas, ThemeButton } from "@/components/ThemeButton"
import { Caminho, CaminhoProvider } from "@/components/Caminho"
import "./globals.css"

export const metadata = { title: "Agent Observatory" }
// o nonce da CSP muda a cada requisição: nada de HTML pré-gerado
export const dynamic = "force-dynamic"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <CaminhoProvider>
          <header className="top">
            <strong><a className="marca" href="/">Agent Observatory</a></strong>
            <Abas />
            <ThemeButton />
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
