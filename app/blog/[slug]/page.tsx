import { jsonLdSeguro } from "@/lib/json-ld";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import {
  getAllPostSlugs,
  getPostBySlug,
  getRelatedPosts,
} from "@/lib/blog";
import { PostHeader, RelatedPosts } from "@/components/blog";
import { PlacaSearchForm } from "@/components/landing/placa-search-form";
import { Card, Button } from "@/components/ui";
import { getSeoMetadata } from "@/lib/seo";
import { getSiteUrl, SITE_NAME } from "@/lib/site-url";

export const revalidate = 3600;

export async function generateStaticParams() {
  return getAllPostSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) {
    return getSeoMetadata({
      title: "Post não encontrado",
      description: "Artigo não encontrado.",
      path: `/blog/${slug}`,
      noindex: true,
    });
  }

  return getSeoMetadata({
    title: post.title,
    description: post.description,
    path: `/blog/${slug}`,
    type: "article",
    // Só sobrescreve a OG dinâmica se o frontmatter tiver URL absoluta.
    ogImage:
      post.image && /^https?:\/\//i.test(post.image) ? post.image : undefined,
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const siteUrl = getSiteUrl();
  const postUrl = `${siteUrl}/blog/${slug}`;
  const related = getRelatedPosts(slug, post.category);

  // O FAQPage do JSON-LD so vale se as mesmas perguntas estiverem na tela (o
  // Google trata dado estruturado sem conteudo visivel como marcacao enganosa).
  // 26 posts tinham as perguntas so no frontmatter. Post que ja escreve a
  // secao no proprio texto nao ganha uma segunda.
  const faqs = post.faqs ?? [];
  const faqNoTexto = /^##\s+Perguntas frequentes/im.test(post.content);

  const jsonLdGraph = [
    {
      "@type": "BlogPosting",
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      author: {
        "@type": "Organization",
        name: post.author ?? SITE_NAME,
        url: siteUrl,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon.svg`,
        },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": postUrl },
      url: postUrl,
      inLanguage: "pt-BR",
      ...(post.image && /^https?:\/\//i.test(post.image)
        ? { image: post.image }
        : { image: `${siteUrl}/blog/${slug}/opengraph-image` }),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: siteUrl },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: `${siteUrl}/blog`,
        },
        { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
      ],
    },
    ...(post.faqs && post.faqs.length > 0
      ? [
          {
            "@type": "FAQPage",
            mainEntity: post.faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: { "@type": "Answer", text: faq.answer },
            })),
          },
        ]
      : []),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro({
            "@context": "https://schema.org",
            "@graph": jsonLdGraph,
          }),
        }}
      />

      <div className="px-4 pb-20 pt-28">
        <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-12">
          <article className="min-w-0">
            <PostHeader post={post} />
            <div className="prose-rp">
              {/* remark-gfm: tabela nao e markdown padrao, e sim extensao GFM.
                  Sem este plugin as tabelas dos posts saiam como texto cru na
                  tela — "| Limitacao | Impacto |" literal, em producao. */}
              <MDXRemote
                source={post.content}
                options={{
                  mdxOptions: { remarkPlugins: [remarkGfm] },
                }}
              />
            </div>

            {faqs.length > 0 && !faqNoTexto && (
              <section aria-labelledby="perguntas-frequentes" className="mt-12">
                <h2
                  id="perguntas-frequentes"
                  className="text-2xl font-bold text-rp-slate-900"
                >
                  Perguntas frequentes
                </h2>
                <dl className="mt-6 space-y-4">
                  {faqs.map((faq) => (
                    <div
                      key={faq.question}
                      className="rounded-[var(--rp-radius)] border border-rp-slate-100 bg-rp-slate-50 p-5"
                    >
                      <dt className="font-semibold text-rp-slate-900">
                        {faq.question}
                      </dt>
                      <dd className="mt-2 text-sm leading-relaxed text-rp-slate-600">
                        {faq.answer}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Quem leu ate o fim esta com uma placa na cabeca: o campo fica
                aqui, sem mandar a pessoa de volta para a home. */}
            <Card
              id="consultar-placa"
              className="mt-12 scroll-mt-28 border-rp-primary-100 bg-rp-primary-50"
            >
              <h2 className="text-lg font-bold text-rp-primary-900">
                Consulte a placa agora
              </h2>
              <p className="mt-2 text-sm text-rp-slate-600">
                Marca, modelo, ano, cor, município e valor FIPE de graça. O
                relatório completo é opcional.
              </p>
              <div className="mt-5">
                <PlacaSearchForm />
              </div>
            </Card>
          </article>

          <aside className="mt-10 space-y-6 lg:mt-0">
            {/* No celular a lateral cai para baixo do artigo, logo depois do
                campo de placa: este cartao so repetiria o convite. */}
            <Card className="hidden bg-rp-primary-50 border-rp-primary-100 lg:block">
              <h2 className="font-bold text-rp-primary-900">Revelar placa</h2>
              <p className="mt-2 text-sm text-rp-slate-600">
                Veja dados básicos grátis ou adquira o relatório completo no RevelaPlaca.
              </p>
              <Button asChild className="mt-4 w-full">
                <a href="#consultar-placa">Revelar agora</a>
              </Button>
            </Card>

            <Card>
              <h2 className="font-bold text-rp-slate-900">Quanto vale o carro?</h2>
              <p className="mt-2 text-sm text-rp-slate-600">
                Preço da tabela FIPE por marca, modelo, ano e combustível.
              </p>
              <Link
                href="/tabela-fipe"
                className="mt-3 inline-block text-sm font-semibold text-rp-primary-700 hover:underline"
              >
                Consultar a tabela FIPE
              </Link>
            </Card>

            <Card>
              <h2 className="font-bold text-rp-slate-900">Posts relacionados</h2>
              <div className="mt-4">
                <RelatedPosts posts={related} />
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}
