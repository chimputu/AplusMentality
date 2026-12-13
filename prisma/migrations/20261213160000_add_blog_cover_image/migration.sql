-- AlterTable: add optional cover image to BlogPost (applied via prisma db push; recorded here for migrate history).
ALTER TABLE "BlogPost" ADD COLUMN     "imageUrl" TEXT;
