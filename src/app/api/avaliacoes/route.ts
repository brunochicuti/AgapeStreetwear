
import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import prisma from "@/src/lib/prisma";

export async function POST(request: Request) {
  await connection();

  try {
    // 1. Verifica autenticação
    const { userId } = await auth();

    if (!userId) {
      return Response.json(
        { error: "Faça login para enviar uma avaliação." },
        { status: 401 }
      );
    }

    // 2. Valida os dados recebidos
    const body = await request.json();

    const orderItemId =
      typeof body.orderItemId === "string"
        ? body.orderItemId.trim()
        : "";

    const rating = body.rating;

    const comment =
      typeof body.comment === "string"
        ? body.comment.trim()
        : "";

    if (!orderItemId || orderItemId.length > 100) {
      return Response.json(
        { error: "Item do pedido inválido." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return Response.json(
        { error: "A nota deve ser um número inteiro entre 1 e 5." },
        { status: 400 }
      );
    }

    if (comment.length > 1000) {
      return Response.json(
        { error: "O comentário deve ter no máximo 1.000 caracteres." },
        { status: 400 }
      );
    }

    // 3. Localiza o usuário no banco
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

    // 4. Confere se o item pertence a um pedido pago e entregue
    const item = await prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        order: {
          userId: user.id,
          status: "paid",
          fulfillmentStatus: "delivered",
        },
      },
      select: {
        id: true,
        stripeProductId: true,
        review: {
          select: { id: true },
        },
      },
    });

    if (!item) {
      return Response.json(
        { error: "Este item não pertence a um pedido elegível para avaliação." },
        { status: 403 }
      );
    }

    if (!item.stripeProductId) {
      return Response.json(
        { error: "Não foi possível identificar o produto para avaliação." },
        { status: 400 }
      );
    }

    // 5. Impede avaliações duplicadas
    if (item.review) {
      return Response.json(
        { error: "Este item já possui uma avaliação enviada." },
        { status: 409 }
      );
    }

    // 6. Cria a avaliação aguardando moderação
    await prisma.productReview.create({
      data: {
        orderItemId: item.id,
        stripeProductId: item.stripeProductId,
        rating,
        comment: comment || null,
        status: "PENDENTE",
      },
    });

    return Response.json(
      {
        success: true,
        message: "Avaliação enviada e aguardando aprovação.",
      },
      { status: 201 }
    );
  } catch (error) {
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

    console.error("Erro ao enviar avaliação:", error);

    return Response.json(
      { error: "Não foi possível enviar sua avaliação." },
      { status: 500 }
    );
  }
}
