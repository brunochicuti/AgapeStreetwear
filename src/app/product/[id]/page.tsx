
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { stripe } from "@/src/lib/stripe";
import prisma from "@/src/lib/prisma";
import ClothingRailHero from "../../components/ui/product-rail-gallery";
import type { RailGarment } from "../../components/ui/product-rail-gallery";
import type { ProductType } from "@/src/types/ProductType";

export const instant = false;

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

function calcularEtiqueta(produto: {
  metadata: Record<string, string>;
  created: number;
}) {
  const manual = produto.metadata?.etiqueta?.trim();

  if (manual) return manual.toUpperCase();

  const dias = (Date.now() / 1000 - produto.created) / 86400;

  if (dias <= 30) return "NOVO";

  return undefined;
}

function otimizarUrlCloudinary(url?: string | null) {
  if (!url) return undefined;

  try {
    const parsed = new URL(url);

    if (
      parsed.hostname !== "res.cloudinary.com" ||
      !parsed.pathname.includes("/image/upload/")
    ) {
      return url;
    }

    if (parsed.pathname.includes("/image/upload/f_auto,q_auto/")) {
      return url;
    }

    parsed.pathname = parsed.pathname.replace(
      "/image/upload/",
      "/image/upload/f_auto,q_auto/"
    );

    return parsed.toString();
  } catch {
    return url;
  }
}

function identificarTipo(nome: string): NonNullable<RailGarment["kind"]> {
  const normalizado = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  if (normalizado.includes("moletom")) return "hoodie";
  if (normalizado.includes("jaqueta")) return "jacket";
  if (normalizado.includes("casaco")) return "coat";

  if (
    normalizado.includes("tricot") ||
    normalizado.includes("malha")
  ) {
    return "knit";
  }

  if (normalizado.includes("camisa social")) return "shirt";

  return "tee";
}

export async function generateStaticParams() {
  const { data } = await stripe.products.list({
    active: true,
    limit: 100,
  });

  return data.length > 0
    ? data.map((produto) => ({ id: produto.id }))
    : [{ id: "prod_inexistente" }];
}

