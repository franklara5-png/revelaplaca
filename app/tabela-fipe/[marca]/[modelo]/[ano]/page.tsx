import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FipeBreadcrumb,
  FipeConsultaCta,
  FipeGuiasCompra,
} from "@/components/fipe";
import { Card } from "@/components/ui";
import { jsonLdSeguro } from "@/lib/json-ld";
import { getSeoMetadata } from "@/lib/seo";
import {
  ANO_ZERO_KM,
  anoDoSlug,
  buscarFamiliaAno,
  formatarAnoFipe,
  formatarValorFipe,
  slugAnoFipe,
  type FipeFamiliaAno,
} from "@/lib/fipe";
import { SITE_NAME } from "@/lib/site-url";

// Mesma regra das outras paginas da FIPE: nada no build, gera na primeira
// visita e guarda uma semana. Os dados saem do cache da marca (lib/fipe.ts),
// entao esta pagina nao custa ida nova ao banco.
export const revalidate = 604_800;

export async function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ marca: string; modelo: string; ano: string }>;
};

async function carregar(params: Props["params"]) {
  const { marca, modelo, ano: slugAno } = await params;
  const ano = anoDoSlug(slugAno);
  const dados = ano === null ? null : await buscarFamiliaAno(marca, modelo, ano);
  return { marca, modelo, slugAno, dados };
}

function nomes(d: FipeFamiliaAno) {
  const carro = `${d.familia.marca} ${d.familia.nome}`;
  return { carro, comAno: `${carro} ${formatarAnoFipe(d.ano)}` };
}

const faixa = (d: FipeFamiliaAno) =>
  d.valorMin === d.valorMax
    ? formatarValorFipe(d.valorMin)
    : `${formatarValorFipe(d.valorMin)} a ${formatarValorFipe(d.valorMax)}`;

export async function generateMetadata({ params }: Props) {
  const { marca, modelo, slugAno, dados } = await carregar(params);
  const path = `/tabela-fipe/${marca}/${modelo}/${slugAno}`;

  if (!dados) {
    return getSeoMetadata({
      title: "Ano não encontrado",
      description: "Ano-modelo não encontrado na tabela FIPE.",
      path,
      noindex: true,
    });
  }

  const { comAno } = nomes(dados);
  return getSeoMetadata({
    title: `Tabela FIPE ${comAno}: preço das ${dados.versoes} versões`,
    description: `Tabela FIPE do ${comAno}: ${dados.versoes} versões, de ${faixa(dados)}. Veja o preço de cada versão e combustível em ${SITE_NAME}.`,
    path,
    keywords: [
      `tabela fipe ${dados.familia.nome} ${formatarAnoFipe(dados.ano)}`,
      `fipe ${dados.familia.nome} ${formatarAnoFipe(dados.ano)}`,
      `preço ${comAno}`,
    ],
  });
}

