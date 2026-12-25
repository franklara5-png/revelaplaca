"use client";

import { useEffect } from "react";

/**
 * Manda para o painel do dono o erro que quebrou a tela no navegador do cliente (25/12/2026).
 * Vai para /api/erro-cliente deste site, que repassa ao painel. Só a mensagem do erro e o caminho da
 * página: nada do cliente. No máximo 3 por carregamento, e nunca atrapalha a página.
 */
export default function ReportaErro() {
  useEffect(() => {
    let enviados = 0;
    const mandar = (mensagem: string) => {
      if (enviados >= 3 || !mensagem) return;
      enviados += 1;
      try {
        const corpo = JSON.stringify({ mensagem: mensagem.slice(0, 300), pagina: window.location.pathname });
        void fetch("/api/erro-cliente", { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(() => undefined);
      } catch {
        // o aviso é um extra; a página não depende dele
      }
    };
    const noErro = (e: ErrorEvent) => {
      // Erro de script de fora (extensão, anúncio) não é do site.
      if (e.filename && !e.filename.startsWith(window.location.origin)) return;
      mandar(e.message);
    };
    const naPromessa = (e: PromiseRejectionEvent) => {
      const motivo: unknown = e.reason;
      mandar(motivo instanceof Error ? `${motivo.name}: ${motivo.message}` : typeof motivo === "string" ? motivo : "");
    };
    window.addEventListener("error", noErro);
    window.addEventListener("unhandledrejection", naPromessa);
    return () => {
      window.removeEventListener("error", noErro);
      window.removeEventListener("unhandledrejection", naPromessa);
    };
  }, []);
  return null;
}
