/**
 * Para onde a pessoa vai depois de entrar.
 *
 * O proxy manda quem nao tem sessao para /login?callbackUrl=<pagina>, mas o
 * login ignorava o parametro e levava sempre a /painel. So entra caminho do
 * proprio site: endereco de fora ("https://...", "//site", "/\site") viraria
 * redirecionamento aberto, util para golpe com o dominio do RevelaPlaca.
 */
export const DESTINO_PADRAO = "/painel";

export function destinoSeguro(valor: string | string[] | null | undefined): string {
  const v = Array.isArray(valor) ? valor[0] : valor;
  if (!v || v.length > 200) return DESTINO_PADRAO;
  if (!v.startsWith("/") || v.startsWith("//")) return DESTINO_PADRAO;
  if (/[\\\s\u0000-\u001f]/.test(v)) return DESTINO_PADRAO;
  // Voltar para o proprio login (ou para o admin, que tem senha propria) nao
  // leva a lugar nenhum.
  if (/^\/(login|admin|api)(\/|\?|$)/.test(v)) return DESTINO_PADRAO;
  return v;
}
