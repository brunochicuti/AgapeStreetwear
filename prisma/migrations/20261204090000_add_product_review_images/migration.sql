CREATE TABLE "ProductReviewImage" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductReviewImage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductReviewImage_reviewId_idx"
ON "ProductReviewImage"("reviewId");

ALTER TABLE "ProductReviewImage"
ADD CONSTRAINT "ProductReviewImage_reviewId_fkey"
FOREIGN KEY ("reviewId")
REFERENCES "ProductReview"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
