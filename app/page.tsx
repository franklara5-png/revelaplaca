import { jsonLdSeguro } from "@/lib/json-ld";
import {
  Hero,
  ComoFunciona,
  RelatorioPreview,
  Comparacao,
  Faq,
  FaqJsonLd,
} from "@/components/landing";
import { GuiasHome, MarcasFipeHome } from "@/components/landing/guias-home";
import { PlacaSearchForm } from "@/components/landing/placa-search-form";
import { Section } from "@/components/ui";
import {
  getOrganizationJsonLd,
  getSeoMetadata,
  getRelatorioProdutoJsonLd,
  getWebSiteJsonLd,
} from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site-url";

export const metadata = getSeoMetadata({
  // O titulo era so o slogan: "consultar placa" nao aparecia em lugar nenhum.
  title: `Consultar placa grátis: histórico, leilão e FIPE | ${SITE_NAME}`,
  description: SITE_DESCRIPTION,
  path: "/",
  keywords: ["revelar placa", "consulta placa", "leilão carro", "histórico veicular"],
});

// A seção de marcas lê o banco; regenera uma vez por dia, como a tabela FIPE.
export const revalidate = 86_400;

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro(getOrganizationJsonLd()),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro(getWebSiteJsonLd()),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro(getRelatorioProdutoJsonLd()),
        }}
      />
      <FaqJsonLd />
      <Hero />
      <ComoFunciona />
      <RelatorioPreview />
      <Comparacao />
      <Faq />
      <GuiasHome />
      <MarcasFipeHome />
      <Section variant="primary" className="text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold md:text-3xl">
            Pronto para revelar o histórico da placa?
          </h2>
          <p className="mt-3 text-rp-primary-100">
            Digite a placa abaixo e veja os dados básicos em segundos.
          </p>
          <div className="mt-8 flex justify-center [&_input]:border-white/20 [&_input]:bg-white/10 [&_input]:text-white [&_input]:placeholder:text-white/50">
            <PlacaSearchForm />
          </div>
          <p className="mt-6 text-center text-xs text-rp-primary-100/60">
            Operado pela Altivia, CNPJ 63.101.423/0001-18
          </p>
        </div>
      </Section>
    </>
  );
}
