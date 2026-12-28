import { NextResponse } from "next/server";
import { listarFamilias } from "@/lib/fipe";

/**
 * Modelos de uma marca, para o seletor do comparador (/comparar-fipe).
 *
 * Sai do cache da marca (lib/fipe.ts) e a resposta ainda fica um dia na CDN:
 * escolher marca no seletor nao acorda o banco.
 */
export async function GET(request: Request) {
  const marca = new URL(request.url).searchParams.get("marca") ?? "";

  if (!/^[a-z0-9-]{1,60}$/.test(marca)) {
    return NextResponse.json({ erro: "Marca inválida." }, { status: 400 });
  }

  const familias = (await listarFamilias(marca).catch(() => []))
    .filter((f) => f.temPagina && f.porAno.length > 0)
    .map((f) => ({ slug: f.slugFamilia, nome: f.nome }));

  return NextResponse.json(
    { modelos: familias },
    {
      headers: {
        "Cache-Control":
          "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
