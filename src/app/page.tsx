import { ProductType } from "@/src/types/ProductType";
import { cacheLife } from "next/cache";
import ClothingRailHeroDemo from "./components/ClothingRailDemo";
import Stripe from "stripe";
import prisma from "@/src/lib/prisma";
import Hydrate from "./components/Hydrate";

/**
 * Etiqueta da peça (aparece pendurada na arara e no card).
 * Prioridade:
 *  1. metadata "etiqueta" (texto) -> ex.: MAIS VENDIDO, DROP 01
 *  2. criado nos últimos 30 dias -> NOVO
 */
function calcularEtiqueta(product: Stripe.Product): string | undefined {
  const manual = product.metadata?.etiqueta?.trim();
  if (manual) return manual.toUpperCase();

  const dias = (Date.now() / 1000 - product.created) / 86400;
  if (dias <= 30) return "NOVO";

  return undefined;
}

async function getProducts(): Promise<ProductType[]> {
  "use cache";
  cacheLife("minutes");

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2026-09-30.endive",
  });

  const products = await stripe.products.list({ active: true });
  const formatedProducts = await Promise.all(
    products.data.map(async (product) => {
      const price = await stripe.prices.list({
        product: product.id,
      });
      return {
        id: product.id,
        price: price.data[0].unit_amount,
        name: product.name,
        image: product.images[0],
        description: product.description,
        currency: price.data[0]?.currency,
        etiqueta: calcularEtiqueta(product),
        estoque:
          product.metadata?.estoque?.trim() &&
          !Number.isNaN(Number(product.metadata.estoque))
            ? Number(product.metadata.estoque)
            : null,
      };
    })
  );
  return formatedProducts;
}

    export default async function Home() {
      const productsBase = await getProducts();

const [avaliacoes, comentarios] = await Promise.all([
  prisma.productReview.groupBy({
    by: ["stripeProductId"],
    where: {
      status: "APROVADA",
      stripeProductId: { in: productsBase.map((p) => p.id) },
      OR: [
        { comment: { not: null } },
        { images: { some: {} } },
      ],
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
      status: "APROVADA",
      stripeProductId: { in: productsBase.map((p) => p.id) },
    },
    select: {
      id: true,
      stripeProductId: true,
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
  }),
]);

const products = productsBase.map((product) => {
  const avaliacao = avaliacoes.find(
    (item) => item.stripeProductId === product.id
  );

  const reviews = comentarios
    .filter((review) => review.stripeProductId === product.id)
    .map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      firstName:
        review.orderItem.order.fullName?.trim().split(/\s+/)[0] || "Cliente",
      createdAt: review.createdAt.toISOString(),
      images: review.images,
    }));

  return {
    ...product,
    ratingAverage: avaliacao?._avg.rating ?? 0,
    ratingCount: avaliacao?._count._all ?? 0,
    reviews,
  };
});

  const images = await prisma.productImage.findMany({
    select: {
      stripeProductId: true,
      angle: true,
      url: true,
    },
  });

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://agapestreetwear.com.br/#organization",
        name: "Agape Streetwear",
        url: "https://agapestreetwear.com.br/",
        logo: {
          "@type": "ImageObject",
          url: "https://agapestreetwear.com.br/logo_agape.png",
        },
      },
      {
        "@type": "WebSite",
        "@id": "https://agapestreetwear.com.br/#website",
        url: "https://agapestreetwear.com.br/",
        name: "Agape Streetwear",
        publisher: {
          "@id": "https://agapestreetwear.com.br/#organization",
        },
        inLanguage: "pt-BR",
      },
    ],
  };

  return (
    <div className="relative w-full overflow-hidden text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      {/* Arara com largura total de ponta a ponta */}
      <Hydrate fallback={<div className="min-h-svh w-full bg-[#F5F1E8]" />}>
        <ClothingRailHeroDemo products={products} images={images} />
      </Hydrate>
    </div>
  );
}