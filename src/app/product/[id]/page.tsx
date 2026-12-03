// import { Suspense } from "react";
// import { connection } from "next/server";
// import Stripe from "stripe";
// import ProductImage from "../../components/ProductImage";
// import { formatPrice } from "@/src/lib/utils";
// import AddCart from "../../components/AddCart";

// export const instant = false;

// import type { Metadata } from "next";

// export const metadata: Metadata = {
//   title: "Produto | agapeStreetwear",
// };

// type ProductPageProps = {
//   params: Promise<{
//     id: string;
//   }>;
// };

// async function getProduct(id: string) {
//   const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
//     apiVersion: "2026-09-30.endive",
//   });

//   const produto = await stripe.products.retrieve(id);

//   const price = await stripe.prices.list({
//     product: produto.id,
//     active: true,
//     limit: 1,
//   });

//   const preco = price.data[0];

//   if (!preco) {
//     throw new Error("Preço não encontrado para este produto.");
//   }

//   return {
//     id: produto.id,
//     price: preco.unit_amount,
//     name: produto.name,
//     image: produto.images[0],
//     description: produto.description,
//     currency: preco.currency,
//   };
// }

// async function ProductContent({ params }: ProductPageProps) {

//   const { id } = await params;
//   const product = await getProduct(id);

//   return (
//     <div className="flex flex-col md:flex-row items-center max-w-7xl mx-auto gap-8 p-10">
//       <ProductImage product={product} />

//       <div className="flex flex-col">
//         <div className="pb-4">
//           <h1 className="text-2xl font-bold text-white">
//             {product.name}
//           </h1>

//           <h2 className="text-xl text-white font-bold">
//             {formatPrice(product.price)}
//           </h2>
//         </div>

//         <div className="pb-4">
//           <p className="text-sm text-gray-300">
//             {product.description}
//           </p>
//         </div>

//         <AddCart product={product} />
//       </div>
//     </div>
//   );
// }

// async function DynamicMarker() {
//   return (
//     <Suspense>
//       <Connection />
//     </Suspense>
//   );
// }

// async function Connection() {
//   await connection();
//   return null;
// }

// export default function ProductPage({ params }: ProductPageProps) {
//   return (
//     <>
//       <DynamicMarker />

//       <Suspense
//         fallback={
//           <div className="max-w-7xl mx-auto p-10 text-white">
//             Carregando produto...
//           </div>
//         }
//       >
//         <ProductContent params={params} />
//       </Suspense>
//     </>
//   );
// }
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { stripe } from "@/src/lib/stripe";
import ProductImage from "../../components/ProductImage";
import { formatPrice } from "@/src/lib/utils";
import AddCart from "../../components/AddCart";

export const instant = false;

type ProductPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export async function generateStaticParams() {
  const { data } = await stripe.products.list({ active: true, limit: 100 });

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


  return {
    id: produto.id,
    price: preco.unit_amount,
    name: produto.name,
    image: produto.images[0],
    description: produto.description,
    currency: preco.currency,
  };
}

export async function generateMetadata(
  { params }: ProductPageProps
): Promise<Metadata> {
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
  const description = product.description?.trim() ||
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
      ...(product.image ? { images: [{ url: product.image, alt: product.name }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(product.image ? { images: [product.image] } : {}),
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
    ...(product.image ? { image: [product.image] } : {}),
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

  return (
    <div className="flex flex-col md:flex-row items-center max-w-7xl mx-auto gap-8 p-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ProductImage product={product} />

      <div className="flex flex-col">
        <div className="pb-4">
          <h1 className="text-2xl font-bold text-white">{product.name}</h1>

          <h2 className="text-xl text-white font-bold">
            {formatPrice(product.price)}
          </h2>
        </div>

        <div className="pb-4">
          <p className="text-sm text-gray-300">{product.description}</p>
        </div>

        <AddCart product={product} />
      </div>
    </div>
  );
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-10 text-white">
          Carregando produto...
        </div>
      }
    >
      <ProductContent params={params} />
    </Suspense>
  );
}
