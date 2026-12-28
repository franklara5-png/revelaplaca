import {
  Ban,
  Banknote,
  BookOpen,
  CalendarClock,
  CarFront,
  ClipboardCheck,
  Copy,
  FileSignature,
  FileText,
  FileWarning,
  Fingerprint,
  Gauge,
  Gavel,
  HandCoins,
  Handshake,
  Hash,
  Link2,
  Megaphone,
  Receipt,
  Scale,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Smartphone,
  Table2,
  Tag,
  TrendingDown,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { desenhoDaCapa, TONS_CAPA } from "@/lib/blog/capa";
import type { BlogCategory } from "@/lib/blog/types";

// Icone por assunto do post. Post novo sem linha aqui cai no icone da
// categoria: a capa nunca fica vazia.
const ICONE_DO_POST: Record<string, LucideIcon> = {
  "carro-com-sinistro-vale-a-pena": TriangleAlert,
  "chassi-do-veiculo-onde-fica-e-como-conferir": Fingerprint,
  "como-consultar-placa-gratis": Search,
  "como-descobrir-o-renavam-pela-placa": Hash,
  "como-evitar-golpes-compra-carro": ShieldAlert,
  "como-pagar-ipva-atrasado": Receipt,
  "como-saber-se-carro-e-roubado": Siren,
  "como-saber-se-carro-foi-leilao": Gavel,
  "como-vender-carro-usado-com-seguranca": Handshake,
  "comprar-carro-abaixo-da-tabela-fipe": Tag,
  "comprar-carro-financiado-de-particular": HandCoins,
  "comprei-carro-com-problema-oculto": FileWarning,
  "comunicacao-de-venda-por-que-fazer": Megaphone,
  "consultar-debitos-do-veiculo-por-placa": Banknote,
  "crlv-digital-como-emitir": Smartphone,
  "documentos-para-transferencia-veiculo": FileSignature,
  "gravame-o-que-e-como-consultar": Link2,
  "licenciamento-atrasado-o-que-acontece": CalendarClock,
  "meu-carro-foi-roubado-o-que-fazer": Siren,
  "o-que-verificar-antes-de-comprar-carro-usado": ClipboardCheck,
  "placa-clonada-como-identificar": Copy,
  "quanto-um-carro-desvaloriza-por-ano": TrendingDown,
  "quilometragem-adulterada-como-identificar": Gauge,
  "restricoes-no-veiculo-o-que-significam": Ban,
  "tabela-fipe-como-funciona": Table2,
  "valor-venal-e-tabela-fipe-diferenca": Scale,
  "vistoria-cautelar-vale-a-pena": ScanSearch,
};

const ICONE_DA_CATEGORIA: Record<BlogCategory, LucideIcon> = {
  guias: BookOpen,
  "compra-venda": CarFront,
  fipe: Table2,
  documentacao: FileText,
  seguranca: ShieldCheck,
};

type Props = {
  slug: string;
  category: BlogCategory;
  /** "card": listagem. "topo": cabecalho do artigo, mais baixa. */
  variante?: "card" | "topo";
  className?: string;
};

/**
 * Capa do post, desenhada em SVG no proprio HTML. Decorativa: o titulo ja
 * esta escrito logo abaixo, entao o leitor de tela pula (aria-hidden).
 */
export function CapaPost({
  slug,
  category,
  variante = "card",
  className = "",
}: Props) {
  const tom = TONS_CAPA[category];
  const d = desenhoDaCapa(slug);
  const Icone = ICONE_DO_POST[slug] ?? ICONE_DA_CATEGORIA[category];
  const id = `capa-${slug}`;
  const xIcone = d.lado === "esquerda" ? 44 : 196;
  const xPlaca = d.lado === "esquerda" ? 168 : 28;

  return (
    <div
      aria-hidden
      className={`overflow-hidden ${
        variante === "card" ? "aspect-[16/9]" : "aspect-[16/6] sm:aspect-[16/5]"
      } ${className}`}
    >
      <svg
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        role="presentation"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tom.de} />
            <stop offset="1" stopColor={tom.ate} />
          </linearGradient>
        </defs>

        <rect width="320" height="180" fill={`url(#${id})`} />

        {d.circulos.map((c, i) => (
          <circle
            key={i}
            cx={c.cx}
            cy={c.cy}
            r={c.r}
            fill="#FFFFFF"
            opacity={0.06}
          />
        ))}

        {/* A placa "metade revelada" da marca, ao fundo. */}
        <g transform={`translate(${xPlaca} 66)`} opacity={0.22}>
          <rect
            x="2"
            y="2"
            width="120"
            height="48"
            rx="10"
            fill="none"
            stroke={tom.detalhe}
            strokeWidth="5"
          />
          <path
            d="M62 6h50a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H62z"
            fill={tom.detalhe}
          />
          <rect x="16" y="18" width="30" height="6" rx="3" fill={tom.detalhe} />
          <rect x="16" y="30" width="20" height="6" rx="3" fill={tom.detalhe} />
        </g>

        <g
          transform={`translate(${xIcone} 50) rotate(${d.giro} 40 40)`}
          color={tom.detalhe}
        >
          <Icone width={80} height={80} strokeWidth={1.5} />
        </g>
      </svg>
    </div>
  );
}
