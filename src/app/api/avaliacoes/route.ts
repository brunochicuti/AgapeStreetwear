
import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { randomUUID } from "crypto";
import type { UploadApiResponse } from "cloudinary";
import { cloudinary } from "@/src/lib/cloudinary";
import prisma from "@/src/lib/prisma";

const MAX_IMAGENS = 3;
const TAMANHO_MAXIMO = 1 * 1024 * 1024;

type TipoImagem = "image/jpeg" | "image/png" | "image/webp";

function identificarTipo(buffer: Buffer): TipoImagem | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )
  ) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

function enviarParaCloudinary(
  buffer: Buffer,
  publicId: string
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: "agape/avaliacoes",
        public_id: publicId,
        overwrite: false,
        resource_type: "image",
        transformation: [
          {
            width: 1600,
            height: 1600,
            crop: "limit",
            quality: "auto",
            fetch_format: "auto",
          },
        ],
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Falha no upload."));
          return;
        }

        resolve(result);
      }
    ).end(buffer);
  });
}

export async function POST(request: Request) {
  await connection();

  const imagensEnviadas: string[] = [];

  try {
    const { userId } = await auth();

    if (!userId) {
      return Response.json(
        { error: "Faça login para enviar uma avaliação." },
        { status: 401 }
      );
    }

    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("multipart/form-data")) {
      return Response.json(
        { error: "Formato de envio inválido." },
        { status: 400 }
      );
    }

    const formData = await request.formData();

    const orderItemId = formData.get("orderItemId");
    const ratingRaw = formData.get("rating");
    const commentRaw = formData.get("comment");

    if (
      typeof orderItemId !== "string" ||
      !orderItemId.trim() ||
      orderItemId.length > 100
    ) {
      return Response.json(
        { error: "Item do pedido inválido." },
        { status: 400 }
      );
    }

    const rating = Number(ratingRaw);

    if (
      typeof ratingRaw !== "string" ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return Response.json(
        { error: "A nota deve ser um número inteiro entre 1 e 5." },
        { status: 400 }
      );
    }

    const comment =
      typeof commentRaw === "string" ? commentRaw.trim() : "";

    if (comment.length > 1000) {
      return Response.json(
        { error: "O comentário deve ter no máximo 1.000 caracteres." },
        { status: 400 }
      );
    }

    const arquivos = formData.getAll("images");

    if (
      arquivos.length > MAX_IMAGENS ||
      arquivos.some((arquivo) => !(arquivo instanceof File))
    ) {
      return Response.json(
        { error: "Envie no máximo 3 imagens." },
        { status: 400 }
      );
    }

    const arquivosValidos = arquivos as File[];

    for (const arquivo of arquivosValidos) {
      if (arquivo.size === 0 || arquivo.size > TAMANHO_MAXIMO) {
        return Response.json(
          { error: "Cada imagem deve ter entre 1 byte e 5 MB." },
          { status: 400 }
        );
      }

      if (
        !["image/jpeg", "image/png", "image/webp"].includes(
          arquivo.type
        )
      ) {
        return Response.json(
          { error: "Use somente imagens JPG, PNG ou WebP." },
          { status: 400 }
        );
      }
    }

    const user = await prisma.user.findUnique({
      where: { externalId: userId },
      select: { id: true },
    });

    if (!user) {
      return Response.json(
        { error: "Usuário não encontrado." },
        { status: 404 }
      );
    }

    const item = await prisma.orderItem.findFirst({
      where: {
        id: orderItemId.trim(),
        order: {
          userId: user.id,
          status: "paid",
          fulfillmentStatus: "delivered",
        },
      },
      select: {
        id: true,
        stripeProductId: true,
        review: { select: { id: true } },
      },
    });

    if (!item) {
      return Response.json(
        {
          error:
            "Este item não pertence a um pedido elegível para avaliação.",
        },
        { status: 403 }
      );
    }

    if (!item.stripeProductId) {
      return Response.json(
        { error: "Não foi possível identificar o produto." },
        { status: 400 }
      );
    }

    if (item.review) {
      return Response.json(
        { error: "Este item já possui uma avaliação enviada." },
        { status: 409 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (arquivosValidos.length > 0 && (!cloudName || !apiKey || !apiSecret)) {
      return Response.json(
        { error: "Configuração do armazenamento de imagens incompleta." },
        { status: 500 }
      );
    }

    if (arquivosValidos.length > 0) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
    }

    const imagens = [];

    for (const arquivo of arquivosValidos) {
      const buffer = Buffer.from(await arquivo.arrayBuffer());
      const tipoReal = identificarTipo(buffer);

      if (!tipoReal || tipoReal !== arquivo.type) {
        throw new Error(
          "Uma das imagens possui formato inválido ou incompatível."
        );
      }

      const publicId = randomUUID();
      const uploaded = await enviarParaCloudinary(buffer, publicId);

      imagensEnviadas.push(uploaded.public_id);

      imagens.push({
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
      });
    }

    const review = await prisma.productReview.create({
      data: {
        orderItemId: item.id,
        stripeProductId: item.stripeProductId,
        rating,
        comment: comment || null,
        status: "PENDENTE",
        images: {
          create: imagens,
        },
      },
      include: {
        images: true,
      },
    });

    return Response.json(
      {
        success: true,
        message: "Avaliação enviada e aguardando aprovação.",
        review,
      },
      { status: 201 }
    );
  } catch (error) {
    await Promise.allSettled(
      imagensEnviadas.map((publicId) =>
        cloudinary.uploader.destroy(publicId, {
          resource_type: "image",
        })
      )
    );

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return Response.json(
        { error: "Este item já possui uma avaliação enviada." },
        { status: 409 }
      );
    }

    if (
      error instanceof Error &&
      error.message.includes("formato inválido")
    ) {
      return Response.json(
        { error: error.message },
        { status: 400 }
      );
    }

    console.error("Erro ao enviar avaliação:", error);

    return Response.json(
      { error: "Não foi possível enviar sua avaliação." },
      { status: 500 }
    );
  }
}
