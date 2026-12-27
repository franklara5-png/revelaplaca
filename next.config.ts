import type { NextConfig } from "next";

/**
 * Cabecalhos de seguranca em todas as respostas (27/12/2026). Antes o site so
 * tinha o HSTS que a Vercel poe sozinha: /admin e /checkout podiam ser
 * embutidos em iframe de outro site (clickjacking).
 *
 * Sem Content-Security-Policy de script por enquanto: o site usa Turnstile,
 * Vercel Analytics e JSON-LD inline, e uma CSP errada derruba a consulta sem
 * erro visivel. frame-ancestors resolve o iframe sem esse risco.
 */
const cabecalhosSeguranca = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosSeguranca }];
  },
};

export default nextConfig;
