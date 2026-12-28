import Link from "next/link";
import { jsonLdSeguro } from "@/lib/json-ld";
import { Card } from "@/components/ui";
import {
  ANO_ZERO_KM,
  formatarValorFipe,
  paresSugeridosValidos,
  slugAnoFipe,
  type FipeFamilia,
} from "@/lib/fipe";
import { FipeBreadcrumb } from "./breadcrumb";
import { FipeConsultaCta } from "./consulta-cta";
import { FipeGuiasCompra } from "./guias-compra";

/**
 * Pagina do MODELO (familia): junta todas as versoes da FIPE de um mesmo
 * carro. Todo numero aqui e calculado das linhas importadas; nada e afirmado
 * sem base na tabela.
 */

export function tituloFamilia(f: FipeFamilia): string {
  const anos =
    f.anoMin && f.anoMax
      ? f.anoMin === f.anoMax
        ? ` ${f.anoMax}`
        : ` ${f.anoMin} a ${f.anoMax}`
      : "";
  return `Tabela FIPE ${f.marca} ${f.nome}${anos}: preço de todas as versões`;
}

export function descricaoFamilia(f: FipeFamilia): string {
  const faixa = f.valorMax
    ? ` Valores de ${formatarValorFipe(f.valorMin)} a ${formatarValorFipe(f.valorMax)}.`
    : "";
  const anos = f.anoMin && f.anoMax ? `, de ${f.anoMin} a ${f.anoMax}` : "";
  return `Tabela FIPE do ${f.marca} ${f.nome}: ${f.versoes.length} versões${anos}.${faixa} Veja o preço por ano e por versão.`;
}

type Props = { slugMarca: string; familia: FipeFamilia };

