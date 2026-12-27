import Link from "next/link";
import { ConversorPlaca } from "@/components/ferramentas/conversor-placa";
import { Card } from "@/components/ui";
import { jsonLdSeguro } from "@/lib/json-ld";
import { getSeoMetadata } from "@/lib/seo";

export const metadata = getSeoMetadata({
  title: "Converter placa antiga para Mercosul (e Mercosul para antiga)",
  description:
    "Conversor de placa grátis: digite a placa antiga e veja como fica no padrão Mercosul, ou o contrário. Entenda a regra de conversão, com tabela.",
  path: "/converter-placa-mercosul",
  keywords: [
    "converter placa mercosul",
    "converter placa antiga para mercosul",
    "placa mercosul para antiga",
    "conversor de placa",
  ],
});

const TABELA = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

const FAQS = [
  {
    q: "Como converter a placa antiga para Mercosul?",
    a: "Só o quinto caractere muda: o segundo número da placa antiga vira uma letra, seguindo a ordem 0=A, 1=B, 2=C, 3=D, 4=E, 5=F, 6=G, 7=H, 8=I e 9=J. As três letras e os outros números continuam iguais. Exemplo: ABC-1234 vira ABC1C34.",
  },
  {
    q: "Como descobrir a placa antiga a partir da Mercosul?",
    a: "Faça o caminho inverso: troque a letra da quinta posição pelo número correspondente (A=0 até J=9). Se a letra for de K a Z, a placa já nasceu no padrão Mercosul e não existe placa antiga equivalente.",
  },
  {
    q: "O veículo muda de identificação quando troca para a placa Mercosul?",
    a: "Não. É o mesmo veículo e o mesmo histórico; muda apenas a forma de escrever a placa. Por isso uma consulta pela placa antiga e outra pela Mercosul convertida tratam do mesmo carro.",
  },
  {
    q: "Sou obrigado a trocar a placa antiga pela Mercosul?",
    a: "A troca acontece em situações específicas, como primeiro emplacamento, transferência para outro município ou estado, mudança de categoria e placa danificada, furtada ou extraviada. As regras são do Contran e do Detran de cada estado; confirme no Detran do seu estado antes de fazer o serviço.",
  },
];

export default function ConverterPlacaMercosulPage() {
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
          Converter placa antiga para Mercosul
        </h1>
        <p className="rp-body mt-4">
          Digite a placa em qualquer um dos dois formatos e veja o outro na
          hora. Grátis, sem cadastro, e funciona nos dois sentidos.
        </p>

        <div className="mt-8">
          <ConversorPlaca />
        </div>

        <h2 className="rp-section-heading mt-14 text-2xl">
          A regra de conversão
        </h2>
        <p className="rp-body mt-4">
          A placa antiga tem três letras e quatro números (ABC-1234). A
          Mercosul tem três letras, um número, uma letra e dois números
          (ABC1C34). Na conversão, só o <strong>segundo número</strong> muda:
          ele vira a letra da tabela abaixo.
        </p>

        <Card className="mt-6 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-center text-sm">
              <caption className="sr-only">
                Número da placa antiga e a letra correspondente na placa Mercosul
              </caption>
              <tbody>
                <tr className="border-b border-rp-slate-100 bg-rp-slate-50">
                  <th scope="row" className="px-4 py-3 text-left font-semibold text-rp-slate-900">
                    Número (antiga)
                  </th>
                  {TABELA.map((_, i) => (
                    <td key={i} className="px-2 py-3 font-mono font-semibold text-rp-slate-900">
                      {i}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3 text-left font-semibold text-rp-slate-900">
                    Letra (Mercosul)
                  </th>
                  {TABELA.map((letra) => (
                    <td key={letra} className="px-2 py-3 font-mono font-semibold text-rp-primary-900">
                      {letra}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <p className="rp-body mt-6">
          Exemplos: <strong>ABC-1234</strong> vira <strong>ABC1C34</strong>;{" "}
          <strong>XYZ-9090</strong> vira <strong>XYZ9A90</strong>.
        </p>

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
          Vai comprar um carro usado? Depois de converter, vale{" "}
          <Link href="/#consultar" className="font-semibold text-rp-primary-700 hover:underline">
            consultar a placa
          </Link>{" "}
          e conferir o{" "}
          <Link href="/tabela-fipe" className="font-semibold text-rp-primary-700 hover:underline">
            preço na Tabela FIPE
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
