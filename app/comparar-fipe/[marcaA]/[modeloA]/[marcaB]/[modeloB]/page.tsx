import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { FipeBreadcrumb } from "@/components/fipe";
import { SeletorComparacao } from "@/components/ferramentas/seletor-comparacao";
import { PlacaSearchForm } from "@/components/landing/placa-search-form";
import { Card } from "@/components/ui";
import { jsonLdSeguro } from "@/lib/json-ld";
import { getSeoMetadata } from "@/lib/seo";
import {
  buscarFamilia,
  formatarValorFipe,
  listarMarcas,
  paresSugeridosValidos,
  slugAnoFipe,
  type FipeFamilia,
} from "@/lib/fipe";
import {
  compararFamilias,
  enderecoVersus,
  mesmoLado,
  ordemCanonica,
  type FaixaAnoVersus,
  type LadoVersus,
} from "@/lib/fipe-versus";

// Mesma regra das outras paginas da FIPE: nada no build, gera na primeira
// visita e guarda uma semana. Os dados saem do cache da marca.
export const revalidate = 604_800;

export async function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{
    marcaA: string;
    modeloA: string;
    marcaB: string;
    modeloB: string;
  }>;
};

async function carregar(params: Props["params"]) {
  const p = await params;
  const a: LadoVersus = { marca: p.marcaA, modelo: p.modeloA };
  const b: LadoVersus = { marca: p.marcaB, modelo: p.modeloB };

  if (mesmoLado(a, b)) return { a, b, fa: null, fb: null };

  const [fa, fb] = await Promise.all([
    buscarFamilia(a.marca, a.modelo),
    buscarFamilia(b.marca, b.modelo),
  ]);
  return { a, b, fa, fb };
}

const carro = (f: FipeFamilia) => `${f.marca} ${f.nome}`;

const faixa = (f: FaixaAnoVersus | null) =>
  !f
    ? "—"
    : f.valorMin === f.valorMax
      ? formatarValorFipe(f.valorMin)
      : `${formatarValorFipe(f.valorMin)} a ${formatarValorFipe(f.valorMax)}`;

function SeloMaisBarato({ valor }: { valor: number }) {
  return (
    <span className="mt-1 block text-xs font-semibold text-rp-emerald-700 sm:hidden">
      {formatarValorFipe(valor)} a menos
    </span>
  );
}

export async function generateMetadata({ params }: Props) {
  const { a, b, fa, fb } = await carregar(params);
  const path = enderecoVersus(a, b);

  if (!fa || !fb) {
    return getSeoMetadata({
      title: "Comparação não encontrada",
      description: "Um dos modelos não foi encontrado na tabela FIPE.",
      path,
      noindex: true,
    });
  }

  // A ordem do endereco canonico: o titulo segue a mesma, para A x B e B x A
  // nao virarem duas paginas com titulos diferentes.
  const [x] = ordemCanonica(a, b);
  const [p, s] = mesmoLado(x, a) ? [fa, fb] : [fb, fa];
  const r = compararFamilias(p, s);

  return getSeoMetadata({
    title: `${carro(p)} x ${carro(s)}: preço na tabela FIPE`,
    description: `Compare a tabela FIPE do ${carro(p)} e do ${carro(s)} lado a lado${
      r.anosEmComum.length
        ? `, em ${r.anosEmComum.length} ${r.anosEmComum.length === 1 ? "ano-modelo" : "anos-modelo"}`
        : ""
    }. Veja qual custa menos e de quanto é a diferença.`,
    path,
    keywords: [
      `${p.nome} x ${s.nome}`,
      `${p.nome} ou ${s.nome}`,
      `comparar ${p.nome} e ${s.nome} fipe`,
    ],
  });
}

