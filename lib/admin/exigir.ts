import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, validarSessaoAdmin } from "@/lib/admin/session";

/**
 * Confere a sessao do admin DENTRO da pagina e da acao de servidor.
 *
 * Ate 27/12/2026 a unica trava do /admin era o proxy.ts. Acao de servidor
 * atende em QUALQUER caminho (basta o header Next-Action), entao um POST em "/"
 * passava por fora do proxy e disparava, sem senha, o teste do fornecedor
 * premium — que e cobrado por chamada. O proxy continua, mas como primeira
 * barreira, nao a unica.
 */
export async function sessaoAdminValida(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return validarSessaoAdmin(token);
}

/** Para paginas e layouts: sem sessao, manda para o login. */
export async function exigirAdminPagina(): Promise<void> {
  if (!(await sessaoAdminValida())) redirect("/admin/login");
}

/** Para acoes de servidor: sem sessao, recusa. */
export async function exigirAdminAcao(): Promise<void> {
  if (!(await sessaoAdminValida())) throw new Error("Não autorizado");
}
