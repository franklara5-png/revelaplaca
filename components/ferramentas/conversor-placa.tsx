"use client";

import Link from "next/link";
import { useState } from "react";
import { converterPlaca, formatarPlacaAntiga, limparPlaca } from "@/lib/placa-mercosul";

export function ConversorPlaca() {
  const [texto, setTexto] = useState("");
  const placa = limparPlaca(texto);
  const resultado = placa.length === 7 ? converterPlaca(placa) : null;

  return (
    <div className="rp-card p-6 sm:p-8">
      <label htmlFor="placa-conversor" className="block text-sm font-semibold text-rp-slate-900">
        Digite a placa (antiga ou Mercosul)
      </label>
      <input
        id="placa-conversor"
        value={texto}
        onChange={(e) => setTexto(e.target.value.toUpperCase().slice(0, 8))}
        placeholder="ABC1234"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        inputMode="text"
        className="mt-2 w-full rounded-xl border border-rp-slate-200 bg-white px-4 py-3 font-mono text-2xl font-bold uppercase tracking-widest text-rp-slate-900 outline-none focus:border-rp-primary-500 focus:ring-2 focus:ring-rp-primary-200"
      />

      <div aria-live="polite" className="mt-6">
        {!resultado && (
          <p className="text-sm text-rp-slate-500">
            O resultado aparece assim que você digitar os 7 caracteres.
          </p>
        )}

        {resultado && !resultado.ok && (
          <p className="text-sm font-medium text-rp-red-600">{resultado.motivo}</p>
        )}

        {resultado?.ok && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-rp-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-500">
                  Placa antiga
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-rp-slate-900">
                  {resultado.antiga ? formatarPlacaAntiga(resultado.antiga) : "Não existe"}
                </p>
              </div>
              <div className="rounded-xl border border-rp-primary-200 bg-rp-primary-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-500">
                  Placa Mercosul
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-rp-primary-900">
                  {resultado.mercosul}
                </p>
              </div>
            </div>

            {!resultado.antiga && (
              <p className="mt-3 text-sm text-rp-slate-600">
                Esta placa já foi emitida no padrão Mercosul: a letra na quinta
                posição passa de J, então não há placa antiga equivalente.
              </p>
            )}

            <Link
              href={`/consulta/${resultado.mercosul}`}
              className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-rp-primary-900 px-5 py-3 text-sm font-semibold text-white hover:bg-rp-primary-700 sm:w-auto"
            >
              Consultar esta placa grátis
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