export default async function CompararFipeParPage({ params }: Props) {
  const { a, b, fa, fb } = await carregar(params);
  if (!fa || !fb) notFound();

  // B x A manda para A x B: uma comparacao, um endereco.
  const [x] = ordemCanonica(a, b);
  if (!mesmoLado(x, a)) permanentRedirect(enderecoVersus(a, b));

  const r = compararFamilias(fa, fb);
  const nomeA = carro(fa);
  const nomeB = carro(fb);
  const baseA = `/tabela-fipe/${a.marca}/${a.modelo}`;
  const baseB = `/tabela-fipe/${b.marca}/${b.modelo}`;

  const [marcas, pares] = await Promise.all([
    listarMarcas().catch(() => []),
    paresSugeridosValidos().catch(() => []),
  ]);
  const aqui = enderecoVersus(a, b);
  const outrosPares = pares
    .filter(
      (p) =>
        p.href !== aqui &&
        (p.href.includes(`/${a.marca}/${a.modelo}`) ||
          p.href.includes(`/${b.marca}/${b.modelo}`)),
    )
    .slice(0, 6);

  const recente = r.linhas.find((l) => l.diferenca !== null) ?? null;
  const empates = r.anosEmComum.length - r.aMaisBarato - r.bMaisBarato;

  const frasePlacar =
    r.anosEmComum.length === 0
      ? `O ${nomeA} e o ${nomeB} não têm nenhum ano-modelo em comum na tabela FIPE, então não há diferença para calcular: veja abaixo a faixa de preço de cada um.`
      : `Dos ${r.anosEmComum.length} anos-modelo que os dois têm na tabela FIPE, o ${fa.nome} tem a versão mais barata em ${r.aMaisBarato} e o ${fb.nome} em ${r.bMaisBarato}${
          empates > 0 ? ` (${empates} com o mesmo preço)` : ""
        }.`;

  const fraseRecente =
    recente && recente.a && recente.b && recente.diferenca !== null
      ? recente.diferenca === 0
        ? `No ano-modelo ${recente.ano}, a versão mais barata dos dois custa o mesmo: ${formatarValorFipe(recente.a.valorMin)}.`
        : `No ano-modelo ${recente.ano}, o ${fa.nome} parte de ${formatarValorFipe(recente.a.valorMin)} e o ${fb.nome} de ${formatarValorFipe(recente.b.valorMin)}: o ${
            recente.diferenca > 0 ? fa.nome : fb.nome
          } sai ${formatarValorFipe(Math.abs(recente.diferenca))} mais barato.`
      : null;

  const faqs = [
    {
      q: `Qual é mais barato na tabela FIPE: ${fa.nome} ou ${fb.nome}?`,
      a: [frasePlacar, fraseRecente].filter(Boolean).join(" "),
    },
    {
      q: `A comparação entre ${fa.nome} e ${fb.nome} é entre versões iguais?`,
      a: `Não. As versões de um modelo não se equivalem às do outro. A tabela mostra a faixa completa de cada um em cada ano-modelo, e a diferença é entre a versão mais barata do ${fa.nome} e a mais barata do ${fb.nome}.`,
    },
    {
      q: `O preço FIPE é o que vou pagar em um ${fa.nome} ou em um ${fb.nome}?`,
      a: "Não necessariamente. A FIPE é uma média nacional e serve de referência para negociação, seguro e financiamento. O preço real varia com região, quilometragem, estado de conservação e histórico: um carro com passagem por leilão ou sinistro vale menos que a tabela.",
    },
  ];

  const celulaAno = (
    f: FaixaAnoVersus | null,
    familia: FipeFamilia,
    base: string,
  ) =>
    f && familia.anosComPagina.includes(f.ano) ? (
      <Link
        href={`${base}/${slugAnoFipe(f.ano)}`}
        className="font-medium text-rp-primary-700 hover:underline"
      >
        {faixa(f)}
      </Link>
    ) : (
      faixa(f)
    );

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
            { label: "Comparar", href: "/comparar-fipe" },
            { label: `${fa.nome} x ${fb.nome}` },
          ]}
        />

        <h1 className="rp-section-heading">
          {nomeA} x {nomeB} na tabela FIPE
        </h1>

        <p className="rp-body mt-4 max-w-3xl">
          {frasePlacar} {fraseRecente}
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {(
            [
              [fa, baseA],
              [fb, baseB],
            ] as const
          ).map(([f, base]) => (
            <Card key={base} className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-rp-slate-400">
                {f.marca}
              </p>
              <p className="mt-1 text-2xl font-bold text-rp-primary-900">
                {f.nome}
              </p>
              <p className="mt-2 text-sm text-rp-slate-600">
                {f.versoes.length} versões
                {f.anoMin && f.anoMax
                  ? f.anoMin === f.anoMax
                    ? `, ano-modelo ${f.anoMax}`
                    : `, de ${f.anoMin} a ${f.anoMax}`
                  : ""}
                {f.temZeroKm ? ", com 0 km" : ""}
              </p>
              <p className="mt-1 text-sm text-rp-slate-600">
                FIPE de {formatarValorFipe(f.valorMin)} a{" "}
                {formatarValorFipe(f.valorMax)}
              </p>
              <Link
                href={base}
                className="mt-3 inline-block text-sm font-semibold text-rp-primary-700 hover:underline"
              >
                Ver tabela FIPE {f.nome} →
              </Link>
            </Card>
          ))}
        </div>

        <h2 className="rp-section-heading mt-12 text-2xl">
          Preço ano a ano: {fa.nome} e {fb.nome}
        </h2>
        <Card className="mt-6 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Faixa de preço FIPE do {nomeA} e do {nomeB} por ano-modelo
              </caption>
              <thead>
                <tr className="border-b border-rp-slate-100 bg-rp-slate-50">
                  <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900 sm:px-6">
                    Ano
                  </th>
                  <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                    {fa.nome}
                  </th>
                  <th scope="col" className="px-4 py-4 font-semibold text-rp-slate-900">
                    {fb.nome}
                  </th>
                  {/* No celular a quarta coluna nao cabe: o aviso de "mais
                      barato" vai dentro da celula do carro que ganhou. */}
                  <th scope="col" className="hidden px-4 py-4 font-semibold text-rp-slate-900 sm:table-cell">
                    Mais barato
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.linhas.map((l) => (
                  <tr
                    key={l.ano}
                    className="border-b border-rp-slate-100 last:border-0"
                  >
                    <th scope="row" className="px-4 py-4 font-semibold text-rp-slate-900 sm:px-6">
                      {l.ano}
                    </th>
                    <td className="px-4 py-4 text-rp-slate-600">
                      {celulaAno(l.a, fa, baseA)}
                      {l.diferenca !== null && l.diferenca > 0 && (
                        <SeloMaisBarato valor={l.diferenca} />
                      )}
                    </td>
                    <td className="px-4 py-4 text-rp-slate-600">
                      {celulaAno(l.b, fb, baseB)}
                      {l.diferenca !== null && l.diferenca < 0 && (
                        <SeloMaisBarato valor={-l.diferenca} />
                      )}
                    </td>
                    <td className="hidden px-4 py-4 text-rp-slate-900 sm:table-cell">
                      {l.diferenca === null ? (
                        <span className="text-rp-slate-400">—</span>
                      ) : l.diferenca === 0 ? (
                        "Mesmo preço"
                      ) : (
                        <>
                          <span className="font-semibold">
                            {l.diferenca > 0 ? fa.nome : fb.nome}
                          </span>
                          <span className="block whitespace-nowrap text-xs text-rp-slate-500">
                            {formatarValorFipe(Math.abs(l.diferenca))} a menos
                          </span>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <p className="mt-3 text-sm text-rp-slate-500">
          Cada célula mostra da versão mais barata à mais cara do modelo naquele
          ano. A indicação de mais barato compara as versões mais baratas de
          cada um. O traço indica ano sem preço na tabela FIPE para o
          modelo.
          {fa.referencia || fb.referencia
            ? ` Referência FIPE: ${[...new Set([fa.referencia, fb.referencia].filter(Boolean))].join(" e ")}.`
            : ""}
        </p>

        <h2 className="rp-section-heading mt-12 text-2xl">
          Perguntas frequentes
        </h2>
        <dl className="mt-6 space-y-4">
          {faqs.map((f) => (
            <Card key={f.q} className="p-5">
              <dt className="font-semibold text-rp-slate-900">{f.q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-rp-slate-600">
                {f.a}
              </dd>
            </Card>
          ))}
        </dl>

        <Card className="mt-12 border-rp-primary-100 bg-rp-primary-50">
          <h2 className="text-lg font-bold text-rp-primary-900">
            Achou um {fa.nome} ou um {fb.nome} para comprar?
          </h2>
          <p className="mt-2 text-sm text-rp-slate-600">
            Consulte a placa de graça antes de negociar: marca, modelo, ano,
            cor, município e valor FIPE do carro que está na sua frente.
          </p>
          <div className="mt-6">
            <PlacaSearchForm />
          </div>
        </Card>

        {outrosPares.length > 0 && (
          <section className="mt-12">
            <h2 className="rp-section-heading text-2xl">Outras comparações</h2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {outrosPares.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    className="rp-card inline-block px-4 py-2 text-sm font-medium text-rp-slate-900"
                  >
                    {p.a.nome} x {p.b.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-12">
          <h2 className="rp-section-heading text-2xl">Comparar outros carros</h2>
          <div className="mt-6">
            <SeletorComparacao
              marcas={marcas.map((m) => ({ slug: m.slugMarca, nome: m.marca }))}
              inicialA={a}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
