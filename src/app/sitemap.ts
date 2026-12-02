import type { MetadataRoute } from "next";
import Stripe from "stripe";
import { cacheLife } from "next/cache";

const SITE_URL = "https://agapestreetwear.com.br";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-09-30.endive",
});

type SitemapProduct = {
  id: string;
  lastModified: Date;
};

async function getActiveProducts(): Promise<SitemapProduct[]> {
  "use cache";
  cacheLife("hours");

  const { data: products } = await stripe.products.list({
    active: true,
    limit: 100,
  });

  const results = await Promise.all(
    products.map(async (product) => {
      const { data: prices } = await stripe.prices.list({
        product: product.id,
        active: true,
        limit: 1,
      });

      if (prices.length === 0) {
        return null;
      }

      return {
        id: product.id,
        lastModified: new Date(product.updated * 1000),
      };
    })
  );

  return results.filter(
    (product): product is SitemapProduct => product !== null
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getActiveProducts();

  return [
    {
      url: SITE_URL,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/privacidade`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/termos`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/cookies`,
      changeFrequency: "yearly",
      priority: 0.2,
    },

    {
      url: `${SITE_URL}/politica-de-devolucao`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    ...products.map((product) => ({
      url: `${SITE_URL}/product/${product.id}`,
      lastModified: product.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
