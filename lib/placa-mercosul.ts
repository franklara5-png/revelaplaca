/**
 * Conversao entre a placa antiga (ABC1234) e a Mercosul (ABC1C34).
 *
 * Regra do padrao Mercosul para veiculo que ja tinha placa: so muda o QUINTO
 * caractere — o segundo numero vira letra, 0=A, 1=B ... 9=J. O resto fica
 * igual. Por isso a conversao tem ida e volta sem tabela.
 */
const LETRAS = "ABCDEFGHIJ";

export type ConversaoPlaca =
  | { ok: true; formato: "antiga" | "mercosul"; antiga: string | null; mercosul: string }
  | { ok: false; motivo: string };

export function limparPlaca(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

export function converterPlaca(texto: string): ConversaoPlaca {
  const placa = limparPlaca(texto);
  if (placa.length < 7) return { ok: false, motivo: "A placa tem 7 caracteres." };

  if (/^[A-Z]{3}\d{4}$/.test(placa)) {
    const mercosul = placa.slice(0, 4) + LETRAS[Number(placa[4])] + placa.slice(5);
    return { ok: true, formato: "antiga", antiga: placa, mercosul };
  }

  if (/^[A-Z]{3}\d[A-Z]\d{2}$/.test(placa)) {
    const indice = LETRAS.indexOf(placa[4]);
    // Letra depois de J so existe em placa que ja nasceu Mercosul: nao ha
    // placa antiga equivalente.
    const antiga = indice >= 0 ? placa.slice(0, 4) + String(indice) + placa.slice(5) : null;
    return { ok: true, formato: "mercosul", antiga, mercosul: placa };
  }

  return {
    ok: false,
    motivo: "Formato não reconhecido. Use ABC1234 (antiga) ou ABC1D23 (Mercosul).",
  };
}

export function formatarPlacaAntiga(placa: string): string {
  return `${placa.slice(0, 3)}-${placa.slice(3)}`;
}
