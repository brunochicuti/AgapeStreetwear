
"use client";

import ClothingRailHero from "./ui/product-rail-gallery";
import type { RailGarment } from "./ui/product-rail-gallery";
import { ProductType } from "@/src/types/ProductType";

type ImagemProduto = {
  stripeProductId: string;
  angle: "FRENTE" | "LADO" | "COSTAS";
  url: string;
};

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

function identificarTipo(
  nome: string
): NonNullable<RailGarment["kind"]> {
  const nomeNormalizado = normalizar(nome);

  if (nomeNormalizado.includes("moletom")) return "hoodie";
  if (nomeNormalizado.includes("jaqueta")) return "jacket";
  if (nomeNormalizado.includes("casaco")) return "coat";
  if (
    nomeNormalizado.includes("tricot") ||
    nomeNormalizado.includes("malha")
  ) {
    return "knit";
  }
  if (nomeNormalizado.includes("camisa social")) return "shirt";

  return "tee";
}

export default function ClothingRailHeroDemo({
  products = [],
  images = [],
  autoplay = true,
}: {
  products?: ProductType[];
  images?: ImagemProduto[];
  autoplay?: boolean;
}) {
  const items: RailGarment[] = products.flatMap((product) => {
    const imagensDoProduto = images.filter(
      (imagem) => imagem.stripeProductId === product.id
    );

    const buscarImagem = (angle: ImagemProduto["angle"]) =>
      imagensDoProduto.find((imagem) => imagem.angle === angle)?.url;

    const camisaLegada =
      product.id === "prod_VaAw48z5A45rud" ||
      normalizar(product.name).includes("camis");

    const imagemFrente =
      buscarImagem("FRENTE") ||
      (camisaLegada
        ? "/images/Camiseta_cabide_frente.png"
        : product.image || undefined);

    if (!imagemFrente) return [];

    return [
      {
        id: product.id,
        name: product.name,
        ratingAverage: product.ratingAverage,
        ratingCount: product.ratingCount,
        reviews: product.reviews,
        description:
          product.description ||
          "Peça exclusiva da Agape Streetwear.",
        kind: identificarTipo(product.name),
        color: "#EFEBE2",
        tag: product.etiqueta ?? undefined,
        image: otimizarUrlCloudinary(imagemFrente),
        backImage: otimizarUrlCloudinary(
          buscarImagem("COSTAS") ||
            (camisaLegada ? "/images/camiseta_cabide_costas.png" : undefined)
        ),
        sideImage: otimizarUrlCloudinary(
          buscarImagem("LADO") ||
            (camisaLegada ? "/images/camiseta_cabide_lado.png" : undefined)
        ),
        product,
      },
    ];
  });

  function otimizarUrlCloudinary(url?: string): string | undefined {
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

  return (
    <div
      data-rail-demo
      className="relative flex min-h-[calc(100svh)] w-full items-center justify-center overflow-hidden bg-[#F5F1E8] text-foreground"
    >
      <ClothingRailHero
        items={items}
        hanger="none"
        eyebrow="STREETWEAR • MODA URBANA"
        heading="Agape Streetwear"
        caption="Conheça nossa coleção de roupas streetwear e peças com identidade própria. Explore os modelos e compre online."
        autoplay={autoplay}
        action={
          <button
            type="button"
            className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background shadow-sm"
          >
            Ver coleção
          </button>
        }
      />
    </div>
  );
}
