import "server-only";

import { timingSafeEqual } from "crypto";

/** Confere o Bearer do cron da Vercel contra CRON_SECRET, em tempo constante. */
export function cronAutorizado(request: Request): boolean {
  const esperado = process.env.CRON_SECRET;
  if (!esperado) return false;

  const dado = Buffer.from(request.headers.get("authorization") ?? "");
  const certo = Buffer.from(`Bearer ${esperado}`);
  return dado.length === certo.length && timingSafeEqual(dado, certo);
}
