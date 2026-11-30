import { createHash, randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import prisma from "@/src/lib/prisma";
import { stripe } from "@/src/lib/stripe";

function erroJson(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function gerarChaveIdempotencia(
  orderId: string,
  paymentIntentId: string
) {
  const identificador = createHash("sha256")
    .update(`${orderId}:${paymentIntentId}:card`)
    .digest("hex");

  return `checkout-card-${identificador}`;
}

export async function POST(request: Request) {
  let orderId: string | null = null;
  let lockId: string | null = null;

  try {
    const { userId } = await auth();

    if (!userId) {
      return erroJson("Não autenticado.", 401);
    }

    const contentLength = request.headers.get("content-length");

    if (contentLength && Number(contentLength) > 2048) {
      return erroJson("Requisição muito grande.", 413);
    }

    let body: unknown;

    try {
      const texto = await request.text();

      if (new TextEncoder().encode(texto).length > 2048) {
        return erroJson("Requisição muito grande.", 413);
      }

      body = JSON.parse(texto);
    } catch {
      return erroJson("Requisição inválida.", 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return erroJson("Dados inválidos.", 400);
    }

    const dados = body as Record<string, unknown>;
    const paymentIntentId = dados.paymentIntentId;
    const paymentMethod = dados.paymentMethod;

    if (
      typeof paymentIntentId !== "string" ||
      !/^pi_[a-zA-Z0-9]+$/.test(paymentIntentId)
    ) {
      return erroJson("Identificação do pagamento inválida.", 400);
    }

    if (!["pix", "card"].includes(String(paymentMethod))) {
      return erroJson("Método de pagamento inválido.", 400);
    }

    const user = await prisma.user.findUnique({
      where: {
        externalId: userId,
      },
      select: {
        id: true,
        deletionRequestedAt: true,
      },
    });

    if (!user || user.deletionRequestedAt) {
      return erroJson("Usuário não autorizado.", 403);
    }

    let paymentIntent =
      await stripe.paymentIntents.retrieve(paymentIntentId);

    if (
      paymentIntent.metadata.userId !== userId ||
      !paymentIntent.metadata.orderId ||
      paymentIntent.currency !== "brl"
    ) {
      return erroJson("Não foi possível validar o pagamento.", 409);
    }

    const order = await prisma.order.findFirst({
      where: {
        id: paymentIntent.metadata.orderId,
        userId: user.id,
        paymentIntentID: paymentIntent.id,
        status: {
          in: ["pending", "failed"],
        },
        paymentReminderSentAt: null,
      },
      select: {
        id: true,
        amount: true,
        checkoutKey: true,
        paymentMethod: true,
      },
    });

    if (!order || !order.checkoutKey) {
      return erroJson(
        "Pedido não encontrado ou não disponível para atualização.",
        409
      );
    }

    if (
      paymentIntent.metadata.checkoutKey !== order.checkoutKey ||
      paymentIntent.amount !== Math.round(order.amount * 100)
    ) {
      return erroJson(
        "O valor do pagamento não corresponde ao pedido.",
        409
      );
    }

    // Troca de Pix pendente para cartão.
    const ehPixPendente =
      paymentIntent.status === "requires_action" &&
      paymentIntent.next_action?.type === "pix_display_qr_code";

    // Permite retomar uma substituição interrompida após o cancelamento.
    const ehPixJaCancelado =
      paymentIntent.status === "canceled" &&
      order.paymentMethod === "pix";

    if (
      paymentMethod === "card" &&
      (ehPixPendente || ehPixJaCancelado)
    ) {
      orderId = order.id;
      lockId = randomUUID();

      const agora = new Date();

      const bloqueio = await prisma.order.updateMany({
        where: {
          id: order.id,
          userId: user.id,
          paymentIntentID: paymentIntent.id,
          status: {
            in: ["pending", "failed"],
          },
          paymentReminderSentAt: null,
          OR: [
            { paymentRecoveryLockId: null },
            { paymentRecoveryLockExpiresAt: null },
            {
              paymentRecoveryLockExpiresAt: {
                lte: agora,
              },
            },
          ],
        },
        data: {
          paymentRecoveryLockId: lockId,
          paymentRecoveryLockExpiresAt: new Date(
            agora.getTime() + 2 * 60 * 1000
          ),
        },
      });

      if (bloqueio.count !== 1) {
        return erroJson(
          "Esta cobrança já está sendo processada. Aguarde um instante.",
          409
        );
      }

      // Consulta novamente após adquirir o bloqueio.
      paymentIntent =
        await stripe.paymentIntents.retrieve(paymentIntent.id);

      if (
        paymentIntent.metadata.userId !== userId ||
        paymentIntent.metadata.orderId !== order.id ||
        paymentIntent.metadata.checkoutKey !== order.checkoutKey ||
        paymentIntent.amount !== Math.round(order.amount * 100) ||
        paymentIntent.currency !== "brl"
      ) {
        return erroJson(
          "Não foi possível validar a cobrança anterior.",
          409
        );
      }

      if (
        paymentIntent.status === "succeeded" ||
        paymentIntent.status === "processing"
      ) {
        return erroJson(
          "O pagamento já foi realizado ou está em processamento.",
          409
        );
      }

      const pixAindaPendente =
        paymentIntent.status === "requires_action" &&
        paymentIntent.next_action?.type === "pix_display_qr_code";

      const pixCancelado =
        paymentIntent.status === "canceled" &&
        order.paymentMethod === "pix";

      if (!pixAindaPendente && !pixCancelado) {
        return erroJson(
          "A cobrança anterior não pode ser substituída.",
          409
        );
      }

      if (pixAindaPendente) {
        try {
          await stripe.paymentIntents.cancel(paymentIntent.id);
        } catch {
          const verificacao =
            await stripe.paymentIntents.retrieve(paymentIntent.id);

          if (verificacao.status !== "canceled") {
            return erroJson(
              "Não foi possível encerrar a cobrança Pix anterior.",
              409
            );
          }
        }
      }

      const pagamentoNovo = await stripe.paymentIntents.create(
        {
          amount: Math.round(order.amount * 100),
          currency: "brl",
          automatic_payment_methods: {
            enabled: true,
          },
          metadata: {
            userId,
            orderId: order.id,
            checkoutKey: order.checkoutKey,
          },
        },
        {
          idempotencyKey: gerarChaveIdempotencia(
            order.id,
            paymentIntent.id
          ),
        }
      );

      if (!pagamentoNovo.client_secret) {
        throw new Error(
          "A nova cobrança não retornou client_secret."
        );
      }

      const atualizado = await prisma.order.updateMany({
        where: {
          id: order.id,
          userId: user.id,
          paymentIntentID: paymentIntent.id,
          paymentRecoveryLockId: lockId,
          status: {
            in: ["pending", "failed"],
          },
          paymentReminderSentAt: null,
        },
        data: {
          paymentIntentID: pagamentoNovo.id,
          paymentMethod: "card",
          paymentRecoveryLockId: null,
          paymentRecoveryLockExpiresAt: null,
        },
      });

      if (atualizado.count !== 1) {
        throw new Error(
          "Não foi possível vincular a nova cobrança ao pedido."
        );
      }

      return NextResponse.json({
        success: true,
        replacementRequired: true,
        paymentIntentId: pagamentoNovo.id,
        clientSecret: pagamentoNovo.client_secret,
      });
    }

    // Fluxo normal: mantém a cobrança atual.
    const pagamentoValido =
      paymentIntent.status === "requires_payment_method" ||
      (
        paymentIntent.status === "requires_action" &&
        paymentIntent.next_action?.type === "pix_display_qr_code" &&
        paymentMethod === "pix"
      );

    if (!pagamentoValido) {
      return erroJson(
        "Não foi possível validar o pagamento.",
        409
      );
    }

    const atualizado = await prisma.order.updateMany({
      where: {
        id: order.id,
        userId: user.id,
        paymentIntentID: paymentIntent.id,
        status: {
          in: ["pending", "failed"],
        },
        paymentReminderSentAt: null,
        paymentRecoveryLockId: null,
      },
      data: {
        paymentMethod: paymentMethod as string,
      },
    });

    if (atualizado.count !== 1) {
      return erroJson(
        "Não foi possível atualizar o método de pagamento.",
        409
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error(
      "Erro ao registrar método de pagamento:",
      error
    );

    return erroJson(
      "Não foi possível registrar o método de pagamento.",
      500
    );
  } finally {
    if (orderId && lockId) {
      await prisma.order.updateMany({
        where: {
          id: orderId,
          paymentRecoveryLockId: lockId,
        },
        data: {
          paymentRecoveryLockId: null,
          paymentRecoveryLockExpiresAt: null,
        },
      });
    }
  }
}