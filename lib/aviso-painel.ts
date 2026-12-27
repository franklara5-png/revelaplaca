import "server-only";

/**
 * Avisa o painel do dono de um problema que o site TRATOU (e por isso nao
 * passa pelo onRequestError do instrumentation.ts) mas que para a venda.
 *
 * Caso que motivou (27/12/2026): o fornecedor da consulta gratis respondia
 * HTTP 402 (sem credito) desde 02/10/2026. O site mostrava "tente novamente"
 * ao visitante, gravava so um console.error, e 150 consultas falharam sem
 * ninguem ser avisado.
 *
 * No maximo um aviso por assunto a cada 30 min por instancia. Nunca lanca.
 */

const SITE = "revelaplaca";
const PAINEL =
  process.env.PAINEL_AVISO_URL?.trim() ||
  "https://dashboard-frank.vercel.app/api/aviso-site";
const INTERVALO_MS = 30 * 60 * 1000;
const ultimo = new Map<string, number>();

export async function avisarPainel(
  assunto: string,
  mensagem: string,
  pagina: string,
): Promise<void> {
  try {
    const chave = process.env.HERMES_API_KEY?.trim();
    if (!chave || process.env.VERCEL_ENV !== "production") return;

    const agora = Date.now();
    if (agora - (ultimo.get(assunto) ?? 0) < INTERVALO_MS) return;
    ultimo.set(assunto, agora);

    await fetch(PAINEL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${chave}`,
      },
      body: JSON.stringify({
        site: SITE,
        tipo: "erro-servidor",
        mensagem: mensagem.slice(0, 300),
        pagina,
        rota: "aviso",
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // O console.error de quem chamou ja foi para o log da Vercel.
  }
}
