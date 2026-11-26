import { getCache } from "@vercel/functions";

/**
 * Cache do /api/hermes/stats (26/11/2026).
 *
 * O dashboard do Frank chama esta rota a cada tela aberta e nos avisos do
 * menu (a cada 30 min, em cada aba/aparelho aberto). Cada chamada acordava o
 * Neon, que só volta a dormir 5 min depois — no plano grátis (100 CU-h/mês)
 * isso era a maior parte do consumo. Mesma correção do Desconfiei (c5e8987)
 * e do painel do ShieldProx (lib/cache-painel.ts).
 *
 * A resposta fica no Runtime Cache da Vercel. É refeita no máximo uma vez por hora cheia (a primeira chamada depois de :00 vai ao banco).
 * Sem nada guardado (TTL venceu), vai ao banco. `?fresco=1` força o banco.
 * Efeito: os números do site no dashboard podem ter até 1 h de atraso.
 */
const naVercel = Boolean(process.env.VERCEL) && process.env.NODE_ENV !== "test";
const TTL_S = 3 * 3600;
const HORA_MS = 3600_000;
/** Minutos depois de :00 em que o banco já está acordado pelos crons (0 = sem janela). */
const JANELA_MIN: number = 0;
const cache = () => getCache({ namespace: "hermes-stats" });

type Guardado = { em: number; corpo: unknown };

export function horaDeRefazer(em: number, agora = Date.now()): boolean {
  const outraHora = Math.floor(em / HORA_MS) !== Math.floor(agora / HORA_MS);
  if (JANELA_MIN === 0) return outraHora;
  return outraHora && agora % HORA_MS < JANELA_MIN * 60_000;
}

/**
 * Serve o stats do cache; vai ao banco (chamando `gerar`) só quando é hora.
 * Chamar DEPOIS de conferir a chave do Hermes.
 */
export async function comCacheDeStats(
  req: Request,
  gerar: () => Promise<Response>,
): Promise<Response> {
  if (!naVercel || new URL(req.url).searchParams.get("fresco") === "1") return gerar();
  try {
    const g = (await cache().get("stats")) as Guardado | null;
    if (g && !horaDeRefazer(g.em)) {
      return Response.json(g.corpo, {
        headers: { "Cache-Control": "no-store", "x-stats-cache": new Date(g.em).toISOString() },
      });
    }
  } catch {
    // cache fora: vai ao banco, como antes
  }
  const resposta = await gerar();
  if (resposta.status === 200) {
    const corpo = await resposta.clone().json().catch(() => undefined);
    if (corpo !== undefined) {
      await cache()
        .set("stats", { em: Date.now(), corpo } satisfies Guardado as never, {
          ttl: TTL_S,
          tags: ["hermes-stats"],
          name: "hermes-stats",
        })
        .catch(() => {});
    }
  }
  return resposta;
}
