import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { consultas } from "@/db/schema";

const LIMITE_POR_HORA = 5;

export async function contarConsultasRecentes(ipHash: string): Promise<number> {
  const umaHoraAtras = new Date(Date.now() - 60 * 60 * 1000);

  const [resultado] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(consultas)
    .where(
      and(eq(consultas.ipHash, ipHash), gte(consultas.criadaEm, umaHoraAtras)),
    );

  return resultado?.total ?? 0;
}

export async function rateLimitExcedido(ipHash: string): Promise<boolean> {
  const total = await contarConsultasRecentes(ipHash);
  return total >= LIMITE_POR_HORA;
}

const TETO_FORNECEDOR_POR_DIA = 300;

/**
 * Disjuntor do fornecedor pago (27/12/2026). O limite de 5/h e por IP: com IP
 * rotativo nao havia freio nenhum no total, e cada chamada custa credito.
 * 300 chamadas ao fornecedor em 24 h e muito acima do uso real do site.
 */
export async function tetoDiarioFornecedorAtingido(): Promise<boolean> {
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [resultado] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(consultas)
    .where(and(eq(consultas.cacheHit, false), gte(consultas.criadaEm, desde)));

  return (resultado?.total ?? 0) >= TETO_FORNECEDOR_POR_DIA;
}

export async function registrarConsulta(input: {
  placa: string;
  ipHash: string;
  origem?: string | null;
  cacheHit: boolean;
  userId?: string | null;
}) {
  await getDb().insert(consultas).values({
    placa: input.placa,
    ipHash: input.ipHash,
    origem: input.origem ?? null,
    cacheHit: input.cacheHit,
    userId: input.userId ?? null,
  });
}
