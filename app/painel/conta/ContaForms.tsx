"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const CAMPO =
  "mt-2 w-full rounded-xl border border-rp-slate-100 bg-white px-4 py-3 text-sm text-rp-ink outline-none transition-colors focus:border-rp-primary-600";

const BOTAO =
  "inline-flex items-center justify-center gap-2 rounded-[var(--rp-radius)] bg-rp-primary-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rp-primary-700 disabled:cursor-not-allowed disabled:opacity-50";

// As mensagens do better-auth chegam em ingles; o texto cru nunca vai a tela.
const ERROS: Record<string, string> = {
  INVALID_PASSWORD: "A senha atual não confere.",
  PASSWORD_TOO_SHORT: "A senha nova precisa de pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha nova é longa demais.",
  CREDENTIAL_ACCOUNT_NOT_FOUND:
    "Esta conta ainda não tem senha. Use o botão de criar senha.",
  SESSION_EXPIRED: "Sua sessão expirou. Entre de novo e repita.",
};

function traduzir(codigo?: string): string {
  return (
    (codigo && ERROS[codigo]) ||
    "Não foi possível concluir. Tente novamente em instantes."
  );
}

function Mensagem({ erro, ok }: { erro: string | null; ok: string | null }) {
  if (erro) {
    return (
      <p role="alert" className="mt-3 text-sm font-medium text-rp-red-600">
        {erro}
      </p>
    );
  }
  if (ok) {
    return (
      <p
        role="status"
        className="mt-3 flex items-start gap-2 text-sm font-medium text-rp-emerald-700"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
        {ok}
      </p>
    );
  }
  return null;
}

export function NomeForm({ nomeAtual }: { nomeAtual: string }) {
  const router = useRouter();
  const [nome, setNome] = useState(nomeAtual);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const limpo = nome.trim();
  const valido = limpo.length >= 2 && limpo.length <= 80;

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!valido) {
      setErro("Digite um nome com pelo menos 2 letras.");
      return;
    }
    setSalvando(true);
    setErro(null);
    setOk(null);
    try {
      const { error } = await authClient.updateUser({ name: limpo });
      if (error) {
        setErro(traduzir(error.code));
        return;
      }
      setOk("Nome atualizado.");
      router.refresh();
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar}>
      <label htmlFor="conta-nome" className="text-sm font-medium text-rp-ink">
        Nome
      </label>
      <input
        id="conta-nome"
        value={nome}
        onChange={(e) => {
          setNome(e.target.value);
          setOk(null);
        }}
        maxLength={80}
        autoComplete="name"
        className={CAMPO}
      />
      <Mensagem erro={erro} ok={ok} />
      <button
        type="submit"
        disabled={salvando || limpo === nomeAtual.trim()}
        className={`${BOTAO} mt-4`}
      >
        {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
        Salvar nome
      </button>
    </form>
  );
}

