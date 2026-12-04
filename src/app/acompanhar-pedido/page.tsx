
"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import TrackingTimeline from "@/src/app/components/ui/tracking-timeline";

type Produto = {
  id: string;
  name: string;
  quantity: number;
  price: number;
  image: string | null;
  color: string | null;
  size: string | null;
  review?: {
    id: string;
    rating: number;
    status: "PENDENTE" | "APROVADA" | "REJEITADA";
    comment: string | null;
  } | null;
};
type EventoStatus = {
  fromStatus: string | null;
  toStatus: string;
  source: string;
  createdAt: string;
};

type Pedido = {
  id: string;
  status: string;
  fulfillmentStatus: string;
  subtotal: number;
  shippingCost: number;
  amount: number;
  currency: string;
  createdDate: string;
  products: Produto[];
  statusHistory: EventoStatus[];
};

function formatarPreco(valor: number, moeda: string) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: moeda.toUpperCase(),
  }).format(valor);
}

function obterStatusPagamento(status: string) {
  const statusMap: Record<string, string> = {
    pending: "Pagamento pendente",
    paid: "Pagamento aprovado",
    failed: "Pagamento não aprovado",
    canceled: "Pedido cancelado",
    review_required: "Pagamento em análise",
    preparing: "Em preparação",
    ready: "Pedido pronto",
    shipped: "Pedido enviado",
    delivered: "Pedido entregue",
  };

  return statusMap[status] ?? "Status não identificado";
}

function obterStatusEntrega(status: string) {
  const statusMap: Record<string, string> = {
    awaiting_payment: "Aguardando pagamento",
    pending: "Aguardando preparação",
    preparing: "Em preparação",
    ready: "Pedido pronto",
    shipped: "Pedido enviado",
    delivered: "Pedido entregue",
  };

  return statusMap[status] ?? "Status não identificado";
}

function corStatus(status: string) {
  if (status === "paid") return "bg-green-100 text-green-700";
  if (status === "pending") return "bg-yellow-100 text-yellow-700";
  if (status === "review_required") return "bg-orange-100 text-orange-700";

  return "bg-gray-100 text-gray-700";
}

function obterNomeStatus(status: string) {
  const nomes: Record<string, string> = {
    pending: "Pagamento pendente",
    paid: "Pagamento aprovado",
    failed: "Pagamento não aprovado",
    canceled: "Pedido cancelado",
    review_required: "Pagamento em análise",
    preparing: "Pedido em preparação",
    ready: "Pedido pronto",
    shipped: "Pedido enviado",
    delivered: "Pedido entregue",
  };

  return nomes[status] ?? "Status não identificado";
}

