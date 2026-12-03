
import { connection } from "next/server";
import { stripe } from "@/src/lib/stripe";
import { verificarAdmin } from "@/src/lib/admin";

const GENEROS = ["female", "male", "unisex"] as const;
const FAIXAS_ETARIAS = ["adult", "kids"] as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();

  try {
    if (!(await verificarAdmin())) {
      return Response.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!/^prod_[A-Za-z0-9]+$/.test(id)) {
      return Response.json(
        { error: "Identificador do produto inválido." },
        { status: 400 }
      );
    }

    const produto = await stripe.products.retrieve(id);

    return Response.json(
      {
        color: produto.metadata.color || "",
        gender: produto.metadata.gender || "",
        age_group: produto.metadata.age_group || "",
      },
      {
        headers: {
          "Cache-Control": "no-store, private",
        },
      }
    );
  } catch (error) {
    console.error("Erro ao consultar atributos do produto:", error);

    return Response.json(
      { error: "Não foi possível consultar os atributos." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();

  try {
    if (!(await verificarAdmin())) {
      return Response.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!/^prod_[A-Za-z0-9]+$/.test(id)) {
      return Response.json(
        { error: "Identificador do produto inválido." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const color =
      typeof body.color === "string" ? body.color.trim() : "";
    const gender = body.gender;
    const ageGroup = body.age_group;

    if (!color || color.length > 100) {
      return Response.json(
        { error: "Informe uma cor válida, com até 100 caracteres." },
        { status: 400 }
      );
    }

    if (!GENEROS.includes(gender)) {
      return Response.json(
        { error: "Selecione um gênero válido." },
        { status: 400 }
      );
    }

    if (!FAIXAS_ETARIAS.includes(ageGroup)) {
      return Response.json(
        { error: "Selecione uma faixa etária válida." },
        { status: 400 }
      );
    }

    await stripe.products.update(id, {
      metadata: {
        color,
        gender,
        age_group: ageGroup,
      },
    });

    return Response.json({ success: true });
  } catch (error) {
    console.error("Erro ao salvar atributos do produto:", error);

    return Response.json(
      { error: "Não foi possível salvar os atributos." },
      { status: 500 }
    );
  }
}
