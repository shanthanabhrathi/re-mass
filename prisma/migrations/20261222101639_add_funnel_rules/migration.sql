-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_UpsellOffer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mainProductId" TEXT NOT NULL,
    "mainProductTitle" TEXT NOT NULL,
    "recommendedProductId" TEXT NOT NULL,
    "recommendedProductTitle" TEXT NOT NULL,
    "recommendedProductHandle" TEXT NOT NULL DEFAULT '',
    "discountPercent" INTEGER NOT NULL DEFAULT 0,
    "shopifyDiscountId" TEXT,
    "discountCode" TEXT,
    "showInCart" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "minCartValue" REAL NOT NULL DEFAULT 0,
    "maxCartValue" REAL NOT NULL DEFAULT 0,
    "minCartQty" INTEGER NOT NULL DEFAULT 0,
    "nextOfferId" INTEGER,
    "downsellOfferId" INTEGER,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_UpsellOffer" ("clicks", "conversions", "createdAt", "discountCode", "discountPercent", "id", "isActive", "mainProductId", "mainProductTitle", "recommendedProductHandle", "recommendedProductId", "recommendedProductTitle", "revenue", "shop", "shopifyDiscountId", "showInCart", "title", "views") SELECT "clicks", "conversions", "createdAt", "discountCode", "discountPercent", "id", "isActive", "mainProductId", "mainProductTitle", "recommendedProductHandle", "recommendedProductId", "recommendedProductTitle", "revenue", "shop", "shopifyDiscountId", "showInCart", "title", "views" FROM "UpsellOffer";
DROP TABLE "UpsellOffer";
ALTER TABLE "new_UpsellOffer" RENAME TO "UpsellOffer";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
