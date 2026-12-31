import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, topic, payload } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  const orderId = String(payload?.id || "");
  if (!orderId) {
    return new Response(null, { status: 200 });
  }

  const lineItems = Array.isArray(payload?.line_items) ? payload.line_items : [];
  const offerIds = new Set();
  let upsellRevenue = 0;

  for (const item of lineItems) {
    const props = Array.isArray(item.properties) ? item.properties : [];
    const offerProp = props.find((p) => p.name === "_upsell_offer_id");
    if (offerProp?.value) {
      offerIds.add(String(offerProp.value));
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.price || 0);
      const discountAmt = Number(item.total_discount || 0);
      upsellRevenue += Math.max(0, unitPrice * qty - discountAmt);
    }
  }

  if (offerIds.size > 0) {
    await db.orderAttribution.upsert({
      where: { orderId },
      create: {
        shop,
        orderId,
        orderNumber: String(payload?.order_number || payload?.name || ""),
        totalPrice: Number(payload?.total_price || 0),
        upsellRevenue: Math.round(upsellRevenue * 100) / 100,
        offerIds: Array.from(offerIds).join(","),
      },
      update: {
        totalPrice: Number(payload?.total_price || 0),
        upsellRevenue: Math.round(upsellRevenue * 100) / 100,
        offerIds: Array.from(offerIds).join(","),
      },
    });
  }

  return new Response(null, { status: 200 });
};
