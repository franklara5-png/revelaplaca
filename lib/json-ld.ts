/**
 * JSON-LD pronto para ir dentro de <script>.
 *
 * JSON.stringify nao escapa "<". Marca, modelo e cor vem do fornecedor e da
 * FIPE: um "</script>" num desses campos fecharia a tag e o resto viraria HTML
 * numa pagina indexada. Trocar "<" por \u003c mantem o JSON identico para o
 * Google e tira essa porta.
 */
export function jsonLdSeguro(dados: unknown): string {
  return JSON.stringify(dados).replace(/</g, "\\u003c");
}
