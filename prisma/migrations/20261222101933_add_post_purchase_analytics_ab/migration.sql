-- CreateTable
CREATE TABLE "OrderAttribution" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL DEFAULT '',
    "totalPrice" REAL NOT NULL DEFAULT 0,
    "upsellRevenue" REAL NOT NULL DEFAULT 0,
    "offerIds" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PostPurchaseSurvey" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "orderId" TEXT NOT NULL DEFAULT '',
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ShopSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "widgetHeading" TEXT NOT NULL DEFAULT 'You may also like',
    "cartHeading" TEXT NOT NULL DEFAULT 'Complete your order',
    "enableProductUpsell" BOOLEAN NOT NULL DEFAULT true,
    "enableCartUpsell" BOOLEAN NOT NULL DEFAULT true,
    "enablePostPurchase" BOOLEAN NOT NULL DEFAULT true,
    "enableThankYouSurvey" BOOLEAN NOT NULL DEFAULT true,
    "surveyQuestion" TEXT NOT NULL DEFAULT 'How did you hear about us?',
    "accentColor" TEXT NOT NULL DEFAULT '#008060',
    "badgeColor" TEXT NOT NULL DEFAULT '#d72c0d',
    "maxOffersToShow" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_ShopSettings" ("cartHeading", "enableCartUpsell", "enableProductUpsell", "id", "maxOffersToShow", "shop", "updatedAt", "widgetHeading") SELECT "cartHeading", "enableCartUpsell", "enableProductUpsell", "id", "maxOffersToShow", "shop", "updatedAt", "widgetHeading" FROM "ShopSettings";
DROP TABLE "ShopSettings";
ALTER TABLE "new_ShopSettings" RENAME TO "ShopSettings";
CREATE UNIQUE INDEX "ShopSettings_shop_key" ON "ShopSettings"("shop");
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
    "abGroup" TEXT NOT NULL DEFAULT 'A',
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_UpsellOffer" ("clicks", "conversions", "createdAt", "discountCode", "discountPercent", "downsellOfferId", "id", "isActive", "mainProductId", "mainProductTitle", "maxCartValue", "minCartQty", "minCartValue", "nextOfferId", "recommendedProductHandle", "recommendedProductId", "recommendedProductTitle", "revenue", "shop", "shopifyDiscountId", "showInCart", "title", "views") SELECT "clicks", "conversions", "createdAt", "discountCode", "discountPercent", "downsellOfferId", "id", "isActive", "mainProductId", "mainProductTitle", "maxCartValue", "minCartQty", "minCartValue", "nextOfferId", "recommendedProductHandle", "recommendedProductId", "recommendedProductTitle", "revenue", "shop", "shopifyDiscountId", "showInCart", "title", "views" FROM "UpsellOffer";
DROP TABLE "UpsellOffer";
ALTER TABLE "new_UpsellOffer" RENAME TO "UpsellOffer";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "OrderAttribution_orderId_key" ON "OrderAttribution"("orderId");
