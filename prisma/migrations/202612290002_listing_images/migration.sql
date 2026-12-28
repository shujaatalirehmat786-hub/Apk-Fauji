ALTER TABLE "Listing" ADD COLUMN "screenLabels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "ListingImage" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    CONSTRAINT "ListingImage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ListingImage_appSlug_fkey" FOREIGN KEY ("appSlug")
        REFERENCES "Listing"("slug") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ListingImage_appSlug_idx" ON "ListingImage"("appSlug");
