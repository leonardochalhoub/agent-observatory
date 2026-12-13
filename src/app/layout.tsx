import type { ReactNode } from "react"

export const metadata = { title: "Agent Observatory" }
// o nonce da CSP muda a cada requisição: nada de HTML pré-gerado
export const dynamic = "force-dynamic"

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
