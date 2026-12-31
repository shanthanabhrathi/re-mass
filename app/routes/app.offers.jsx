import { useEffect } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { requireAppContext } from "../auth.server";
import { deleteOfferDiscount } from "../discount.server";
import db from "../db.server";

// Get all offers of this store
export const loader = async ({ request }) => {
  const { session } = await requireAppContext(request);
  if (!session) {
    return { offers: [] };
  }
  const offers = await db.upsellOffer.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
  });
  return { offers };
};

// Delete one offer
export const action = async ({ request }) => {
  const { admin, session } = await requireAppContext(request);
  if (!admin || !session) {
    return { error: "Please connect your Shopify store first." };
  }
  const form = await request.formData();
  const id = Number(form.get("id"));

  if (!Number.isInteger(id) || id <= 0) {
    return { error: "Invalid offer ID." };
  }

  const existing = await db.upsellOffer.findFirst({
    where: { id, shop: session.shop },
  });
  if (existing?.shopifyDiscountId) {
    await deleteOfferDiscount(admin, existing.shopifyDiscountId);
  }

  await db.upsellOffer.deleteMany({
    where: { id, shop: session.shop },
  });
  return { deleted: true };
};

export default function Offers() {
  const { offers } = useLoaderData();
  const fetcher = useFetcher();

  const handleDelete = (id) => {
    fetcher.submit({ id: String(id) }, { method: "POST" });
  };

  useEffect(() => {
    // No-op: fetcher revalidates loader data automatically
  }, [fetcher.data]);

  return (
    <s-page heading="Upsell Offers">
      <s-button slot="primary-action" variant="primary" href="/app/upsell">
        Create offer
      </s-button>

      {fetcher.data?.deleted && (
        <div
          style={{
            padding: "10px 12px",
            marginBottom: "12px",
            borderRadius: "8px",
            background: "#f1f8f5",
            border: "1px solid #aee9d1",
            color: "#007f5f",
            fontSize: "14px",
          }}
        >
          Offer deleted.
        </div>
      )}

      {offers.length === 0 ? (
        <s-section>
          <s-paragraph>No offers yet. Create your first offer.</s-paragraph>
        </s-section>
      ) : (
        offers.map((offer) => (
          <s-section key={offer.id} heading={offer.title}>
            <s-stack gap="small-200">
              <s-paragraph>Main product: {offer.mainProductTitle}</s-paragraph>
              <s-paragraph>
                Recommended product: {offer.recommendedProductTitle}
              </s-paragraph>
              <s-paragraph>
                Discount: {offer.discountPercent || 0}% · Status:{" "}
                {offer.isActive ? "Active" : "Paused"}
              </s-paragraph>
              <s-stack direction="inline" gap="small-200">
                <s-button href={`/app/upsell?id=${offer.id}`}>Edit</s-button>
                <s-button
                  tone="critical"
                  onClick={() => handleDelete(offer.id)}
                >
                  Delete
                </s-button>
              </s-stack>
            </s-stack>
          </s-section>
        ))
      )}
    </s-page>
  );
}
