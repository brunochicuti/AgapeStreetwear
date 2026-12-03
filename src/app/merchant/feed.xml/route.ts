import { connection } from "next/server";
import { stripe } from "@/src/lib/stripe";
import prisma from "@/src/lib/prisma";

const BASE_URL = "https://agapestreetwear.com.br";
const TAMANHOS = ["PP", "P", "M", "G"];

function escaparXml(valor: string): string {
  return valor
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function elemento(nome: string, valor: string | null | undefined) {
  if (!valor) return "";
  return `<g:${nome}>${escaparXml(valor)}</g:${nome}>`;
}

export async function GET() {
  await connection();

  try {
    const produtos = [];
    let startingAfter: string | undefined;

    // Busca todos os produtos ativos, sem limite de 100.
    while (true) {
      const pagina = await stripe.products.list({
        active: true,
        limit: 100,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });

      produtos.push(...pagina.data);

      if (!pagina.has_more || pagina.data.length === 0) break;

      startingAfter = pagina.data[pagina.data.length - 1].id;
    }

    // Imagens adicionais são opcionais.
    let imagens: Array<{
      stripeProductId: string;
      angle: string;
      url: string;
    }> = [];

    if (produtos.length > 0) {
      try {
        imagens = await prisma.productImage.findMany({
          where: {
            stripeProductId: {
              in: produtos.map((produto) => produto.id),
            },
          },
          select: {
            stripeProductId: true,
            angle: true,
            url: true,
          },
        });
      } catch (error) {
        console.error("Não foi possível consultar imagens adicionais:", error);
      }
    }

    const itens = await Promise.all(
      produtos.map(async (produto) => {
        const precos = await stripe.prices.list({
          product: produto.id,
          active: true,
          limit: 1,
        });

        const preco = precos.data[0];

        if (!preco || preco.unit_amount === null) return "";

        const valor = (preco.unit_amount / 100).toFixed(2);
        const moeda = preco.currency.toUpperCase();

        const imagensProduto = imagens.filter(
          (imagem) => imagem.stripeProductId === produto.id
        );

        const imagemFrente = imagensProduto.find(
          (imagem) => imagem.angle === "FRENTE"
        )?.url;

        const imagemPrincipal = imagemFrente || produto.images[0];

        if (!imagemPrincipal) return "";

        const imagensExtras = [
          ...imagensProduto
            .filter((imagem) => imagem.angle === "LADO" || imagem.angle === "COSTAS")
            .map((imagem) => imagem.url),
          ...produto.images.filter((url) => url !== imagemPrincipal),
        ].filter((url, index, lista) => url && lista.indexOf(url) === index);

        const etiqueta = produto.metadata.etiqueta?.trim().toUpperCase();
        const estoqueRaw = produto.metadata.estoque?.trim();
        const estoque = estoqueRaw ? Number(estoqueRaw) : null;

        const esgotado =
          etiqueta === "ESGOTADO" ||
          (estoque !== null && Number.isFinite(estoque) && estoque <= 0);

        const disponibilidade = esgotado ? "out_of_stock" : "in_stock";

        const descricao =
          produto.description?.trim() ||
          `${produto.name} - Agape Streetwear. Confira os detalhes e compre online.`;

        const cor = produto.metadata.color?.trim();
        const genero = produto.metadata.gender?.trim();
        const faixaEtaria = produto.metadata.age_group?.trim();

        const generoValido = ["female", "male", "unisex"].includes(genero ?? "");
        const faixaEtariaValida = ["adult", "kids"].includes(faixaEtaria ?? "");

        if (!cor || !generoValido || !faixaEtariaValida) return "";

        const atributosVestuário = `
          ${elemento("color", cor)}
          ${elemento("gender", genero)}
          ${elemento("age_group", faixaEtaria)}`;

        return TAMANHOS.map((tamanho) => {
          const idVariante = `${produto.id}_${tamanho}`;
          const link = `${BASE_URL}/product/${encodeURIComponent(produto.id)}`;
          return `
    <item>
      ${elemento("id", idVariante)}
      ${elemento("item_group_id", produto.id)}
      ${elemento("title", `${produto.name} - ${tamanho}`)}
      ${elemento("description", descricao)}
      ${elemento("link", link)}
      ${elemento("image_link", imagemPrincipal)}
      ${imagensExtras.map((url) => elemento("additional_image_link", url)).join("\n      ")}
      ${elemento("availability", disponibilidade)}
      ${elemento("price", `${valor} ${moeda}`)}
      ${elemento("condition", "new")}
      ${elemento("brand", "Agape Streetwear")}
      ${elemento("size", tamanho)}
      ${atributosVestuário}
    </item>`;
        }).join("");
      })
    );

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Agape Streetwear</title>
    <link>${BASE_URL}</link>
    <description>Catálogo de produtos Agape Streetwear</description>
    ${itens.join("\n")}
  </channel>
</rss>`;

    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Erro ao gerar feed do Merchant Center:", error);

    return new Response("Não foi possível gerar o catálogo.", {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}
