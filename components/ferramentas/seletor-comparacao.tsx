"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { enderecoVersus, mesmoLado } from "@/lib/fipe-versus";

type Marca = { slug: string; nome: string };
type Modelo = { slug: string; nome: string };

type Lado = { marca: string; modelo: string };

const VAZIO: Lado = { marca: "", modelo: "" };

const CAMPO =
  "mt-2 w-full rounded-xl border border-rp-slate-200 bg-white px-4 py-3 text-sm text-rp-slate-900 outline-none focus:border-rp-primary-500 focus:ring-2 focus:ring-rp-primary-200 disabled:bg-rp-slate-50 disabled:text-rp-slate-400";

function ColunaCarro({
  id,
  titulo,
  marcas,
  valor,
  onChange,
}: {
  id: string;
  titulo: string;
  marcas: Marca[];
  valor: Lado;
  onChange: (lado: Lado) => void;
}) {
  // Guarda de qual marca a lista veio: enquanto a resposta da marca nova nao
  // chega, o seletor de modelo fica travado em vez de mostrar a lista antiga.
  const [lista, setLista] = useState<{ marca: string; modelos: Modelo[] }>({
    marca: "",
    modelos: [],
  });
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!valor.marca) return;
    let vivo = true;

    fetch(`/api/fipe/familias?marca=${encodeURIComponent(valor.marca)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("falhou"))))
      .then((d: { modelos?: Modelo[] }) => {
        if (!vivo) return;
        setErro(false);
        setLista({ marca: valor.marca, modelos: d.modelos ?? [] });
      })
      .catch(() => {
        if (vivo) setErro(true);
      });

    return () => {
      vivo = false;
    };
  }, [valor.marca]);

  const carregando = Boolean(valor.marca) && lista.marca !== valor.marca && !erro;
  const modelos = lista.marca === valor.marca ? lista.modelos : [];

  return (
    <fieldset className="rounded-2xl border border-rp-slate-100 bg-rp-slate-50 p-5">
      <legend className="px-1 text-sm font-bold text-rp-slate-900">
        {titulo}
      </legend>

      <label htmlFor={`${id}-marca`} className="block text-sm font-medium text-rp-slate-900">
        Marca
      </label>
      <select
        id={`${id}-marca`}
        value={valor.marca}
        onChange={(e) => {
          setErro(false);
          onChange({ marca: e.target.value, modelo: "" });
        }}
        className={CAMPO}
      >
        <option value="">Escolha a marca</option>
        {marcas.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.nome}
          </option>
        ))}
      </select>

      <label
        htmlFor={`${id}-modelo`}
        className="mt-4 block text-sm font-medium text-rp-slate-900"
      >
        Modelo
      </label>
      <select
        id={`${id}-modelo`}
        value={valor.modelo}
        disabled={!valor.marca || carregando || modelos.length === 0}
        onChange={(e) => onChange({ ...valor, modelo: e.target.value })}
        className={CAMPO}
      >
        <option value="">
          {!valor.marca
            ? "Escolha a marca primeiro"
            : carregando
              ? "Carregando modelos…"
              : modelos.length === 0
                ? "Nenhum modelo para comparar"
                : "Escolha o modelo"}
        </option>
        {modelos.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.nome}
          </option>
        ))}
      </select>

      {erro && (
        <p role="alert" className="mt-2 text-sm font-medium text-rp-red-600">
          Não deu para carregar os modelos. Escolha a marca de novo.
        </p>
      )}
    </fieldset>
  );
}

export function SeletorComparacao({
  marcas,
  inicialA,
  inicialB,
}: {
  marcas: Marca[];
  inicialA?: Lado;
  inicialB?: Lado;
}) {
  const router = useRouter();
  const [a, setA] = useState<Lado>(inicialA ?? VAZIO);
  const [b, setB] = useState<Lado>(inicialB ?? VAZIO);
  const [indo, setIndo] = useState(false);

  const completo = Boolean(a.marca && a.modelo && b.marca && b.modelo);
  const iguais = completo && mesmoLado(a, b);

  return (
    <form
      className="rp-card p-6 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!completo || iguais) return;
        setIndo(true);
        router.push(enderecoVersus(a, b));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ColunaCarro
          id="carro-a"
          titulo="Primeiro carro"
          marcas={marcas}
          valor={a}
          onChange={setA}
        />
        <ColunaCarro
          id="carro-b"
          titulo="Segundo carro"
          marcas={marcas}
          valor={b}
          onChange={setB}
        />
      </div>

      {iguais && (
        <p role="alert" className="mt-4 text-sm font-medium text-rp-red-600">
          Escolha dois modelos diferentes.
        </p>
      )}

      <button
        type="submit"
        disabled={!completo || iguais || indo}
        className="mt-6 w-full rounded-[var(--rp-radius)] bg-rp-primary-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rp-primary-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {indo ? "Abrindo a comparação…" : "Comparar preços FIPE"}
      </button>
    </form>
  );
}
