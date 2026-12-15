import type { ReactNode } from "react"
import { Geist, Geist_Mono } from "next/font/google"
import { Announcer } from "@/components/Announcer"
import { ProvenanceProvider }from "@/components/Provenance"
import { Stale } from "@/components/data"
import { ThemeButton } from "@/components/ThemeButton"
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
        <header className="top">
          <strong>Agent Observatory</strong>
          <a href="/">Execuções</a>
          <a href="/finops">FinOps</a>
          <a href="/ingestao">Ingestão</a>
          <ThemeButton />
        </header>
        <Announcer />
        <Stale />
        <ProvenanceProvider>{children}</ProvenanceProvider>
      </body>
    </html>
  )
}