export async function FipeFamiliaView({ slugMarca, familia: f }: Props) {
  // Comparacoes prontas em que este modelo aparece (lib/fipe-versus.ts).
  const trecho = `/${slugMarca}/${f.slugFamilia}`;
  const comparacoes = (await paresSugeridosValidos().catch(() => [])).filter(
    (p) => p.href.includes(`${trecho}/`) || p.href.endsWith(trecho),
  );

  const nome = `${f.marca} ${f.nome}`;
  const maisNovo = f.porAno[0];

  const faqs = maisNovo
    ? [
        {
          q: `Qual o valor da tabela FIPE do ${nome}?`,
          a: `Depende do ano e da versão. Na referência ${f.referencia ?? "mais recente"}, o ${nome} ${maisNovo.ano} vai de ${formatarValorFipe(maisNovo.valorMin)} a ${formatarValorFipe(maisNovo.valorMax)} entre ${maisNovo.versoes} ${maisNovo.versoes === 1 ? "versão" : "versões"}. Considerando todos os anos, os valores vão de ${formatarValorFipe(f.valorMin)} a ${formatarValorFipe(f.valorMax)}.`,
        },
        {
          q: `Quantas versões do ${nome} existem na tabela FIPE?`,
          a: `São ${f.versoes.length} versões${f.anoMin && f.anoMax ? `, com anos-modelo de ${f.anoMin} a ${f.anoMax}` : ""}. Cada versão tem código FIPE e preço próprios; a lista completa está nesta página.`,
        },
        {
          q: `Como saber qual é a versão do meu ${f.nome}?`,
          a: `A versão exata aparece no documento do veículo (CRLV) e na consulta pela placa. Motor, câmbio e acabamento mudam o código FIPE e o preço, então conferir a versão evita comparar com o valor errado.`,
        },
      ]
    : [];

  return (
    <div className="px-4 pb-20 pt-28">
      <div className="mx-auto max-w-5xl">
        {faqs.length > 0 && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLdSeguro({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: faqs.map((q) => ({
                  "@type": "Question",
                  name: q.q,
                  acceptedAnswer: { "@type": "Answer", text: q.a },
                })),
              }),
            }}
          />
        )}

        <FipeBreadcrumb
          items={[
            { label: "Tabela FIPE", href: "/tabela-fipe" },
            { label: f.marca, href: `/tabela-fipe/${slugMarca}` },
            { label: f.nome },
          ]}
        />

        <h1 className="rp-section-heading">Tabela FIPE {nome}</h1>

        <p className="rp-body mt-4 max-w-3xl">
          O {nome} tem {f.versoes.length} versões na tabela FIPE
          {f.anoMin && f.anoMax
            ? f.anoMin === f.anoMax
              ? `, todas do ano-modelo ${f.anoMax}`
              : `, com anos-modelo de ${f.anoMin} a ${f.anoMax}`
            : ""}
          .{" "}
          {f.valorMax > 0 && (
            <>
              Os valores vão de {formatarValorFipe(f.valorMin)} a{" "}
              {formatarValorFipe(f.valorMax)}, conforme o ano e a versão.
            </>
          )}
          {f.temZeroKm && " Há versões com preço de 0 km."}
        </p>

        {f.referencia && (
          <p className="mt-2 text-sm text-rp-slate-500">
            Referência FIPE: {f.referencia}
          </p>
        )}

        {maisNovo && (
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                Versões
              </p>
              <p className="mt-1 text-2xl font-bold text-rp-primary-900">
                {f.versoes.length}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                {maisNovo.ano} · a partir de
              </p>
              <p className="mt-1 text-2xl font-bold text-rp-slate-900">
                {formatarValorFipe(maisNovo.valorMin)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                {maisNovo.ano} · até
              </p>
              <p className="mt-1 text-2xl font-bold text-rp-slate-900">
                {formatarValorFipe(maisNovo.valorMax)}
              </p>
            </Card>
          </div>
        )}

        {f.porAno.length > 0 && (
          <>
            <h2 className="rp-section-heading mt-12 text-2xl">
              Preço do {f.nome} por ano
            </h2>
            <Card className="mt-6 overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <caption className="sr-only">
                    Faixa de preço da tabela FIPE do {nome} em cada ano-modelo
                  </caption>
                  <thead>
                    <tr className="border-b border-rp-slate-100 bg-rp-slate-50">
                      <th scope="col" className="px-6 py-4 font-semibold text-rp-slate-900">
                        Ano
                      </th>
                      <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                        Menor valor
                      </th>
                      <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                        Maior valor
                      </th>
                      <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                        Versões
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.porAno.map((a) => (
                      <tr key={a.ano} className="border-b border-rp-slate-100 last:border-0">
                        <td className="px-6 py-4 font-medium text-rp-slate-900">
                          {f.anosComPagina.includes(a.ano) ? (
                            <Link
                              href={`/tabela-fipe/${slugMarca}/${f.slugFamilia}/${slugAnoFipe(a.ano)}`}
                              className="text-rp-primary-700 hover:underline"
                            >
                              {f.nome} {a.ano}
                            </Link>
                          ) : (
                            a.ano
                          )}
                        </td>
                        <td className="px-4 py-4 font-semibold text-rp-primary-900">
                          {formatarValorFipe(a.valorMin)}
                        </td>
                        <td className="px-4 py-4 font-semibold text-rp-primary-900">
                          {a.valorMax === a.valorMin ? "—" : formatarValorFipe(a.valorMax)}
                        </td>
                        <td className="px-4 py-4 text-rp-slate-600">{a.versoes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            {f.anosComPagina.includes(ANO_ZERO_KM) && (
              <p className="mt-4 text-sm text-rp-slate-600">
                <Link
                  href={`/tabela-fipe/${slugMarca}/${f.slugFamilia}/${slugAnoFipe(ANO_ZERO_KM)}`}
                  className="font-semibold text-rp-primary-700 hover:underline"
                >
                  Ver a tabela FIPE do {nome} 0 km
                </Link>
              </p>
            )}
          </>
        )}

        <h2 className="rp-section-heading mt-12 text-2xl">
          Versões do {nome}
        </h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {f.versoes.map((v) => (
            <li key={v.slugModelo}>
              <Link
                href={`/tabela-fipe/${slugMarca}/${v.slugModelo}`}
                className="rp-card flex items-center justify-between gap-3 p-4"
              >
                <span>
                  <span className="block font-semibold text-rp-slate-900">
                    {v.modelo}
                  </span>
                  <span className="mt-0.5 block text-xs text-rp-slate-500">
                    {v.anoMin && v.anoMax
                      ? v.anoMin === v.anoMax
                        ? `${v.anoMax}`
                        : `${v.anoMin} a ${v.anoMax}`
                      : v.temZeroKm
                        ? "0 km"
                        : ""}
                  </span>
                </span>
                {v.valorRecente && (
                  <span className="shrink-0 text-sm font-semibold text-rp-primary-900">
                    {formatarValorFipe(v.valorRecente)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>

        {faqs.length > 0 && (
          <section className="mt-12">
            <h2 className="rp-section-heading text-2xl">
              Dúvidas sobre o preço do {f.nome}
            </h2>
            <div className="mt-6 space-y-4">
              {faqs.map((q) => (
                <Card key={q.q} className="p-5">
                  <h3 className="font-semibold text-rp-slate-900">{q.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-rp-slate-600">
                    {q.a}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        )}

        <section className="mt-12">
          <h2 className="rp-section-heading text-2xl">
            Comparar o {f.nome} com outro carro
          </h2>
          <ul className="mt-6 flex flex-wrap gap-2">
            {comparacoes.map((p) => (
              <li key={p.href}>
                <Link
                  href={p.href}
                  className="rp-card inline-block px-4 py-2 text-sm font-medium text-rp-slate-900"
                >
                  {p.a.nome} x {p.b.nome}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/comparar-fipe"
                className="rp-card inline-block px-4 py-2 text-sm font-semibold text-rp-primary-700"
              >
                Escolher outro modelo →
              </Link>
            </li>
          </ul>
        </section>

        <FipeGuiasCompra veiculo={nome} />

        <div className="mt-12">
          <FipeConsultaCta marca={f.marca} modelo={f.nome} />
        </div>
      </div>
    </div>
  );
}
