"use client";

import { useState } from "react";
import {
  JUROS_MES_MAX,
  PARCELAS_MAX,
  lerNumeroBr,
  simularFinanciamento,
} from "@/lib/financiamento";

const PRAZOS = [12, 24, 36, 48, 60];

const reais = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const CAMPO =
  "mt-2 w-full rounded-xl border border-rp-slate-200 bg-white px-4 py-3 text-base font-semibold text-rp-slate-900 outline-none focus:border-rp-primary-500 focus:ring-2 focus:ring-rp-primary-200";

export function SimuladorFinanciamento() {
  const [valor, setValor] = useState("");
  const [entrada, setEntrada] = useState("");
  const [juros, setJuros] = useState("");
  const [parcelas, setParcelas] = useState("48");

  const preenchido = valor.trim() !== "" && juros.trim() !== "" && parcelas.trim() !== "";
  const resultado = preenchido
    ? simularFinanciamento({
        valor: lerNumeroBr(valor),
        entrada: entrada.trim() === "" ? 0 : lerNumeroBr(entrada),
        jurosMes: lerNumeroBr(juros),
        parcelas: Number(parcelas),
      })
    : null;

  return (
    <div className="rp-card p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="fin-valor" className="block text-sm font-semibold text-rp-slate-900">
            Preço do veículo (R$)
          </label>
          <input
            id="fin-valor"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 45.900"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className={CAMPO}
          />
        </div>
        <div>
          <label htmlFor="fin-entrada" className="block text-sm font-semibold text-rp-slate-900">
            Entrada (R$)
          </label>
          <input
            id="fin-entrada"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 10.000"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            className={CAMPO}
          />
        </div>
        <div>
          <label htmlFor="fin-juros" className="block text-sm font-semibold text-rp-slate-900">
            Juros ao mês (%)
          </label>
          <input
            id="fin-juros"
            inputMode="decimal"
            autoComplete="off"
            placeholder="A taxa que o banco informou"
            value={juros}
            onChange={(e) => setJuros(e.target.value)}
            aria-describedby="fin-juros-dica"
            className={CAMPO}
          />
          <p id="fin-juros-dica" className="mt-1 text-xs text-rp-slate-500">
            Use a taxa da proposta que você recebeu (até {JUROS_MES_MAX}% ao mês).
          </p>
        </div>
        <div>
          <label htmlFor="fin-parcelas" className="block text-sm font-semibold text-rp-slate-900">
            Parcelas
          </label>
          <input
            id="fin-parcelas"
            type="number"
            min={1}
            max={PARCELAS_MAX}
            inputMode="numeric"
            value={parcelas}
            onChange={(e) => setParcelas(e.target.value)}
            className={CAMPO}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {PRAZOS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setParcelas(String(p))}
                aria-pressed={parcelas === String(p)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  parcelas === String(p)
                    ? "border-rp-primary-600 bg-rp-primary-50 text-rp-primary-900"
                    : "border-rp-slate-200 text-rp-slate-600 hover:border-rp-primary-500"
                }`}
              >
                {p}x
              </button>
            ))}
          </div>
        </div>
      </div>

      <div aria-live="polite" className="mt-8">
        {!resultado && (
          <p className="text-sm text-rp-slate-500">
            Preencha o preço, os juros e as parcelas: o resultado aparece na hora.
          </p>
        )}

        {resultado && !resultado.ok && (
          <p className="text-sm font-medium text-rp-red-600">{resultado.motivo}</p>
        )}

        {resultado?.ok && (
          <>
            <div className="rounded-xl border border-rp-primary-200 bg-rp-primary-50 p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-500">
                Parcela estimada
              </p>
              <p className="mt-1 text-3xl font-black text-rp-primary-900">
                {Number(parcelas)}x de {reais(resultado.parcela)}
              </p>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Valor financiado", reais(resultado.financiado)],
                ["Total de juros", reais(resultado.totalJuros)],
                ["Total pago (entrada + parcelas)", reais(resultado.totalPago)],
                [
                  "Juros ao ano",
                  `${resultado.jurosAno.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`,
                ],
              ].map(([rotulo, texto]) => (
                <div key={rotulo} className="rounded-xl border border-rp-slate-200 p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-rp-slate-500">
                    {rotulo}
                  </dt>
                  <dd className="mt-1 text-lg font-bold text-rp-slate-900">{texto}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-rp-slate-500">
              Conta pela Tabela Price, só com os juros. O contrato de verdade
              ainda soma IOF, tarifas e seguro: compare sempre pelo CET (custo
              efetivo total) que o banco é obrigado a informar.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