export function SenhaForm({
  temSenha,
  email,
}: {
  temSenha: boolean;
  email: string;
}) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  // Quem entrou so com o Google nao tem senha atual para digitar: o caminho e
  // o mesmo link de "esqueci a senha", que cria a senha da conta.
  async function pedirLink() {
    setEnviando(true);
    setErro(null);
    setOk(null);
    try {
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo: "/redefinir-senha",
      });
      if (error) setErro(traduzir(error.code));
      else setOk(`Enviamos para ${email} o link para criar a senha. Ele vale por 1 hora.`);
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function trocar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setOk(null);

    if (nova.length < 8) {
      setErro(ERROS.PASSWORD_TOO_SHORT);
      return;
    }
    if (nova !== confirmacao) {
      setErro("As duas senhas novas não são iguais.");
      return;
    }

    setEnviando(true);
    try {
      // revokeOtherSessions: trocar a senha e o que se faz quando alguem mais
      // pode ter entrado. Os outros aparelhos saem; este continua.
      const { error } = await authClient.changePassword({
        currentPassword: atual,
        newPassword: nova,
        revokeOtherSessions: true,
      });
      if (error) {
        setErro(traduzir(error.code));
        return;
      }
      setAtual("");
      setNova("");
      setConfirmacao("");
      setOk("Senha trocada. Os outros aparelhos foram desconectados.");
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (!temSenha) {
    return (
      <div>
        <p className="text-sm text-rp-slate-600">
          Você entra com o Google e esta conta ainda não tem senha. Se quiser
          entrar também com e-mail e senha, enviamos um link para criar uma.
        </p>
        <Mensagem erro={erro} ok={ok} />
        <button
          type="button"
          onClick={pedirLink}
          disabled={enviando || Boolean(ok)}
          className={`${BOTAO} mt-4`}
        >
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          Enviar link para criar senha
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={trocar} className="space-y-4">
      <div>
        <label htmlFor="senha-atual" className="text-sm font-medium text-rp-ink">
          Senha atual
        </label>
        <input
          id="senha-atual"
          type="password"
          value={atual}
          onChange={(e) => setAtual(e.target.value)}
          autoComplete="current-password"
          required
          className={CAMPO}
        />
      </div>
      <div>
        <label htmlFor="senha-nova" className="text-sm font-medium text-rp-ink">
          Senha nova (mínimo de 8 caracteres)
        </label>
        <input
          id="senha-nova"
          type="password"
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          className={CAMPO}
        />
      </div>
      <div>
        <label
          htmlFor="senha-confirmacao"
          className="text-sm font-medium text-rp-ink"
        >
          Repita a senha nova
        </label>
        <input
          id="senha-confirmacao"
          type="password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          className={CAMPO}
        />
      </div>
      <Mensagem erro={erro} ok={ok} />
      <button type="submit" disabled={enviando} className={BOTAO}>
        {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
        Trocar senha
      </button>
    </form>
  );
}

export function ApagarConta({ email }: { email: string }) {
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const confere = digitado.trim().toLowerCase() === email.toLowerCase();

  async function pedir(evento: React.FormEvent) {
    evento.preventDefault();
    if (!confere) return;
    setEnviando(true);
    setErro(null);
    try {
      // Nao apaga aqui: o servidor manda um e-mail e a conta so some quando o
      // link for clicado (lib/auth.ts, sendDeleteAccountVerification).
      const { error } = await authClient.deleteUser({ callbackURL: "/" });
      if (error) {
        setErro(traduzir(error.code));
        return;
      }
      setOk(
        `Enviamos um e-mail para ${email}. A conta só é apagada quando você clicar no link, que vale por 24 horas.`,
      );
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (ok) return <Mensagem erro={null} ok={ok} />;

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center rounded-[var(--rp-radius)] border border-rp-red-200 px-5 py-2.5 text-sm font-semibold text-rp-red-600 transition-colors hover:bg-rp-red-50"
      >
        Apagar minha conta
      </button>
    );
  }

  return (
    <form onSubmit={pedir}>
      <label
        htmlFor="apagar-confirmacao"
        className="text-sm font-medium text-rp-ink"
      >
        Para confirmar, digite o e-mail da conta: {email}
      </label>
      <input
        id="apagar-confirmacao"
        type="email"
        value={digitado}
        onChange={(e) => setDigitado(e.target.value)}
        autoComplete="off"
        className={CAMPO}
      />
      <Mensagem erro={erro} ok={null} />
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={!confere || enviando}
          className="inline-flex items-center gap-2 rounded-[var(--rp-radius)] bg-rp-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rp-red-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          Enviar e-mail de confirmação
        </button>
        <button
          type="button"
          onClick={() => {
            setAberto(false);
            setDigitado("");
            setErro(null);
          }}
          className="rounded-[var(--rp-radius)] px-5 py-2.5 text-sm font-semibold text-rp-slate-600 hover:underline"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
