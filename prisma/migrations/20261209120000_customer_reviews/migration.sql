-- CreateEnum
CREATE TYPE "ReviewVisibility" AS ENUM ('PUBLIC', 'INTERNAL');

-- AlterTable
ALTER TABLE "reviews" ADD COLUMN "customerName" TEXT;
ALTER TABLE "reviews" ADD COLUMN "visibility" "ReviewVisibility" NOT NULL DEFAULT 'INTERNAL';
ALTER TABLE "reviews" ADD COLUMN "followedUp" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "reviews" ADD COLUMN "internalNote" TEXT;

UPDATE "reviews" AS r
SET "customerName" = trim(both ' ' FROM u."firstName" || ' ' || u."lastName")
FROM "users" AS u
WHERE r."userId" = u."id"
  AND (r."customerName" IS NULL OR r."customerName" = '');

UPDATE "reviews"
SET "customerName" = 'Cliente'
WHERE "customerName" IS NULL OR "customerName" = '';

ALTER TABLE "reviews" ALTER COLUMN "customerName" SET NOT NULL;

-- Las de 1 a 3 estrellas nunca quedan públicas. Las de 4 o 5 que ya
-- estaban publicadas se marcan PUBLIC. Un borrador viejo no se publica solo.
UPDATE "reviews"
SET "visibility" = 'INTERNAL',
    "isPublished" = false
WHERE "rating" <= 3;

UPDATE "reviews"
SET "visibility" = 'PUBLIC',
    "isPublished" = true
WHERE "rating" >= 4
  AND "isPublished" = true;

ALTER TABLE "reviews" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "reviews" DROP CONSTRAINT "reviews_userId_fkey";

ALTER TABLE "reviews"
ADD CONSTRAINT "reviews_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP INDEX IF EXISTS "reviews_userId_tripId_key";

CREATE INDEX "reviews_visibility_createdAt_idx" ON "reviews"("visibility", "createdAt");

-- CreateTable
CREATE TABLE "review_photos" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewId" TEXT NOT NULL,

    CONSTRAINT "review_photos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "review_photos_reviewId_idx" ON "review_photos"("reviewId");

ALTER TABLE "review_photos"
ADD CONSTRAINT "review_photos_reviewId_fkey"
FOREIGN KEY ("reviewId") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;
