import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/get-session";
import { usuarioTemSenha } from "@/lib/conta-usuario";
import { getSeoMetadata } from "@/lib/seo";
import { ApagarConta, NomeForm, SenhaForm } from "./ContaForms";

export const metadata: Metadata = getSeoMetadata({
  title: "Dados da conta",
  description: "Nome, senha e exclusão da conta RevelaPlaca.",
  path: "/painel/conta",
  noindex: true,
});

function Bloco({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-rp-slate-100 bg-white px-6 py-6">
      <h2 className="text-lg font-bold text-rp-ink">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function ContaPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login?callbackUrl=/painel/conta");

  const user = session.user;
  const temSenha = await usuarioTemSenha(user.id).catch(() => false);

  return (
    <main className="min-h-[60vh] px-4 py-28">
      <div className="mx-auto max-w-2xl space-y-6">
        <header>
          <Link
            href="/painel"
            className="text-sm font-semibold text-rp-primary-700 hover:underline"
          >
            ← Voltar ao painel
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-rp-ink">
            Dados da conta
          </h1>
          <p className="mt-1 text-sm text-rp-slate-400">{user.email}</p>
        </header>

        <Bloco titulo="Seu nome">
          <NomeForm nomeAtual={user.name ?? ""} />
        </Bloco>

        <Bloco titulo={temSenha ? "Trocar senha" : "Criar senha"}>
          <SenhaForm temSenha={temSenha} email={user.email} />
        </Bloco>

        <Bloco titulo="Apagar conta">
          <p className="mb-4 text-sm text-rp-slate-600">
            Apaga seu cadastro e o histórico deste painel. Não dá para desfazer.
            Relatórios já comprados continuam abertos pelo link enviado por
            e-mail até a validade de cada um, e o registro das compras continua
            guardado, sem ligação com a conta.
          </p>
          <ApagarConta email={user.email} />
        </Bloco>
      </div>
    </main>
  );
}
