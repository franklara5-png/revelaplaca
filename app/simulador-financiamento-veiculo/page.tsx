import Link from "next/link";
import { SimuladorFinanciamento } from "@/components/ferramentas/simulador-financiamento";
import { PlacaSearchForm } from "@/components/landing/placa-search-form";
import { Card } from "@/components/ui";
import { jsonLdSeguro } from "@/lib/json-ld";
import { getSeoMetadata } from "@/lib/seo";

export const metadata = getSeoMetadata({
  title: "Simulador de financiamento de veículo: calcule a parcela",
  description:
    "Simulador de financiamento de carro grátis: informe preço, entrada, juros e prazo e veja a parcela, o total de juros e quanto o carro custa no fim.",
  path: "/simulador-financiamento-veiculo",
  keywords: [
    "simulador de financiamento de veículo",
    "simular financiamento de carro",
    "calcular parcela financiamento carro",
    "tabela price financiamento",
  ],
});

const FAQS = [
  {
    q: "Como a parcela do financiamento é calculada?",
    a: "Pela Tabela Price, o sistema de parcelas fixas usado no financiamento de veículos. A conta parte do valor financiado (preço menos a entrada), da taxa de juros ao mês e do número de parcelas. No começo a maior parte da parcela é juro; no fim, é amortização da dívida.",
  },
  {
    q: "Por que a parcela do banco veio maior que a do simulador?",
    a: "Porque o contrato soma custos que não são juros: IOF, tarifa de cadastro, registro do contrato e, muitas vezes, seguro. Tudo isso entra no CET (custo efetivo total), que o banco é obrigado a informar antes da assinatura. Compare propostas pelo CET, não só pela taxa de juros.",
  },
  {
    q: "Qual taxa de juros devo colocar?",
    a: "A da proposta que você recebeu. A taxa muda conforme o banco, o seu perfil de crédito, a idade do carro, a entrada e o prazo, então não existe um número único que sirva para todo mundo. Peça simulação em mais de uma instituição e use a taxa de cada uma aqui.",
  },
  {
    q: "Dar mais entrada compensa?",
    a: "Quanto maior a entrada, menor o valor financiado e menos juros você paga no total. Teste aqui mesmo: mude só a entrada e veja a diferença na linha de total de juros.",
  },
  {
    q: "O que conferir no carro antes de financiar?",
    a: "Se o veículo já tem gravame (financiamento de outra pessoa em aberto), restrição judicial, registro de leilão ou de sinistro. Carro com gravame ativo não transfere, e passagem por leilão ou sinistro derruba o valor de revenda e pode dificultar o seguro.",
  },
];

export default function SimuladorFinanciamentoPage() {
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

        <h1 className="rp-section-heading">
          Simulador de financiamento de veículo
        </h1>
        <p className="rp-body mt-4">
          Informe o preço do carro, a entrada, os juros e o prazo. Você vê a
          parcela, quanto vai de juros e quanto o carro custa no fim. Grátis e
          sem cadastro; nada do que você digita sai do seu aparelho.
        </p>

        <div className="mt-8">
          <SimuladorFinanciamento />
        </div>

        <h2 className="rp-section-heading mt-14 text-2xl">
          Como ler o resultado
        </h2>
        <ul className="rp-body mt-4 list-disc space-y-2 pl-5">
          <li>
            <strong>Parcela estimada:</strong> o valor fixo de cada mês, só com
            os juros informados.
          </li>
          <li>
            <strong>Total de juros:</strong> quanto você paga a mais por
            financiar em vez de comprar à vista.
          </li>
          <li>
            <strong>Total pago:</strong> entrada mais todas as parcelas. É o
            preço real do carro para você.
          </li>
          <li>
            <strong>Juros ao ano:</strong> a mesma taxa do mês, convertida para
            12 meses com juros compostos.
          </li>
        </ul>
        <p className="rp-body mt-4">
          Este simulador é uma calculadora: o RevelaPlaca não oferece crédito e
          não é correspondente bancário. A parcela do contrato depende da
          análise de cada banco.
        </p>

        <Card className="mt-12 border-rp-primary-100 bg-rp-primary-50">
          <h2 className="text-lg font-bold text-rp-primary-900">
            Antes de assinar, consulte a placa
          </h2>
          <p className="mt-2 text-sm text-rp-slate-600">
            Marca, modelo, ano, cor, município e valor FIPE de graça. Compare o
            preço pedido com a{" "}
            <Link href="/tabela-fipe" className="font-semibold text-rp-primary-700 hover:underline">
              Tabela FIPE
            </Link>{" "}
            antes de fechar o financiamento.
          </p>
          <div className="mt-5">
            <PlacaSearchForm />
          </div>
        </Card>

        <section className="mt-14">
          <h2 className="rp-section-heading text-2xl">Dúvidas frequentes</h2>
          <div className="mt-6 space-y-4">
            {FAQS.map((f) => (
              <Card key={f.q} className="p-5">
                <h3 className="font-semibold text-rp-slate-900">{f.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-rp-slate-600">{f.a}</p>
              </Card>
            ))}
          </div>
        </section>

        <p className="rp-body mt-12">
          Leia também:{" "}
          <Link
            href="/blog/comprar-carro-financiado-de-particular"
            className="font-semibold text-rp-primary-700 hover:underline"
          >
            como comprar carro financiado de particular
          </Link>{" "}
          e{" "}
          <Link
            href="/blog/gravame-o-que-e-como-consultar"
            className="font-semibold text-rp-primary-700 hover:underline"
          >
            o que é gravame
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
