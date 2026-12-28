import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ConsultaCtaMobile,
  ConsultaResultado,
  ConsultaTurnstileGate,
  VehicleJsonLd,
} from "@/components/consulta";
import { Placa3D } from "@/components/brand";
import { enderecoFipeDoVeiculo } from "@/lib/fipe";
import { getSeoMetadata } from "@/lib/seo";
import { getSiteUrl, SITE_NAME } from "@/lib/site-url";
import { formatarPlaca, normalizarPlaca, validarPlaca } from "@/lib/placa";
import {
  buscarOutrosModelo,
  buscarVeiculoGuardado,
  cacheValido,
  veiculoParaResposta,
} from "@/lib/veiculos";

type PageProps = {
  params: Promise<{ placa: string }>;
  searchParams: Promise<{ atualizar?: string }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { placa: placaParam } = await params;
  const { atualizar } = await searchParams;
  const placa = normalizarPlaca(placaParam);

  if (!validarPlaca(placa)) {
    return getSeoMetadata({
      title: "Placa inválida",
      description: "O formato da placa informado não é válido.",
      path: `/consulta/${placaParam}`,
      noindex: true,
    });
  }

  // Registro vencido tambem serve: a ficha (marca, modelo, ano, cor) nao muda
  // com o tempo. Antes a pagina virava noindex no dia em que o cache de 30
  // dias vencia e saia do Google um mes depois de entrar.
  const cache = await buscarVeiculoGuardado(placa).catch(() => null);
  const placaFmt = formatarPlaca(placa);

  if (cache?.marca && cache?.modelo && !atualizar) {
    const ano = cache.anoModelo ?? cache.anoFabricacao ?? "";
    const title = `Placa ${placaFmt} — ${cache.marca} ${cache.modelo} ${ano}`.trim();
    const description = `Consulta gratuita da placa ${placaFmt}: ${cache.marca} ${cache.modelo}${ano ? ` ${ano}` : ""}${cache.cor ? `, cor ${cache.cor}` : ""}. Veja valor FIPE e histórico veicular.`;

    return getSeoMetadata({
      title,
      description,
      path: `/consulta/${placa}`,
      ogImage: `${getSiteUrl()}/og/${placa}`,
    });
  }

  // Sem cache a pagina e so o portao do Turnstile: conteudo identico para
  // qualquer placa em formato valido. Indexar isso seria abrir ~500 milhoes de
  // URLs duplicadas para o Googlebot. So a versao com dados reais e indexavel.
  return getSeoMetadata({
    title: `Placa ${placaFmt} — Consulta veicular grátis`,
    description: `Consulte a placa ${placaFmt} gratuitamente. Veja marca, modelo, ano, cor, município e valor FIPE em ${SITE_NAME}.`,
    path: `/consulta/${placa}`,
    noindex: true,
  });
}

export default async function ConsultaVeicularPage({
  params,
  searchParams,
}: PageProps) {
  const { placa: placaParam } = await params;
  const { atualizar } = await searchParams;
  const placa = normalizarPlaca(placaParam);

  if (!validarPlaca(placa)) {
    notFound();
  }

  const cache = await buscarVeiculoGuardado(placa).catch(() => null);
  const vencido = cache ? !cacheValido(cache) : false;

  // O portao aparece quando nao ha nada guardado, ou quando a pessoa pediu
  // para atualizar uma ficha vencida. Com a ficha dentro do prazo o pedido de
  // atualizar e ignorado: a API devolveria o mesmo cache.
  if (!cache || (vencido && Boolean(atualizar))) {
    return (
      <div className="px-4 pb-20 pt-28">
        <div className="mx-auto max-w-3xl text-center">
          <p className="rp-section-eyebrow">Consulta veicular</p>
          <div aria-hidden className="mt-6 flex justify-center">
            <Placa3D placa={placa} size="md" />
          </div>
          <h1 className="rp-section-heading mt-8">
            Placa {formatarPlaca(placa)}
          </h1>
          <p className="rp-body mx-auto mt-4 max-w-xl">
            Confirme abaixo para consultar os dados básicos deste veículo
            gratuitamente.
          </p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <ConsultaTurnstileGate placa={placa} />
        </div>
      </div>
    );
  }

  const dados = veiculoParaResposta(cache);
  const outrosModelo = dados.modelo
    ? await buscarOutrosModelo(dados.modelo, placa).catch(() => [])
    : [];
  const fipeHref = await enderecoFipeDoVeiculo(dados).catch(() => "/tabela-fipe");

  return (
    <>
      <VehicleJsonLd placa={placa} dados={dados} />
      <div className="px-4 pb-24 pt-28">
        <div className="mx-auto max-w-3xl">
          <ConsultaResultado
            placa={placa}
            dados={dados}
            outrosModelo={outrosModelo}
            fipeHref={fipeHref}
            consultadoEm={cache.consultadoEm}
            vencido={vencido}
          />
        </div>
      </div>
      <ConsultaCtaMobile placa={placa} />
    </>
  );
}
