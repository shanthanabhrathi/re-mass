import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received compliance webhook ${topic} for ${shop}`);

  if (topic === "SHOP_REDACT" || topic === "shop/redact") {
    await Promise.all([
      db.upsellOffer.deleteMany({ where: { shop } }),
      db.shopSettings.deleteMany({ where: { shop } }),
      db.orderAttribution.deleteMany({ where: { shop } }),
      db.postPurchaseSurvey.deleteMany({ where: { shop } }),
      db.session.deleteMany({ where: { shop } }),
    ]);
  }

  return new Response(null, { status: 200 });
};
