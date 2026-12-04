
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


const [avaliacao, avaliacoes] = await Promise.all([
  prisma.productReview.aggregate({
    where: {
      stripeProductId: product.id,
      status: "APROVADA",
    },
    _avg: {
      rating: true,
    },
    _count: {
      _all: true,
    },
  }),

  prisma.productReview.findMany({
    where: {
      stripeProductId: product.id,
      status: "APROVADA",
      OR: [
        { comment: { not: null } },
        { images: { some: {} } },
      ],
    },
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      images: {
        select: {
          url: true,
        },
      },
      orderItem: {
      select: {
        order: {
          select: {
            fullName: true,
          },
        },
      },
    },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 20,
  }),
]);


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
    ratingAverage: avaliacao._avg.rating ?? 0,
    ratingCount: avaliacao._count._all,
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

      <section
        className="bg-white px-5 py-16 text-gray-900 sm:px-10 lg:px-20"
        aria-label="Avaliações dos clientes"
      >
        <div className="mx-auto max-w-6xl">
          <div className="border-b border-gray-200 pb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-gray-500">
              EXPERIÊNCIA DOS CLIENTES
            </p>

            <h2 className="mt-3 text-3xl font-black uppercase tracking-tight">
              Avaliações do produto
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-3xl font-black">
                {(avaliacao._avg.rating ?? 0).toFixed(1)}
              </span>

              <div>
                <p className="text-xl tracking-widest text-yellow-500">
                  {"★".repeat(
                    Math.round(avaliacao._avg.rating ?? 0)
                  )}
                  <span className="text-gray-300">
                    {"★".repeat(
                      5 - Math.round(avaliacao._avg.rating ?? 0)
                    )}
                  </span>
                </p>

                <p className="text-xs text-gray-500">
                  {avaliacao._count._all}{" "}
                  {avaliacao._count._all === 1
                    ? "avaliação"
                    : "avaliações"}
                </p>
              </div>
            </div>
          </div>

          {avaliacoes.length === 0 ? (
            <p className="py-12 text-sm text-gray-500">
              Este produto ainda não possui avaliações. Seja o primeiro
              a compartilhar sua experiência!
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {avaliacoes.map((review) => (
                <article key={review.id} className="py-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-lg tracking-widest text-yellow-500">
                        {"★".repeat(review.rating)}
                        <span className="text-gray-300">
                          {"★".repeat(5 - review.rating)}
                        </span>
                      </p>

                      <p className="mt-1 flex flex-wrap items-center gap-1 text-xs font-semibold text-gray-700">
                        {review.orderItem.order.fullName?.trim().split(/\s+/)[0] || "Cliente"}
                        <span className="inline-flex items-center gap-1 text-green-700">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M12 3l2.2 2.2 3.1-.1.8 3 2.5 1.8-1.2 2.9 1.2 2.9-2.5 1.8-.8 3-3.1-.1L12 22l-2.2-2.2-3.1.1-.8-3-2.5-1.8 1.2-2.9-1.2-2.9 2.5-1.8.8-3 3.1.1L12 3z" />
                            <path d="m9 12 2 2 4-4" />
                          </svg>
                          Compra verificada
                        </span>
                      </p>
                    </div>

                    <time className="text-xs text-gray-400">
                      {review.createdAt.toLocaleDateString("pt-BR")}
                    </time>
                  </div>

                  {review.comment && (
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-700">
                      {review.comment}
                    </p>
                  )}

                  {review.images.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-3">
                      {review.images.map((imagem, index) => (
                        <a
                          key={index}
                          href={imagem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <img
                            src={imagem.url}
                            alt={`Foto ${index + 1} enviada por cliente`}
                            loading="lazy"
                            className="h-28 w-28 rounded-xl border border-gray-200 object-cover transition hover:opacity-80 sm:h-36 sm:w-36"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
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
