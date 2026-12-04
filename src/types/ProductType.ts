export type ProductReviewType = {
    id: string;
    rating: number;
    comment: string | null;
    firstName: string;
    createdAt: string;
    images: {
        url: string;
    }[];
};

export type ProductType = {
    id: string;
    price: number | null;
    name: string;
    quantity?: number;
    image: string;
    description: string | null;
    currency?: string;
    etiqueta?: string | null;
    estoque?: number | null;
    color?: string | null;
    size?: string | null;
    ratingAverage?: number;
    ratingCount?: number;
    reviews?: ProductReviewType[];
};