async function getProduct(id: string) {
  "use cache";
  cacheLife("minutes");

  const produto = await stripe.products.retrieve(id);

  if (produto.deleted || !produto.active) {
    return null;
  }

  const price = await stripe.prices.list({
    product: produto.id,
    active: true,
    limit: 1,
  });

  const preco = price.data[0];

  if (!preco) {
    return null;
  }

  const imagens = await prisma.productImage.findMany({
    where: {
      stripeProductId: produto.id,
    },
    select: {
      angle: true,
      url: true,
    },
  });

    const avaliacao = await prisma.productReview.aggregate({
    where: {
      stripeProductId: produto.id,
      status: "APROVADA",
    },
    _avg: {
      rating: true,
    },
    _count: {
      _all: true,
    },
  });

  const imagemFrente = imagens.find(
    (imagem) => imagem.angle === "FRENTE"
  )?.url;

  const imagemPrincipal = imagemFrente || produto.images[0] || "";

  const estoqueMetadata = produto.metadata?.estoque?.trim();

  const estoque =
    estoqueMetadata && !Number.isNaN(Number(estoqueMetadata))
      ? Number(estoqueMetadata)
      : null;

  return {
    id: produto.id,
    price: preco.unit_amount,
    name: produto.name,
    image: imagemPrincipal,
    seoImage: imagemPrincipal,
    description: produto.description,
    currency: preco.currency,
    color: produto.metadata?.color?.trim() || null,
    etiqueta: calcularEtiqueta(produto),
    estoque,
    ratingAverage: avaliacao._avg.rating ?? 0,
    ratingCount: avaliacao._count._all,
    imagens,
  };
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { id } = await params;

  let product;

  try {
    product = await getProduct(id);
  } catch {
    return {
      title: "Produto não encontrado | Agape Streetwear",
      robots: { index: false, follow: false },
    };
  }

  if (!product) {
    return {
      title: "Produto não encontrado | Agape Streetwear",
      robots: { index: false, follow: false },
    };
  }

  const title = `${product.name} | Agape Streetwear`;

  const description =
    product.description?.trim() ||
    `Conheça ${product.name} na Agape Streetwear. Confira os detalhes e compre online.`;

  const canonical = `/product/${id}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      siteName: "Agape Streetwear",
      locale: "pt_BR",
      ...(product.seoImage
        ? { images: [{ url: product.seoImage, alt: product.name }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(product.seoImage ? { images: [product.seoImage] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

async function ProductContent({ params }: ProductPageProps) {
  const { id } = await params;

  let product;

  try {
    product = await getProduct(id);
  } catch {
    notFound();
  }

  if (!product) {
    notFound();
  }

  const productUrl = `https://agapestreetwear.com.br/product/${product.id}`;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description:
      product.description?.trim() ||
      `Conheça ${product.name} na Agape Streetwear.`,
    sku: product.id,
    brand: {
      "@type": "Brand",
      name: "Agape Streetwear",
    },
    ...(product.seoImage ? { image: [product.seoImage] } : {}),
    ...(product.price !== null
      ? {
          offers: {
            "@type": "Offer",
            url: productUrl,
            price: (product.price / 100).toFixed(2),
            priceCurrency: product.currency.toUpperCase(),
            itemCondition: "https://schema.org/NewCondition",
            seller: {
              "@type": "Organization",
              name: "Agape Streetwear",
              url: "https://agapestreetwear.com.br",
            },
            availability: "https://schema.org/InStock",
            hasMerchantReturnPolicy: {
              "@type": "MerchantReturnPolicy",
              applicableCountry: "BR",
              returnPolicyCategory:
                "https://schema.org/MerchantReturnFiniteReturnWindow",
              merchantReturnDays: 7,
              returnMethod: "https://schema.org/ReturnByMail",
              returnFees: "https://schema.org/FreeReturn",
              merchantReturnLink:
                "https://agapestreetwear.com.br/politica-de-devolucao",
            },
          },
        }
      : {}),
  };

  const jsonLd = JSON.stringify(structuredData).replace(/</g, "\\u003c");

  const productData: ProductType = {
    id: product.id,
    price: product.price,
    name: product.name,
    image: otimizarUrlCloudinary(product.image) || "",
    description: product.description,
    currency: product.currency,
    etiqueta: product.etiqueta,
    estoque: product.estoque,
    color: product.color,
  };

  const buscarImagem = (angle: "FRENTE" | "LADO" | "COSTAS") =>
    product.imagens.find((imagem) => imagem.angle === angle)?.url;

  const item: RailGarment = {
    id: product.id,
    name: product.name,
    ratingAverage: product.ratingAverage,
    ratingCount: product.ratingCount,
    description:
      product.description || "Peça exclusiva da Agape Streetwear.",
    kind: identificarTipo(product.name),
    color: "#EFEBE2",
    tag: product.etiqueta,
    image: otimizarUrlCloudinary(
      buscarImagem("FRENTE") || product.image
    ),
    backImage: otimizarUrlCloudinary(buscarImagem("COSTAS")),
    sideImage: otimizarUrlCloudinary(buscarImagem("LADO")),
    product: productData,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />

      <div
        data-rail-demo
        className="relative flex min-h-svh w-full items-center justify-center overflow-hidden bg-[#F5F1E8] text-foreground"
      >
        <ClothingRailHero
          items={[item]}
          initialOpenId={product.id}
          hanger="none"
          autoplay={false}
          eyebrow="STREETWEAR • MODA URBANA"
          heading="Agape Streetwear"
          caption="Conheça nossa coleção de roupas streetwear e peças com identidade própria."
        />
      </div>
    </>
  );
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-svh items-center justify-center bg-[#F5F1E8] text-black">
          Carregando produto...
        </div>
      }
    >
      <ProductContent params={params} />
    </Suspense>
  );
}
