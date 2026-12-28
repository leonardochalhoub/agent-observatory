// Guarda de Host e Origin (contra DNS rebinding) e CSP com nonce, em toda rota.
import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const port = process.env.PORT || "4317";
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if ((host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) || (origin !== null && origin !== `http://${host}`))
    return new NextResponse("acesso recusado", { status: 403 });

  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  // o `next dev` precisa de eval e de estilos injetados; o build de produção, não
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ""}`,
    // React Flow e Recharts posicionam por atributo style
    "style-src 'self' 'unsafe-inline'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", csp); // o Next lê daqui o nonce dos seus scripts
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", csp);
  return response;
}
