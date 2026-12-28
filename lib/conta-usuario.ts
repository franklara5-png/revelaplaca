import "server-only";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";

/**
 * A conta tem senha propria? Quem entrou so com o Google nao tem: para essa
 * pessoa o painel oferece criar uma senha, em vez de pedir a senha atual.
 */
export async function usuarioTemSenha(userId: string): Promise<boolean> {
  const [linha] = await getDb()
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
    .limit(1);

  return Boolean(linha);
}
