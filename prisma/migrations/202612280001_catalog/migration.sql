-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'EDITOR');

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('DRAFT', 'PUBLISHED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "Scan" AS ENUM ('NONE', 'PENDING', 'CHECKING', 'PASSED', 'FAILED');

-- CreateTable
CREATE TABLE "Publisher" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "host" TEXT,

    CONSTRAINT "Publisher_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Category" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Listing" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "art" TEXT,
    "screens" TEXT[],
    "priority" INTEGER NOT NULL DEFAULT 1000,
    "featured" INTEGER,
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "status" "Status" NOT NULL DEFAULT 'DRAFT',
    "developer" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Release" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "code" INTEGER NOT NULL,
    "released" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL,
    "permissions" TEXT[],
    "permissionsKnown" BOOLEAN NOT NULL DEFAULT true,
    "status" "Status" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "Release_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Variant" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "abi" TEXT NOT NULL,
    "minApi" INTEGER,
    "size" DOUBLE PRECISION NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'APK',
    "sourceUrl" TEXT,
    "permissionRef" TEXT,
    "expectedSigner" TEXT,
    "objectKey" TEXT,
    "scan" "Scan" NOT NULL DEFAULT 'NONE',
    "checkedAt" TIMESTAMP(3),
    "sha256" TEXT,
    "signer" TEXT,
    "evidence" TEXT,
    "status" "Status" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Collection" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "demo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Article" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "intro" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "email" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'EDITOR',
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "Audit" (
    "id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rate" (
    "id" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CollectionToListing" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CollectionToListing_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Listing_packageId_key" ON "Listing"("packageId");

-- CreateIndex
CREATE INDEX "Listing_status_demo_priority_idx" ON "Listing"("status", "demo", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "Release_appSlug_code_key" ON "Release"("appSlug", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Variant_objectKey_key" ON "Variant"("objectKey");

-- CreateIndex
CREATE INDEX "Variant_scan_idx" ON "Variant"("scan");

-- CreateIndex
CREATE INDEX "Rate_expires_idx" ON "Rate"("expires");

-- CreateIndex
CREATE INDEX "_CollectionToListing_B_index" ON "_CollectionToListing"("B");

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_developer_fkey" FOREIGN KEY ("developer") REFERENCES "Publisher"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Release" ADD CONSTRAINT "Release_appSlug_fkey" FOREIGN KEY ("appSlug") REFERENCES "Listing"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_appSlug_fkey" FOREIGN KEY ("appSlug") REFERENCES "Listing"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audit" ADD CONSTRAINT "Audit_actor_fkey" FOREIGN KEY ("actor") REFERENCES "Account"("email") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CollectionToListing" ADD CONSTRAINT "_CollectionToListing_A_fkey" FOREIGN KEY ("A") REFERENCES "Collection"("slug") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CollectionToListing" ADD CONSTRAINT "_CollectionToListing_B_fkey" FOREIGN KEY ("B") REFERENCES "Listing"("slug") ON DELETE CASCADE ON UPDATE CASCADE;
