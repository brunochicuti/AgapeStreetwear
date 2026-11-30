import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import prisma from "@/src/lib/prisma";
import { verificarAdmin } from "@/src/lib/admin";
import { processarNotificacaoEmail } from "@/src/lib/notificacoes-email";
import { registrarNotificacoesPedido } from "@/src/lib/registrar-notificacoes-pedido";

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

    const { userId } = await auth();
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

    if (!userId || (novoStatus !== "paid" && novoStatus !== "canceled")) {
      return Response.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const resolvido = await prisma.$transaction(async (tx) => {
      const atualizado = await tx.order.updateMany({
        where: { id, status: "review_required" },
        data:
          novoStatus === "paid"
            ? { status: "paid" }
            : {
                status: "canceled",
                paymentRecoveryTokenHash: null,
                paymentRecoveryExpiresAt: null,
              },
      });

      if (atualizado.count === 0) {
        return false;
      }

      if (novoStatus === "paid") {
        await tx.order.updateMany({
          where: { id, fulfillmentStatus: "awaiting_payment" },
          data: { fulfillmentStatus: "pending" },
        });

        await registrarNotificacoesPedido(tx, id);
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: "review_required",
          toStatus: novoStatus,
          source: "admin_review",
          changedBy: userId,
        },
      });

      return true;
    });

    if (!resolvido) {
      return Response.json(
        { error: "O pedido não está em revisão ou foi alterado por outra operação." },
        { status: 409 }
      );
    }

    if (novoStatus === "paid") {
      await processarNotificacaoEmail(id, "payment_approved");
    }

    return Response.json({ success: true, status: novoStatus });
  } catch (error) {
    console.error("Erro ao resolver revisão do pedido:", error);

    return Response.json(
      { error: "Não foi possível resolver a revisão." },
      { status: 500 }
    );
  }
}