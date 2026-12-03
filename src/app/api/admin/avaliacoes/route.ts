
import { connection } from "next/server";
import prisma from "@/src/lib/prisma";
import { verificarAdmin } from "@/src/lib/admin";

export async function GET() {
  await connection();

  try {
    if (!(await verificarAdmin())) {
      return Response.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const avaliacoes = await prisma.productReview.findMany({
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        stripeProductId: true,
        rating: true,
        comment: true,
        status: true,
        createdAt: true,
        moderatedAt: true,
        orderItem: {
          select: {
            name: true,
            color: true,
            size: true,
            order: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    return Response.json(
      { avaliacoes },
      {
        headers: {
          "Cache-Control": "no-store, private",
        },
      }
    );
  } catch (error) {
    console.error("Erro ao consultar avaliações administrativas:", error);

    return Response.json(
      { error: "Não foi possível consultar as avaliações." },
      { status: 500 }
    );
  }
}
