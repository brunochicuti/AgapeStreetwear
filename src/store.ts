import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ProductType } from "@/src/types/ProductType";

type CartState = {
    cart: ProductType[];
    addProduct: (product: ProductType, quantity?: number) => void;
    removeProduct: (product: ProductType) => void;

    clearCart: () => void;

    isOpen: boolean;
    toggleCart: () => void;

    onCheckout: string;
    setCheckout: (checkout: string) => void;

    paymentIntent: string;
    setPaymentIntent: (paymentIntent: string) => void;
};

export const useCartStore = create<CartState>()(
    persist(
        (set) => ({
            cart: [],

            addProduct: (item, quantity = 1) =>
                set((state) => {
                    const quantidadeAdicionar = Math.max(
                        1,
                        Math.floor(quantity)
                    );

                    const product = state.cart.find(
                        (p) =>
                            p.id === item.id &&
                            p.color === item.color &&
                            p.size === item.size
                    );

                    if (product) {
                        const updatedCart = state.cart.map((p) => {
                            if (
                                p.id === item.id &&
                                p.color === item.color &&
                                p.size === item.size
                            ) {
                                return {
                                    ...p,
                                    quantity:
                                        (p.quantity ?? 1) +
                                        quantidadeAdicionar,
                                };
                            }

                            return p;
                        });

                        return {
                            cart: updatedCart,
                            paymentIntent: "",
                        };
                    }

                    return {
                        cart: [
                            ...state.cart,
                            {
                                ...item,
                                quantity: quantidadeAdicionar,
                            },
                        ],
                        paymentIntent: "",
                    };
                }),

            removeProduct: (item) =>
                set((state) => {
                    const updatedCart = state.cart
                        .map((p) => {
                            if (
                                p.id === item.id &&
                                p.color === item.color &&
                                p.size === item.size
                            ) {
                                const novaQuantidade =
                                    (p.quantity ?? 1) - 1;

                                return novaQuantidade > 0
                                    ? {
                                          ...p,
                                          quantity: novaQuantidade,
                                      }
                                    : null;
                            }

                            return p;
                        })
                        .filter(
                            (p): p is ProductType => p !== null
                        );

                    return {
                        cart: updatedCart,
                        paymentIntent: "",
                    };
                }),

            clearCart: () =>
                set({
                    cart: [],
                    paymentIntent: "",
                    onCheckout: "cart",
                }),

            isOpen: false,

            toggleCart: () =>
                set((state) => ({
                    isOpen: !state.isOpen,
                })),

            onCheckout: "cart",

            setCheckout: (checkout) =>
                set({
                    onCheckout: checkout,
                }),

            paymentIntent: "",

            setPaymentIntent: (paymentIntent) =>
                set({
                    paymentIntent,
                }),
        }),
        {
            name: "cart-storage",
            partialize: (state) => ({
                cart: state.cart,
                onCheckout: state.onCheckout,
                paymentIntent: state.paymentIntent,
            }),
            merge: (persisted, current) => ({
                ...current,
                ...(persisted as Partial<CartState>),
                isOpen: false,
            }),
        }
    )
);