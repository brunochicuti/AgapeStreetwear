CREATE TYPE "ProductReviewStatus" AS ENUM (
  'PENDENTE',
  'APROVADA',
  'REJEITADA'
);

CREATE TABLE "ProductReview" (
  "id" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "stripeProductId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "status" "ProductReviewStatus" NOT NULL DEFAULT 'PENDENTE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "moderatedAt" TIMESTAMP(3),

  CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProductReview_orderItemId_fkey"
    FOREIGN KEY ("orderItemId")
    REFERENCES "OrderItem"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ProductReview_orderItemId_key"
ON "ProductReview"("orderItemId");

CREATE INDEX "ProductReview_stripeProductId_status_idx"
ON "ProductReview"("stripeProductId", "status");