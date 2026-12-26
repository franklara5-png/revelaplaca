import type { Instrumentation } from "next";

/**
 * Erro no SERVIDOR do site (página, compra, Pix, entrega) vai para o painel do dono, que conta por site
 * e avisa no Telegram (26/12/2026). Sem isto, o erro só aparecia no log da Vercel.
 * Leva só a mensagem do erro e a rota (o molde, tipo /api/pedido/[id], sem o que o cliente digitou);
 * e-mail que aparecer na mensagem é trocado antes de sair. Só em produção, e só o que o Next não tratou:
 * erro pego por try/catch dentro da rota não passa aqui. Nunca lança.
 */

const SITE = "revelaplaca";
const PAINEL = process.env.PAINEL_AVISO_URL?.trim() || "https://dashboard-frank.vercel.app/api/aviso-site";
const POR_MINUTO = 10;
let minuto = 0;
let noMinuto = 0;

export const onRequestError: Instrumentation.onRequestError = async (erro, request, context) => {
  try {
    const chave = process.env.HERMES_API_KEY?.trim();
    if (!chave || process.env.VERCEL_ENV !== "production") return;
    const agora = Math.floor(Date.now() / 60_000);
    if (agora !== minuto) [minuto, noMinuto] = [agora, 0];
    if (++noMinuto > POR_MINUTO) return;

    const bruta = erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
    const mensagem = bruta.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[e-mail]").replace(/\s+/g, " ").slice(0, 300);
    const pagina = (context.routePath || request.path || "/").split(/[?#]/)[0].slice(0, 120);
    // O Next espera esta chamada terminar, por isso o prazo curto.
    await fetch(PAINEL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      body: JSON.stringify({ site: SITE, tipo: "erro-servidor", mensagem, pagina, rota: context.routeType }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // O erro original já foi para o log da Vercel.
  }
};
