import { after } from "next/server";

/**
 * POST /api/erro-cliente — recebe do navegador (components ReportaErro, no layout) o erro que quebrou a
 * tela de um cliente e repassa ao painel do dono, que conta por site e avisa quando dispara (25/12/2026).
 * Não grava nada aqui e não leva dado do cliente: só a mensagem do erro e o caminho da página.
 * Sem a chave do painel no ambiente, não faz nada.
 */
export const dynamic = "force-dynamic";

const SITE = "revelaplaca";
const PAINEL = process.env.PAINEL_AVISO_URL?.trim() || "https://dashboard-frank.vercel.app/api/aviso-site";
const POR_MINUTO = 20;
let minuto = 0;
let noMinuto = 0;

const nada = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  const chave = (process.env.HERMES_API_KEY)?.trim();
  if (!chave) return nada();
  // Só o próprio site chama esta rota.
  const origem = req.headers.get("origin");
  const host = req.headers.get("host");
  // Sem Origin nao e o navegador do site (curl nao manda): recusa tambem.
  if (!origem || !host || !origem.endsWith(`//${host}`)) return nada();
  if (Number(req.headers.get("content-length") ?? 0) > 2048) return nada();
  const agora = Math.floor(Date.now() / 60_000);
  if (agora !== minuto) [minuto, noMinuto] = [agora, 0];
  if (++noMinuto > POR_MINUTO) return nada();

  const j = (await req.json().catch(() => null)) as { mensagem?: unknown; pagina?: unknown } | null;
  const mensagem = typeof j?.mensagem === "string" ? j.mensagem.slice(0, 300) : "";
  const pagina = typeof j?.pagina === "string" ? j.pagina.split(/[?#]/)[0].slice(0, 120) : "/";
  if (!mensagem) return nada();

  after(() =>
    fetch(PAINEL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      body: JSON.stringify({ site: SITE, tipo: "erro", mensagem, pagina }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined),
  );
  return nada();
}
