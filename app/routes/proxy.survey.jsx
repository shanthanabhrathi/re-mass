import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  await authenticate.public.appProxy(request);
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  if (!shop) {
    return Response.json({ enabled: false, question: "" });
  }

  const settings = await db.shopSettings.findUnique({ where: { shop } });
  return Response.json({
    enabled: settings ? settings.enableThankYouSurvey : true,
    question: settings?.surveyQuestion || "How did you hear about us?",
  });
};

export const action = async ({ request }) => {
  await authenticate.public.appProxy(request);
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  if (!shop) {
    return Response.json({ ok: false }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const answer = String(body.answer || "").trim();
  const question = String(body.question || "How did you hear about us?").trim();
  const orderId = String(body.orderId || "").trim();

  if (!answer) {
    return Response.json({ ok: false, error: "Answer required" }, { status: 400 });
  }

  await db.postPurchaseSurvey.create({
    data: { shop, orderId, question, answer },
  });

  return Response.json({ ok: true });
};
