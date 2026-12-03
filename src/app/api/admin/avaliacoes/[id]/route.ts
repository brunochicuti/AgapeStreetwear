
import { connection } from "next/server";
import prisma from "@/src/lib/prisma";
import { verificarAdmin } from "@/src/lib/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();

  try {
    if (!(await verificarAdmin())) {
      return Response.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Corpo da requisição inválido." },
        { status: 400 }
      );
    }

    const novoStatus = body?.status;

    if (
      !id ||
      (novoStatus !== "APROVADA" && novoStatus !== "REJEITADA")
    ) {
      return Response.json(
        { error: "Dados inválidos." },
        { status: 400 }
      );
    }

    const atualizado = await prisma.productReview.updateMany({
      where: {
        id,
        status: "PENDENTE",
      },
      data: {
        status: novoStatus,
        moderatedAt: new Date(),
      },
    });

    if (atualizado.count === 0) {
      return Response.json(
        {
          error:
            "Avaliação não encontrada, já moderada ou alterada por outra operação.",
        },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      status: novoStatus,
    });
  } catch (error) {
    console.error("Erro ao moderar avaliação:", error);

    return Response.json(
      { error: "Não foi possível moderar a avaliação." },
      { status: 500 }
    );
  }
}