function HistoricoPedido({
  historico,
}: {
  historico: EventoStatus[];
}) {
  const eventosEntrega = historico.filter(
  (evento) => evento.source === "admin"
);
  if (!eventosEntrega.length) {
    return (
      <p className="text-sm text-gray-500">
        Nenhuma atualização disponível.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {eventosEntrega.map((evento, index) => (
        <div key={`${evento.toStatus}-${evento.createdAt}-${index}`} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className="h-3 w-3 rounded-full bg-black" />
            {index !== eventosEntrega.length - 1 && (
              <span className="mt-1 min-h-8 w-px flex-1 bg-gray-300" />
            )}
          </div>

          <div className="pb-2">
            <p className="text-sm font-bold">
              {obterNomeStatus(evento.toStatus)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {new Date(evento.createdAt).toLocaleString("pt-BR")}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}


function ListaProdutos({
  produtos,
  moeda,
  permitirAvaliacao = false,
}: {
  produtos: Produto[];
  moeda: string;
  permitirAvaliacao?: boolean;
}) {
  return (
    <div className="space-y-6">
      {produtos.map((produto) => (
        <div key={produto.id} className="border-b border-gray-100 pb-6 last:border-0">
          <div className="flex items-center gap-4">
            {produto.image ? (
              <Image
                src={produto.image}
                alt={produto.name}
                width={64}
                height={80}
                unoptimized
                className="h-20 w-16 rounded-lg bg-gray-100 object-cover"
              />
            ) : (
              <div className="h-20 w-16 rounded-lg bg-gray-100" />
            )}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{produto.name}</p>

              {produto.color && (
                <p className="mt-1 text-xs text-gray-500">
                  Cor: {produto.color}
                </p>
              )}

              {produto.size && (
                <p className="mt-1 text-xs text-gray-500">
                  Tamanho: {produto.size}
                </p>
              )}

              <p className="mt-1 text-xs text-gray-500">
                Quantidade: {produto.quantity}
              </p>
            </div>

            <p className="whitespace-nowrap text-sm font-semibold">
              {formatarPreco(
                (produto.price * produto.quantity) / 100,
                moeda
              )}
            </p>
          </div>

          {permitirAvaliacao && (
            <FormularioAvaliacao produto={produto} />
          )}
        </div>
      ))}
    </div>
  );
}


function FormularioAvaliacao({ produto }: { produto: Produto }) {
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState("");
  const [imagens, setImagens] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [review, setReview] = useState(produto.review ?? null);

  async function enviarAvaliacao(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro("");

    if (imagens.some((imagem) => imagem.size > 1024 * 1024)) {
      setErro("Cada foto deve ter no máximo 1 MB.");
      return;
    }

    setEnviando(true);

    try {
      const dados = new FormData();
      dados.append("orderItemId", produto.id);
      dados.append("rating", String(nota));
      dados.append("comment", comentario.trim());

      imagens.forEach((imagem) => {
        dados.append("images", imagem);
      });

      const resposta = await fetch("/api/avaliacoes", {
        method: "POST",
        body: dados,
      });

      const resultado = await resposta.json();

      if (!resposta.ok) {
        throw new Error(
          resultado.error || "Não foi possível enviar sua avaliação."
        );
      }

      setReview({
        id: resultado.review?.id ?? "enviada",
        rating: nota,
        status: "APROVADA",
        comment: comentario.trim() || null,
      });
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Erro ao enviar avaliação."
      );
    } finally {
      setEnviando(false);
    }
  }

  async function adicionarImagens(arquivos: FileList | null) {
    if (!arquivos) return;

    const selecionadas = Array.from(arquivos);

    if (imagens.length + selecionadas.length > 3) {
      setErro("Você pode enviar no máximo 3 fotos.");
      return;
    }

    try {
      setErro("");

      const comprimidas: File[] = [];

      for (const arquivo of selecionadas) {
        if (!arquivo.type.startsWith("image/")) {
          throw new Error("Selecione somente arquivos de imagem.");
        }

        let foto = arquivo;

        if (arquivo.size > 1024 * 1024) {
          const bitmap = await createImageBitmap(arquivo);
          const canvas = document.createElement("canvas");

          let largura = bitmap.width;
          let altura = bitmap.height;

          const limiteDimensao = 1920;
          const escala = Math.min(
            1,
            limiteDimensao / Math.max(largura, altura)
          );

          largura = Math.round(largura * escala);
          altura = Math.round(altura * escala);

          canvas.width = largura;
          canvas.height = altura;

          const contexto = canvas.getContext("2d");

          if (!contexto) {
            bitmap.close();
            throw new Error("Não foi possível processar a foto.");
          }

          contexto.drawImage(bitmap, 0, 0, largura, altura);
          bitmap.close();

          let qualidade = 0.85;

          while (true) {
            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, "image/jpeg", qualidade)
            );

            if (!blob) {
              throw new Error("Não foi possível comprimir a foto.");
            }

            if (blob.size <= 1024 * 1024) {
              foto = new File(
                [blob],
                `${arquivo.name.replace(/\.[^.]+$/, "")}.jpg`,
                { type: "image/jpeg" }
              );
              break;
            }

            qualidade -= 0.1;

            if (qualidade < 0.4) {
              throw new Error(
                "Não foi possível reduzir a foto para menos de 1 MB."
              );
            }
          }
        }

        comprimidas.push(foto);
      }

      setImagens((atuais) => [...atuais, ...comprimidas]);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Erro ao processar as fotos."
      );
    }
  }

  if (review) {
    const mensagens = {
      PENDENTE: "Sua avaliação está aguardando aprovação.",
      APROVADA: "Sua avaliação foi publicada com sucesso!",
      REJEITADA: "Sua avaliação não foi aprovada.",
    };

    return (
      <div className="mt-5 rounded-xl bg-gray-50 p-4">
        <p className="text-sm font-bold">Sua avaliação</p>
        <p className="mt-1 text-lg text-yellow-500">
          {"★".repeat(review.rating)}
          <span className="text-gray-300">
            {"★".repeat(5 - review.rating)}
          </span>
        </p>
        <p className="mt-2 text-xs text-gray-600">
          {mensagens[review.status]}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={enviarAvaliacao}
      className="mt-5 rounded-xl border border-gray-200 p-4"
    >
      <p className="text-sm font-bold">Avalie este produto</p>

      <div className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((estrela) => (
          <button
            key={estrela}
            type="button"
            aria-label={`${estrela} estrelas`}
            onClick={() => setNota(estrela)}
            className={`text-3xl transition ${
              estrela <= nota ? "text-yellow-500" : "text-gray-300"
            }`}
          >
            ★
          </button>
        ))}
      </div>

      <textarea
        value={comentario}
        onChange={(event) => setComentario(event.target.value)}
        maxLength={1000}
        rows={3}
        placeholder="Conte como foi sua experiência (opcional)"
        className="mt-3 w-full rounded-lg border border-gray-200 p-3 text-sm outline-none focus:border-black"
      />

<div className="mt-4">
  <label className="text-sm font-semibold">
    Fotos do produto (opcional)
  </label>

  <div className="mt-3 flex flex-wrap gap-3">
    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold hover:bg-gray-50">
      <span>📷 Tirar foto</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        disabled={enviando || imagens.length >= 3}
        onChange={(event) => {
          adicionarImagens(event.target.files);
          event.target.value = "";
        }}
        className="hidden"
      />
    </label>

    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold hover:bg-gray-50">
      <span>🖼️ Escolher da galeria</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={enviando || imagens.length >= 3}
        onChange={(event) => {
          adicionarImagens(event.target.files);
          event.target.value = "";
        }}
        className="hidden"
      />
    </label>
  </div>

  <p className="mt-2 text-xs text-gray-500">
    Até 3 fotos em JPG, PNG ou WEBP. Máximo de 1 MB por foto.
  </p>

  {imagens.length > 0 && (
    <div className="mt-3 space-y-2">
      {imagens.map((imagem, indice) => (
        <div
          key={`${imagem.name}-${indice}`}
          className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-2 text-xs"
        >
          <span className="truncate">{imagem.name}</span>
          <button
            type="button"
            disabled={enviando}
            onClick={() =>
              setImagens((atuais) =>
                atuais.filter((_, i) => i !== indice)
              )
            }
            className="shrink-0 font-bold text-red-600"
          >
            Remover
          </button>
        </div>
      ))}
    </div>
  )}
</div>

      {erro && (
        <p className="mt-2 text-sm text-red-600">{erro}</p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="mt-3 rounded-lg bg-black px-5 py-3 text-xs font-bold uppercase text-white transition hover:bg-gray-800 disabled:opacity-50"
      >
        {enviando ? "Enviando..." : "Enviar avaliação"}
      </button>
    </form>
  );
}

  

function ResumoPedido({ pedido }: { pedido: Pedido }) {
  return (
    <div className="space-y-3 border-t border-gray-200 pt-5 text-sm">
      <div className="flex justify-between text-gray-500">
        <span>Subtotal</span>
        <span>{formatarPreco(pedido.subtotal, pedido.currency)}</span>
      </div>

      <div className="flex justify-between text-gray-500">
        <span>Frete</span>
        <span>{formatarPreco(pedido.shippingCost, pedido.currency)}</span>
      </div>

      <div className="flex justify-between border-t border-gray-200 pt-4 text-base font-black">
        <span>Total</span>
        <span>{formatarPreco(pedido.amount, pedido.currency)}</span>
      </div>
    </div>
  );
}

export default function AcompanharPedidoPage() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [modoIndividual, setModoIndividual] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const router = useRouter();

  useEffect(() => {
    let cancelado = false;

    async function consultarPedidos() {
      try {
        const token = new URLSearchParams(window.location.search).get("token");

        if (token) {
          setModoIndividual(true);

          const resposta = await fetch(
            `/api/acompanhar-pedido?token=${encodeURIComponent(token)}`,
            { cache: "no-store" }
          );

          const resultado = await resposta.json();

          if (!resposta.ok) {
            throw new Error(
              resultado.error || "Não foi possível localizar seu pedido."
            );
          }

          if (!cancelado) {
            setPedido(resultado.order);
          }

          return;
        }

        const resposta = await fetch("/api/meus-pedidos", {
          cache: "no-store",
        });

        if (resposta.status === 401) {
        router.push(
        "/sign-in?redirectUrl=" +
            encodeURIComponent("/acompanhar-pedido")
        );
          return;
        }

        const resultado = await resposta.json();

        if (!resposta.ok) {
          throw new Error(
            resultado.error || "Não foi possível consultar seus pedidos."
          );
        }

        if (!cancelado) {
          setPedidos(resultado.orders ?? []);
        }
      } catch (error) {
        if (!cancelado) {
          setErro(
            error instanceof Error
              ? error.message
              : "Não foi possível consultar os pedidos."
          );
        }
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    }

    consultarPedidos();

    return () => {
      cancelado = true;
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-white px-5 pt-24 pb-12 text-black">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gray-400">
            Agape Streetwear
          </p>

          <h1 className="mt-3 text-2xl font-black uppercase sm:text-3xl">
            {modoIndividual ? "Acompanhamento do pedido" : "Meus pedidos"}
          </h1>

          <p className="mt-3 text-sm text-gray-500">
            {modoIndividual
              ? "Consulte as informações do seu pedido."
              : "Consulte seus pedidos e a situação dos pagamentos."}
          </p>
        </header>

        {carregando ? (
          <div className="rounded-xl border border-gray-200 p-8 text-center">
            <p className="text-sm text-gray-500">
              Consultando seus pedidos...
            </p>
          </div>
        ) : erro ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="font-bold text-red-700">{erro}</p>
          </div>
        ) : modoIndividual && pedido ? (
          <div className="rounded-2xl border border-gray-200 p-6 sm:p-10">
            <section className="border-b border-gray-200 pb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Número do pedido
              </p>

              <p className="mt-2 break-all text-sm font-bold">{pedido.id}</p>

              <p className="mt-4 text-xs text-gray-400">
                Realizado em{" "}
                {new Date(pedido.createdDate).toLocaleDateString("pt-BR")}
              </p>
            </section>

            <section className="border-b border-gray-200 py-6">
              <h2 className="text-sm font-bold uppercase tracking-wider">
                Situação do pagamento
              </h2>

              <p className={`mt-3 inline-flex rounded-full px-4 py-2 text-sm font-bold ${corStatus(pedido.status)}`}>
                {obterStatusPagamento(pedido.status)}
              </p>
            </section>

            <section className="border-b border-gray-200 py-5">
              <p className="text-sm font-bold text-gray-800">
                Prazo estimado de entrega
              </p>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Até 15 dias úteis após a confirmação do pagamento, incluindo fabricação e transporte.
              </p>
            </section>

            <section className="border-b border-gray-200 py-6">
              <h2 className="mb-6 text-sm font-bold uppercase tracking-wider">
                Acompanhamento da entrega
              </h2>

              <TrackingTimeline
                fulfillmentStatus={pedido.fulfillmentStatus}
                paymentStatus={pedido.status}
                statusHistory={pedido.statusHistory}
              />
            </section>

            <section className="py-6">
              <h2 className="mb-5 text-sm font-bold uppercase tracking-wider">
                Produtos
              </h2>

              <ListaProdutos
                produtos={pedido.products}
                moeda={pedido.currency}
              />
            </section>

            <ResumoPedido pedido={pedido} />
          </div>
        ) : !modoIndividual && pedidos.length > 0 ? (
          <div className="space-y-6">
            {pedidos.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-gray-200 p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Número do pedido
                    </p>
                    <p className="mt-2 break-all text-sm font-bold">
                      {item.id}
                    </p>
                    <p className="mt-2 text-xs text-gray-400">
                      {new Date(item.createdDate).toLocaleDateString("pt-BR")}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2">
                    <span className={`rounded-full px-4 py-2 text-xs font-bold ${corStatus(item.status)}`}>
                      {obterStatusPagamento(item.status)}
                    </span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-gray-500">
                    Prazo de entrega: até 15 dias úteis após a confirmação do pagamento,
                    incluindo fabricação e transporte.
                  </p>

                  <section className="border-t border-gray-200 py-6">
                    <h2 className="mb-6 text-sm font-bold uppercase tracking-wider">
                      Acompanhamento da entrega
                    </h2>

                    <TrackingTimeline
                      fulfillmentStatus={item.fulfillmentStatus}
                      paymentStatus={item.status}
                      statusHistory={item.statusHistory}
                    />
                  </section>
                </div>

                <section className="py-6">
                  <h2 className="mb-5 text-sm font-bold uppercase tracking-wider">
                    Produtos
                  </h2>

                <ListaProdutos
                  produtos={item.products}
                  moeda={item.currency}
                  permitirAvaliacao={
                    item.status === "paid" &&
                    item.fulfillmentStatus === "delivered"
                  }
                />
                </section>

                <ResumoPedido pedido={item} />
              </article>
            ))}
          </div>
        ) : !modoIndividual ? (
          <div className="rounded-2xl border border-gray-200 p-10 text-center">
            <p className="text-lg font-bold">Nenhum pedido encontrado</p>
            <p className="mt-2 text-sm text-gray-500">
              Quando você realizar uma compra, ela aparecerá aqui.
            </p>

            <Link
              href="/"
              className="mt-6 inline-block rounded-lg bg-black px-6 py-3 text-sm font-bold uppercase text-white"
            >
              Ver produtos
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-gray-200 p-8 text-center">
            <p className="text-sm text-gray-500">
              Não foi possível localizar os dados deste pedido.
            </p>
          </div>
        )}

        <Link
          href="/"
          className="mt-8 block w-full rounded-lg border border-gray-300 px-6 py-4 text-center text-sm font-bold uppercase tracking-wider text-black transition hover:bg-gray-100"
        >
          Voltar à loja
        </Link>
      </div>
    </main>
  );
}