export default async function TabelaFipeAnoPage({ params }: Props) {
  const { marca: slugMarca, modelo: slugFamilia, dados: d } = await carregar(params);
  if (!d) notFound();

  const f = d.familia;
  const { carro, comAno } = nomes(d);
  const zeroKm = d.ano === ANO_ZERO_KM;
  const rotuloAno = formatarAnoFipe(d.ano);
  const base = `/tabela-fipe/${slugMarca}/${slugFamilia}`;
  const referencia = d.referencias.join(" e ");
  const maisBarata = d.linhas[0];
  const maisCara = d.linhas[d.linhas.length - 1];
  const outrosAnos = f.anosComPagina.filter((a) => a !== d.ano);

  const faqs = [
    {
      q: `Qual o valor da tabela FIPE do ${comAno}?`,
      a: `Depende da versão. ${referencia ? `Na referência ${referencia}, o` : "O"} ${comAno} vai de ${formatarValorFipe(d.valorMin)} (${maisBarata.modelo}) a ${formatarValorFipe(d.valorMax)} (${maisCara.modelo}), entre ${d.versoes} versões.`,
    },
    ...(d.anterior
      ? [
          {
            q: `Quanto o ${f.nome} ${d.ano} custa a mais que o ${d.anterior.ano}?`,
            a: `Pela tabela FIPE, o ${f.nome} ${d.ano} mais barato está em ${formatarValorFipe(d.valorMin)} e o ${d.anterior.ano} mais barato em ${formatarValorFipe(d.anterior.valorMin)}. As versões mudam de um ano para o outro, então a comparação é entre os mais baratos de cada ano, não entre a mesma versão.`,
          },
        ]
      : []),
    {
      q: `O preço da FIPE é o que vou pagar em um ${comAno}?`,
      a: zeroKm
        ? `Não necessariamente. A FIPE do 0 km é uma média de preço de carro novo; a concessionária pode cobrar mais ou menos conforme estoque, cor e opcionais.`
        : `Não. A FIPE é uma média nacional e serve de referência para negociação, seguro e financiamento. O preço real varia com região, quilometragem, estado de conservação e histórico: um carro com passagem por leilão ou sinistro vale menos que a tabela.`,
    },
  ];

  return (
    <div className="px-4 pb-20 pt-28">
      <div className="mx-auto max-w-5xl">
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

        <FipeBreadcrumb
          items={[
            { label: "Tabela FIPE", href: "/tabela-fipe" },
            { label: f.marca, href: `/tabela-fipe/${slugMarca}` },
            { label: f.nome, href: base },
            { label: rotuloAno },
          ]}
        />

        <h1 className="rp-section-heading">Tabela FIPE {comAno}</h1>

        <p className="rp-body mt-4 max-w-3xl">
          O {comAno} tem {d.versoes} versões na tabela FIPE, com valores de{" "}
          {faixa(d)}. A mais barata é a {maisBarata.modelo} e a mais cara, a{" "}
          {maisCara.modelo}
          {maisCara.modelo.endsWith(".") ? "" : "."}
          {d.anterior &&
            ` No ano-modelo ${d.anterior.ano}, o ${f.nome} mais barato está em ${formatarValorFipe(d.anterior.valorMin)}.`}
        </p>

        {referencia && (
          <p className="mt-2 text-sm text-rp-slate-500">
            Referência FIPE: {referencia}
          </p>
        )}

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
              Versões em {rotuloAno}
            </p>
            <p className="mt-1 text-2xl font-bold text-rp-primary-900">
              {d.versoes}
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
              A partir de
            </p>
            <p className="mt-1 text-2xl font-bold text-rp-slate-900">
              {formatarValorFipe(d.valorMin)}
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
              Até
            </p>
            <p className="mt-1 text-2xl font-bold text-rp-slate-900">
              {formatarValorFipe(d.valorMax)}
            </p>
          </Card>
        </div>

        <h2 className="rp-section-heading mt-12 text-2xl">
          Preço de cada versão do {f.nome} {rotuloAno}
        </h2>
        <Card className="mt-6 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Preços da tabela FIPE do {comAno} por versão e combustível
              </caption>
              <thead>
                <tr className="border-b border-rp-slate-100 bg-rp-slate-50">
                  <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900 sm:px-6">
                    Versão
                  </th>
                  <th scope="col" className="hidden px-4 py-4 font-semibold text-rp-slate-900 sm:table-cell">
                    Combustível
                  </th>
                  <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                    Valor FIPE
                  </th>
                  <th scope="col" className="hidden px-4 py-4 font-semibold text-rp-slate-900 sm:table-cell">
                    Código
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.linhas.map((l) => (
                  <tr
                    key={`${l.codigo}-${l.combustivel}`}
                    className="border-b border-rp-slate-100 last:border-0"
                  >
                    <td className="px-4 py-4 sm:px-6">
                      <Link
                        href={`/tabela-fipe/${slugMarca}/${l.slugModelo}`}
                        className="font-medium text-rp-primary-700 hover:underline"
                      >
                        {l.modelo}
                      </Link>
                      {/* No celular o preco precisa caber sem rolar para o lado. */}
                      {l.combustivel && (
                        <span className="mt-0.5 block text-xs text-rp-slate-500 sm:hidden">
                          {l.combustivel}
                        </span>
                      )}
                    </td>
                    <td className="hidden px-4 py-4 text-rp-slate-600 sm:table-cell">
                      {l.combustivel || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold text-rp-primary-900">
                      {formatarValorFipe(l.valor)}
                    </td>
                    <td className="hidden px-4 py-4 font-mono text-xs text-rp-slate-500 sm:table-cell">
                      {l.codigo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {(d.anterior || d.seguinte) && (
          <section className="mt-12">
            <h2 className="rp-section-heading text-2xl">
              {f.nome} {d.ano} comparado aos anos vizinhos
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[d.anterior, d.seguinte].map(
                (v) =>
                  v && (
                    <Card key={v.ano} className="p-5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                        {f.nome} {v.ano} · {v.versoes}{" "}
                        {v.versoes === 1 ? "versão" : "versões"}
                      </p>
                      <p className="mt-1 text-lg font-bold text-rp-slate-900">
                        {v.valorMin === v.valorMax
                          ? formatarValorFipe(v.valorMin)
                          : `${formatarValorFipe(v.valorMin)} a ${formatarValorFipe(v.valorMax)}`}
                      </p>
                      {f.anosComPagina.includes(v.ano) && (
                        <Link
                          href={`${base}/${slugAnoFipe(v.ano)}`}
                          className="mt-2 inline-block text-sm font-semibold text-rp-primary-700 hover:underline"
                        >
                          Ver tabela FIPE {f.nome} {v.ano}
                        </Link>
                      )}
                    </Card>
                  ),
              )}
            </div>
          </section>
        )}

        {outrosAnos.length > 0 && (
          <section className="mt-12">
            <h2 className="rp-section-heading text-2xl">
              Outros anos do {carro}
            </h2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {outrosAnos.map((a) => (
                <li key={a}>
                  <Link
                    href={`${base}/${slugAnoFipe(a)}`}
                    className="rp-card inline-block px-4 py-2 text-sm font-medium text-rp-slate-900"
                  >
                    {formatarAnoFipe(a)}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-rp-slate-600">
              <Link
                href={base}
                className="font-semibold text-rp-primary-700 hover:underline"
              >
                Ver todos os anos e as {f.versoes.length} versões do {carro}
              </Link>
            </p>
          </section>
        )}

        <section className="mt-12">
          <h2 className="rp-section-heading text-2xl">
            Dúvidas sobre o preço do {f.nome} {rotuloAno}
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

        <FipeGuiasCompra veiculo={comAno} />

        <div className="mt-12">
          <FipeConsultaCta marca={f.marca} modelo={f.nome} />
        </div>
      </div>
    </div>
  );
}
