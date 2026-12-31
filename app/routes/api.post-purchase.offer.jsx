import db from "../db.server";
import { unauthenticated } from "../shopify.server";
import { corsHeaders, verifyJwtHS256 } from "../post-purchase.server";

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
  const decoded = verifyJwtHS256(body?.token, secret);

  if (!decoded) {
    return Response.json({ error: "Invalid token" }, { status: 401, headers });
  }

  const shop = body?.shop || decoded?.input_data?.shop?.domain;
  if (!shop) {
    return Response.json({ offer: null }, { headers });
  }

  const settings = await db.shopSettings.findUnique({ where: { shop } });
  if (settings && !settings.enablePostPurchase) {
    return Response.json({ offer: null }, { headers });
  }

  const purchasedIds = (body?.purchasedProductIds || [])
    .map((id) => String(id).trim())
    .filter(Boolean)
    .map((id) => (id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`));

  let offer = null;
  if (purchasedIds.length > 0) {
    offer = await db.upsellOffer.findFirst({
      where: {
        shop,
        isActive: true,
        mainProductId: { in: purchasedIds },
        recommendedProductId: { notIn: purchasedIds },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  if (!offer) {
    offer = await db.upsellOffer.findFirst({
      where: {
        shop,
        isActive: true,
        ...(purchasedIds.length > 0
          ? { recommendedProductId: { notIn: purchasedIds } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  if (!offer) {
    return Response.json({ offer: null }, { headers });
  }

  try {
    const { admin } = await unauthenticated.admin(shop);
    const res = await admin.graphql(
      `query getProduct($id: ID!) {
        product(id: $id) {
          id
          title
          description
          featuredImage { url altText }
          variants(first: 1) {
            nodes {
              id
              price
            }
          }
        }
      }`,
      { variables: { id: offer.recommendedProductId } },
    );
    const json = await res.json();
    const product = json.data?.product;
    const firstVariant = product?.variants?.nodes?.[0];

    if (!product || !firstVariant) {
      return Response.json({ offer: null }, { headers });
    }

    await db.upsellOffer.update({
      where: { id: offer.id },
      data: { views: { increment: 1 } },
    });

    const numericVariantId = Number(String(firstVariant.id).split("/").pop());

    return Response.json(
      {
        offer: {
          id: offer.id,
          title: offer.title,
          discountPercent: offer.discountPercent,
          productTitle: product.title,
          description: product.description,
          imageUrl: product.featuredImage?.url || "",
          variantId: numericVariantId,
          originalPrice: Number(firstVariant.price),
        },
      },
      { headers },
    );
  } catch (err) {
    console.warn("Post-purchase product fetch error:", err);
    return Response.json({ offer: null }, { headers });
  }
};
