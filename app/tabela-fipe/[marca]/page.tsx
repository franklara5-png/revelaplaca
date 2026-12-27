import Link from "next/link";
import { notFound } from "next/navigation";
import { FipeBreadcrumb, FipeGuiasCompra } from "@/components/fipe";
import { getSeoMetadata } from "@/lib/seo";
import {
  buscarMarca,
  formatarAnoFipe,
  formatarValorFipe,
  listarFamilias,
  resumirMarca,
} from "@/lib/fipe";
import { SITE_NAME } from "@/lib/site-url";

// Uma semana: a FIPE muda uma vez por mês (ver [modelo]/page.tsx). Era um dia.
export const revalidate = 604_800;

// Sem isto a rota dinâmica renderizava a cada visita (no-store, sem cache na
// Vercel), mesmo com revalidate: cada acesso do Google ia ao banco. Lista vazia
// = nada é gerado no build; cada página é gerada na primeira visita e fica em
// cache por uma semana.
export async function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ marca: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { marca: slugMarca } = await params;
  const marca = await buscarMarca(slugMarca);

  if (!marca) {
    return getSeoMetadata({
      title: "Marca não encontrada",
      description: "Marca FIPE não encontrada.",
      path: `/tabela-fipe/${slugMarca}`,
      noindex: true,
    });
  }

  const resumo = await resumirMarca(slugMarca);

  // Description com os numeros da propria marca, nao um molde repetido.
  const descricao = resumo
    ? `${resumo.totalModelos} modelos ${marca.marca} na tabela FIPE, de ${formatarValorFipe(resumo.valorMin)} a ${formatarValorFipe(resumo.valorMax)}. Compare por ano e combustível em ${SITE_NAME}.`
    : `Preços FIPE de todos os modelos ${marca.marca}. Compare valores por ano e combustível em ${SITE_NAME}.`;

  return getSeoMetadata({
    title: `Tabela FIPE ${marca.marca}: preço de todos os modelos`,
    description: descricao,
    path: `/tabela-fipe/${slugMarca}`,
    keywords: [`fipe ${marca.marca}`, `preço ${marca.marca}`, "tabela fipe"],
  });
}

export default async function TabelaFipeMarcaPage({ params }: Props) {
  const { marca: slugMarca } = await params;
  const marca = await buscarMarca(slugMarca);

  if (!marca) notFound();

  const [familias, resumo] = await Promise.all([
    listarFamilias(slugMarca),
    resumirMarca(slugMarca),
  ]);

  return (
    <div className="px-4 pb-20 pt-28">
      <div className="mx-auto max-w-5xl">
        <FipeBreadcrumb
          items={[
            { label: "Tabela FIPE", href: "/tabela-fipe" },
            { label: marca.marca },
          ]}
        />

        <h1 className="rp-section-heading">Tabela FIPE {marca.marca}</h1>

        {resumo ? (
          <p className="rp-body mt-4 max-w-3xl">
            São {resumo.totalModelos}{" "}
            {resumo.totalModelos === 1 ? "modelo" : "modelos"} {marca.marca} na
            tabela FIPE, somando {resumo.totalRegistros} combinações de ano e
            combustível
            {resumo.anoMin && resumo.anoMax
              ? ` entre ${resumo.anoMin} e ${resumo.anoMax}`
              : ""}
            . Os valores vão de {formatarValorFipe(resumo.valorMin)} a{" "}
            {formatarValorFipe(resumo.valorMax)}.
          </p>
        ) : (
          <p className="rp-body mt-4 max-w-3xl">
            Preços FIPE dos modelos {marca.marca}, por ano e combustível.
          </p>
        )}

        {resumo?.referencia && (
          <p className="mt-2 text-sm text-rp-slate-500">
            Referência FIPE: {resumo.referencia}
          </p>
        )}

        {(resumo?.maisBarato || resumo?.maisCaro) && (
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {resumo.maisBarato && (
              <Link
                href={`/tabela-fipe/${slugMarca}/${resumo.maisBarato.slugModelo}`}
                className="rp-card block p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                  Menor valor da marca
                </p>
                <p className="mt-2 font-semibold text-rp-slate-900">
                  {resumo.maisBarato.modelo}
                </p>
                <p className="mt-1 text-2xl font-bold text-rp-primary-900">
                  {formatarValorFipe(resumo.maisBarato.valor)}
                </p>
                <p className="mt-1 text-xs text-rp-slate-500">
                  ano {formatarAnoFipe(resumo.maisBarato.ano)}
                </p>
              </Link>
            )}
            {resumo.maisCaro && (
              <Link
                href={`/tabela-fipe/${slugMarca}/${resumo.maisCaro.slugModelo}`}
                className="rp-card block p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                  Maior valor da marca
                </p>
                <p className="mt-2 font-semibold text-rp-slate-900">
                  {resumo.maisCaro.modelo}
                </p>
                <p className="mt-1 text-2xl font-bold text-rp-primary-900">
                  {formatarValorFipe(resumo.maisCaro.valor)}
                </p>
                <p className="mt-1 text-xs text-rp-slate-500">
                  ano {formatarAnoFipe(resumo.maisCaro.ano)}
                </p>
              </Link>
            )}
          </div>
        )}

        <h2 className="rp-section-heading mt-12 text-2xl">
          Todos os modelos {marca.marca}
        </h2>

        {/* Agrupado por modelo (27/12/2026). Antes era uma lista plana de ate
            586 versoes; quem procurava "Argo" tinha de achar entre dezenas de
            linhas "ARGO ... 1.0 6V Flex". Cada cartao leva a pagina do modelo,
            que lista as versoes. Modelo de versao unica vai direto a ela. */}
        <p className="mt-3 text-sm text-rp-slate-600">
          {familias.length} {familias.length === 1 ? "modelo" : "modelos"}. Escolha
          um para ver as versões e o preço por ano.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {familias.map((f) => (
            <li key={f.slugFamilia}>
              <Link
                href={`/tabela-fipe/${slugMarca}/${f.temPagina ? f.slugFamilia : f.versoes[0].slugModelo}`}
                className="rp-card block p-4"
              >
                <span className="block font-semibold text-rp-slate-900">
                  {f.temPagina ? f.nome : f.versoes[0].modelo}
                </span>
                <span className="mt-1 block text-xs text-rp-slate-500">
                  {f.versoes.length} {f.versoes.length === 1 ? "versão" : "versões"}
                  {f.anoMin && f.anoMax
                    ? f.anoMin === f.anoMax
                      ? ` · ${f.anoMax}`
                      : ` · ${f.anoMin} a ${f.anoMax}`
                    : ""}
                </span>
                {f.valorMax > 0 && (
                  <span className="mt-2 block text-sm font-semibold text-rp-primary-900">
                    {f.valorMin === f.valorMax
                      ? formatarValorFipe(f.valorMin)
                      : `${formatarValorFipe(f.valorMin)} a ${formatarValorFipe(f.valorMax)}`}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>

        <FipeGuiasCompra veiculo={marca.marca} />
      </div>
    </div>
  );
}
