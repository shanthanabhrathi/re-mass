import { authenticate } from "../shopify.server";
import db from "../db.server";

const DEFAULT_SETTINGS = {
  widgetHeading: "You may also like",
  cartHeading: "Complete your order",
  enableProductUpsell: true,
  enableCartUpsell: true,
  enablePostPurchase: true,
  enableThankYouSurvey: true,
  surveyQuestion: "How did you hear about us?",
  accentColor: "#008060",
  badgeColor: "#d72c0d",
  maxOffersToShow: 1,
};

async function getShopSettings(shop) {
  const settings = await db.shopSettings.findUnique({ where: { shop } });
  return settings || DEFAULT_SETTINGS;
}

function matchesCartTriggers(offer, cartTotal, cartQty) {
  if (offer.minCartValue > 0 && cartTotal < offer.minCartValue) return false;
  if (offer.maxCartValue > 0 && cartTotal > offer.maxCartValue) return false;
  if (offer.minCartQty > 0 && cartQty < offer.minCartQty) return false;
  return true;
}

// Called by product/cart pages: /apps/upsell/offer
export const loader = async ({ request }) => {
  await authenticate.public.appProxy(request);

  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const mode = url.searchParams.get("mode") || "product";

  if (!shop) {
    return Response.json({ offer: null, offers: [], settings: DEFAULT_SETTINGS });
  }

  const settings = await getShopSettings(shop);

  const offerIdParam = Number(url.searchParams.get("offerId") || 0);
  if (Number.isInteger(offerIdParam) && offerIdParam > 0) {
    const stepOffer = await db.upsellOffer.findFirst({
      where: { id: offerIdParam, shop, isActive: true },
    });
    if (stepOffer) {
      await db.upsellOffer.update({
        where: { id: stepOffer.id },
        data: { views: { increment: 1 } },
      });
    }
    return Response.json({ offer: stepOffer, settings });
  }

  if (mode === "cart") {
    if (!settings.enableCartUpsell) {
      return Response.json({ offers: [], settings });
    }

    const rawIds = url.searchParams.get("productIds") || "";
    const gids = rawIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .map((id) => `gid://shopify/Product/${id}`);
    const cartTotal = Number(url.searchParams.get("cartTotal") || 0);
    const cartQty = Number(url.searchParams.get("cartQty") || 0);

    const limit = Math.max(1, Math.min(5, settings.maxOffersToShow || 1));

    let candidates = [];
    if (gids.length > 0) {
      candidates = await db.upsellOffer.findMany({
        where: {
          shop,
          isActive: true,
          showInCart: true,
          mainProductId: { in: gids },
          recommendedProductId: { notIn: gids },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    let offers = candidates
      .filter((o) => matchesCartTriggers(o, cartTotal, cartQty))
      .slice(0, limit);

    if (offers.length === 0) {
      const fallback = await db.upsellOffer.findMany({
        where: {
          shop,
          isActive: true,
          showInCart: true,
          ...(gids.length > 0 ? { recommendedProductId: { notIn: gids } } : {}),
        },
        orderBy: { createdAt: "desc" },
      });
      offers = fallback
        .filter((o) => matchesCartTriggers(o, cartTotal, cartQty))
        .slice(0, limit);
    }

    if (offers.length > 0) {
      await db.upsellOffer.updateMany({
        where: { id: { in: offers.map((o) => o.id) }, shop },
        data: { views: { increment: 1 } },
      });
    }

    return Response.json({ offers, settings });
  }

  const productId = url.searchParams.get("productId");
  if (!productId || !settings.enableProductUpsell) {
    return Response.json({ offer: null, settings });
  }

  const candidates = await db.upsellOffer.findMany({
    where: {
      shop,
      isActive: true,
      mainProductId: `gid://shopify/Product/${productId}`,
    },
    orderBy: { createdAt: "desc" },
  });

  const offer =
    candidates.length > 1
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : candidates[0] || null;

  if (offer) {
    await db.upsellOffer.update({
      where: { id: offer.id },
      data: { views: { increment: 1 } },
    });
  }

  return Response.json({ offer, settings });
};

// Track storefront clicks and conversions
export const action = async ({ request }) => {
  await authenticate.public.appProxy(request);

  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  if (!shop) {
    return Response.json({ ok: false }, { status: 400 });
  }

  let body = {};
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    body = await request.json().catch(() => ({}));
  } else {
    const form = await request.formData().catch(() => null);
    if (form) {
      body = {
        offerId: form.get("offerId"),
        event: form.get("event"),
        price: form.get("price"),
      };
    }
  }

  const offerId = Number(body.offerId);
  const event = String(body.event || "");
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return Response.json({ ok: false }, { status: 400 });
  }

  const offer = await db.upsellOffer.findFirst({
    where: { id: offerId, shop },
  });
  if (!offer) {
    return Response.json({ ok: false }, { status: 404 });
  }

  if (event === "click") {
    await db.upsellOffer.update({
      where: { id: offer.id },
      data: { clicks: { increment: 1 } },
    });
  } else if (event === "conversion") {
    const rawPrice = Number(body.price || 0);
    const discounted =
      Number.isFinite(rawPrice) && rawPrice > 0
        ? rawPrice * (1 - (offer.discountPercent || 0) / 100)
        : 0;

    await db.upsellOffer.update({
      where: { id: offer.id },
      data: {
        conversions: { increment: 1 },
        revenue: { increment: Math.round(discounted * 100) / 100 },
      },
    });
  }

  return Response.json({ ok: true });
};
