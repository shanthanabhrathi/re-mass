import crypto from "node:crypto";
import db from "../db.server";
import { corsHeaders, signJwtHS256, verifyJwtHS256 } from "../post-purchase.server";

export const loader = async ({ request }) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  return Response.json({ ok: true }, { headers: corsHeaders() });
};

export const action = async ({ request }) => {
  const headers = corsHeaders();
  const body = await request.json().catch(() => null);
  // eslint-disable-next-line no-undef
  const secret = process.env.SHOPIFY_API_SECRET || "";
  // eslint-disable-next-line no-undef
  const apiKey = process.env.SHOPIFY_API_KEY || "";

  const decoded = verifyJwtHS256(body?.token, secret);
  if (!decoded) {
    return Response.json({ error: "Invalid token" }, { status: 401, headers });
  }

  const offerId = Number(body?.offerId);
  const offer = Number.isInteger(offerId)
    ? await db.upsellOffer.findUnique({ where: { id: offerId } })
    : null;

  if (!offer) {
    return Response.json({ error: "Offer not found" }, { status: 404, headers });
  }

  const changes = Array.isArray(body?.changes) ? body.changes : [];
  const price = Number(body?.price || 0);
  const discounted =
    price > 0 ? price * (1 - (offer.discountPercent || 0) / 100) : 0;

  await db.upsellOffer.update({
    where: { id: offer.id },
    data: {
      conversions: { increment: 1 },
      revenue: { increment: Math.round(discounted * 100) / 100 },
    },
  });

  const payload = {
    iss: apiKey,
    dest: body?.shop || offer.shop,
    iat: Math.floor(Date.now() / 1000),
    jti: crypto.randomUUID(),
    sub: body?.referenceId,
    changes,
  };

  const token = signJwtHS256(payload, secret);
  return Response.json({ token }, { headers });
};
