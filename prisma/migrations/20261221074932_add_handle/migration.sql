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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_UpsellOffer" ("createdAt", "id", "mainProductId", "mainProductTitle", "recommendedProductId", "recommendedProductTitle", "shop", "title") SELECT "createdAt", "id", "mainProductId", "mainProductTitle", "recommendedProductId", "recommendedProductTitle", "shop", "title" FROM "UpsellOffer";
DROP TABLE "UpsellOffer";
ALTER TABLE "new_UpsellOffer" RENAME TO "UpsellOffer";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
