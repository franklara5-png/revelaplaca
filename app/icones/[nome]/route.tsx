import { ImageResponse } from "next/og";

/**
 * Icones PNG do manifest (27/12/2026).
 *
 * O manifest so tinha o icon.svg. O Chrome do Android exige PNG de 192 e de
 * 512 para oferecer "Adicionar a tela inicial"; sem eles o atalho sai com a
 * letra "R" num quadrado cinza. O "mascara-512" e o recortavel (maskable): o
 * fundo vai ate a borda e a marca fica na area segura, porque cada celular
 * corta o icone num formato diferente.
 */
const ICONES = {
  "192": { lado: 192, mascara: false },
  "512": { lado: 512, mascara: false },
  "mascara-512": { lado: 512, mascara: true },
} as const;

type Nome = keyof typeof ICONES;

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(ICONES).map((nome) => ({ nome }));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ nome: string }> },
) {
  const { nome } = await params;
  const icone = ICONES[nome as Nome];
  if (!icone) return new Response("Not found", { status: 404 });

  const { lado, mascara } = icone;
  // Mesma proporcao do apple-icon: a marca ocupa ~69% da largura. No
  // recortavel cai para 56%, dentro do circulo seguro de 80%.
  const largura = Math.round(lado * (mascara ? 0.56 : 0.69));
  const altura = Math.round((largura * 30) / 58);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0d545d",
          borderRadius: mascara ? 0 : Math.round(lado * 0.1875),
        }}
      >
        {/* Marca "metade revelada" — mesma geometria de components/brand/Logo.tsx */}
        <svg width={largura} height={altura} viewBox="3 17 58 30" fill="none">
          <path
            d="M32 22h20.5a4.5 4.5 0 0 1 4.5 4.5v11a4.5 4.5 0 0 1-4.5 4.5H32z"
            fill="white"
          />
          <rect
            x="5"
            y="20"
            width="54"
            height="24"
            rx="6"
            stroke="white"
            strokeWidth="4"
          />
          <rect x="13" y="29" width="13" height="4" rx="2" fill="white" />
          <rect x="13" y="36" width="9" height="4" rx="2" fill="white" />
        </svg>
      </div>
    ),
    { width: lado, height: lado },
  );
}
