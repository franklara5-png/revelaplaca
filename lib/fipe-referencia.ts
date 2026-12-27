/**
 * Mes de referencia da FIPE.
 *
 * A API devolve texto ("novembro de 2026"; ja veio tambem "outubro/2026").
 * Para guardar historico o mes precisa ordenar e comparar, entao vira "2026-11".
 * Arquivo sem dependencia de banco: e usado pela importacao e pelas paginas.
 */

const MESES = [
  "janeiro", "fevereiro", "marco", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const ROTULOS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "novembro de 2026" -> "2026-11". Texto que nao e mes/ano devolve null. */
export function mesDaReferencia(referencia: string | null | undefined): string | null {
  if (!referencia) return null;
  const limpo = referencia
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const achado = limpo.match(/([a-z]+)\s*(?:de|\/)?\s*(\d{4})/);
  if (!achado) return null;
  const mes = MESES.indexOf(achado[1]);
  const ano = Number(achado[2]);
  if (mes === -1 || ano < 2000 || ano > 2100) return null;
  return `${ano}-${String(mes + 1).padStart(2, "0")}`;
}

/** "2026-11" -> "novembro de 2026". */
export function rotuloDoMes(mes: string): string {
  const achado = mes.match(/^(\d{4})-(\d{2})$/);
  if (!achado) return mes;
  const nome = ROTULOS[Number(achado[2]) - 1];
  return nome ? `${nome} de ${achado[1]}` : mes;
}
