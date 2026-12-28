import Link from "next/link";
import { SeletorComparacao } from "@/components/ferramentas/seletor-comparacao";
import { Card } from "@/components/ui";
import { jsonLdSeguro } from "@/lib/json-ld";
import { getSeoMetadata } from "@/lib/seo";
import { listarMarcas, paresSugeridosValidos } from "@/lib/fipe";

// As marcas e os pares saem do cache da FIPE; a pagina fica uma semana guardada.
export const revalidate = 604_800;

export const metadata = getSeoMetadata({
  title: "Comparar tabela FIPE: dois carros lado a lado",
  description:
    "Comparador FIPE grátis: escolha dois modelos e veja o preço de cada um, ano a ano, lado a lado. Descubra qual custa menos e quanto é a diferença.",
  path: "/comparar-fipe",
  keywords: [
    "comparar tabela fipe",
    "comparador fipe",
    "comparar preço de carros",
    "comparar carros fipe",
  ],
});

const FAQS = [
  {
    q: "Como comparar o preço de dois carros na tabela FIPE?",
    a: "Escolha a marca e o modelo de cada carro e clique em comparar. A página mostra, para cada ano-modelo, a faixa de preço FIPE de um e do outro e a diferença entre a versão mais barata de cada um.",
  },
  {
    q: "A comparação é entre versões iguais?",
    a: "Não. Cada modelo tem várias versões (motor, câmbio, acabamento) e elas não se equivalem entre marcas. Por isso a comparação mostra a faixa completa de cada modelo no ano, da versão mais barata à mais cara, e a diferença é calculada entre as mais baratas.",
  },
  {
    q: "O carro mais barato na FIPE é sempre o melhor negócio?",
    a: "Não. A FIPE é uma média nacional de preço e não considera quilometragem, estado de conservação nem histórico. Um carro com passagem por leilão, sinistro ou restrição vale menos que a tabela. Antes de fechar, consulte a placa do carro que você está vendo.",
  },
];

export default async function CompararFipePage() {
  const [marcas, pares] = await Promise.all([
    listarMarcas().catch(() => []),
    paresSugeridosValidos().catch(() => []),
  ]);

  return (
    <div className="px-4 pb-20 pt-28">
      <div className="mx-auto max-w-3xl">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdSeguro({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: FAQS.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            }),
          }}
        />

        <p className="rp-section-eyebrow">Tabela FIPE</p>
        <h1 className="rp-section-heading mt-2">
          Comparar tabela FIPE de dois carros
        </h1>
        <p className="rp-body mt-4">
          Em dúvida entre dois modelos? Escolha os dois e veja o preço FIPE de
          cada um, ano a ano, lado a lado. Grátis e sem cadastro.
        </p>

        <div className="mt-8">
          <SeletorComparacao
            marcas={marcas.map((m) => ({ slug: m.slugMarca, nome: m.marca }))}
          />
        </div>

        {pares.length > 0 && (
          <>
            <h2 className="rp-section-heading mt-14 text-2xl">
              Comparações prontas
            </h2>
            <p className="rp-body mt-4">
              Pares do mesmo segmento, para abrir com um clique.
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {pares.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    className="rp-card block p-4 text-sm font-semibold text-rp-slate-900 hover:text-rp-primary-900"
                  >
                    {p.a.marca} {p.a.nome}{" "}
                    <span className="font-normal text-rp-slate-400">x</span>{" "}
                    {p.b.marca} {p.b.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        <h2 className="rp-section-heading mt-14 text-2xl">
          Como ler a comparação
        </h2>
        <p className="rp-body mt-4">
          A tabela FIPE tem um preço para cada versão, ano e combustível. Para
          comparar dois modelos, juntamos as versões de cada um e mostramos, em
          cada ano-modelo, do preço mais baixo ao mais alto. A coluna de
          diferença compara a versão mais barata de um com a mais barata do
          outro.
        </p>
        <p className="rp-body mt-4">
          Use o resultado como ponto de partida. O preço que o vendedor pede
          depende da quilometragem, do estado do carro e do histórico dele.
        </p>

        <h2 className="rp-section-heading mt-14 text-2xl">
          Perguntas frequentes
        </h2>
        <dl className="mt-6 space-y-4">
          {FAQS.map((f) => (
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
            Já escolheu o carro?
          </h2>
          <p className="mt-2 text-sm text-rp-slate-600">
            Consulte a placa de graça e veja marca, modelo, ano, cor e valor
            FIPE do carro que você está negociando.
          </p>
          <Link
            href="/#consultar"
            className="mt-4 inline-block text-sm font-semibold text-rp-primary-700 hover:underline"
          >
            Consultar uma placa →
          </Link>
        </Card>
      </div>
    </div>
  );
}
