import { useState, useEffect } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { requireAppContext } from "../auth.server";
import { deleteOfferDiscount, syncOfferDiscount } from "../discount.server";
import { validateCartTriggers } from "../upsell-validation";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { admin, session } = await requireAppContext(request);
  if (!admin || !session) {
    return {
      products: [],
      offers: [],
      initialEditOffer: null,
      shopConnected: false,
    };
  }

  const url = new URL(request.url);
  const editIdParam = Number(url.searchParams.get("id"));

  const [productsResponse, offers] = await Promise.all([
    admin.graphql(`
      query {
        products(first: 250) {
          nodes {
            id
            title
            handle
          }
        }
      }
    `),
    db.upsellOffer.findMany({
      where: { shop: session.shop },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const result = await productsResponse.json();
  const initialEditOffer =
    Number.isInteger(editIdParam) && editIdParam > 0
      ? offers.find((o) => o.id === editIdParam) || null
      : null;

  return {
    products: result.data.products.nodes,
    offers,
    initialEditOffer,
    shopConnected: true,
  };
};

export const action = async ({ request }) => {
  const { admin, session } = await requireAppContext(request);
  if (!admin || !session) {
    return { error: "Please connect your Shopify store first." };
  }
  const form = await request.formData();
  const intent = String(form.get("intent") || "create");

  if (intent === "delete") {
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
    return { success: true, message: "Offer deleted." };
  }

  if (intent === "toggle") {
    const id = Number(form.get("id"));
    const isActive = form.get("isActive") === "true";
    if (!Number.isInteger(id) || id <= 0) {
      return { error: "Invalid offer ID." };
    }
    await db.upsellOffer.updateMany({
      where: { id, shop: session.shop },
      data: { isActive: !isActive },
    });
    const updated = await db.upsellOffer.findFirst({
      where: { id, shop: session.shop },
    });
    if (updated) {
      await syncOfferDiscount(admin, updated);
    }
    return {
      success: true,
      message: isActive ? "Offer paused." : "Offer activated.",
    };
  }

  const title = String(form.get("title") || "").trim();
  const mainProductId = String(form.get("mainProductId") || "").trim();
  const mainProductTitle = String(form.get("mainProductTitle") || "").trim();
  const recommendedProductId = String(form.get("recommendedProductId") || "").trim();
  const recommendedProductTitle = String(form.get("recommendedProductTitle") || "").trim();
  const recommendedProductHandle = String(form.get("recommendedProductHandle") || "").trim();
  const discountRaw = Number(form.get("discountPercent") || 0);
  const discountPercent = Number.isFinite(discountRaw)
    ? Math.max(0, Math.min(90, Math.round(discountRaw)))
    : 0;
  const showInCart = form.get("showInCart") === "true";

  const triggerCheck = validateCartTriggers({
    minCartValue: form.get("minCartValue"),
    maxCartValue: form.get("maxCartValue"),
    minCartQty: form.get("minCartQty"),
  });

  if (!triggerCheck.valid) {
    return {
      error: triggerCheck.error,
      fieldErrors: triggerCheck.fieldErrors,
    };
  }

  const { minCartValue, maxCartValue, minCartQty } = triggerCheck.values;

  const rawNext = Number(form.get("nextOfferId") || 0);
  const rawDownsell = Number(form.get("downsellOfferId") || 0);
  const abGroup = form.get("abGroup") === "B" ? "B" : "A";

  if (!title || !mainProductId || !recommendedProductId) {
    return { error: "Please fill in the offer title and select both products." };
  }

  if (intent === "update") {
    const id = Number(form.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return { error: "Invalid offer ID." };
    }
    const nextOfferId = Number.isInteger(rawNext) && rawNext > 0 && rawNext !== id ? rawNext : null;
    const downsellOfferId = Number.isInteger(rawDownsell) && rawDownsell > 0 && rawDownsell !== id ? rawDownsell : null;

    await db.upsellOffer.updateMany({
      where: { id, shop: session.shop },
      data: {
        title,
        mainProductId,
        mainProductTitle,
        recommendedProductId,
        recommendedProductTitle,
        recommendedProductHandle,
        discountPercent,
        showInCart,
        minCartValue,
        maxCartValue,
        minCartQty,
        nextOfferId,
        downsellOfferId,
        abGroup,
      },
    });
    const updated = await db.upsellOffer.findFirst({
      where: { id, shop: session.shop },
    });
    const sync = updated ? await syncOfferDiscount(admin, updated) : { warning: null };
    return {
      success: true,
      message: sync.warning || "Offer updated.",
    };
  }

  const nextOfferId = Number.isInteger(rawNext) && rawNext > 0 ? rawNext : null;
  const downsellOfferId = Number.isInteger(rawDownsell) && rawDownsell > 0 ? rawDownsell : null;

  const created = await db.upsellOffer.create({
    data: {
      shop: session.shop,
      title,
      mainProductId,
      mainProductTitle,
      recommendedProductId,
      recommendedProductTitle,
      recommendedProductHandle,
      discountPercent,
      showInCart,
      minCartValue,
      maxCartValue,
      minCartQty,
      nextOfferId,
      downsellOfferId,
      abGroup,
    },
  });

  const sync = await syncOfferDiscount(admin, created);

  return {
    success: true,
    message: sync.warning || "Offer created.",
  };
};

const selectStyle = {
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1px solid #8c9196",
  fontSize: "14px",
  background: "#fff",
};

export default function Upsell() {
  const { products, offers, initialEditOffer, shopConnected } = useLoaderData();
  const fetcher = useFetcher();
  const [editingId, setEditingId] = useState(initialEditOffer?.id ?? null);
  const [offerTitle, setOfferTitle] = useState(initialEditOffer?.title ?? "");
  const [mainProductId, setMainProductId] = useState(initialEditOffer?.mainProductId ?? "");
  const [recommendedProductId, setRecommendedProductId] = useState(
    initialEditOffer?.recommendedProductId ?? "",
  );
  const [discountPercent, setDiscountPercent] = useState(
    String(initialEditOffer?.discountPercent ?? 0),
  );
  const [showInCart, setShowInCart] = useState(
    initialEditOffer ? Boolean(initialEditOffer.showInCart) : true,
  );
  const [minCartValue, setMinCartValue] = useState(
    String(initialEditOffer?.minCartValue ?? 0),
  );
  const [maxCartValue, setMaxCartValue] = useState(
    String(initialEditOffer?.maxCartValue ?? 0),
  );
  const [minCartQty, setMinCartQty] = useState(
    String(initialEditOffer?.minCartQty ?? 1),
  );
  const [nextOfferId, setNextOfferId] = useState(
    initialEditOffer?.nextOfferId ? String(initialEditOffer.nextOfferId) : "",
  );
  const [downsellOfferId, setDownsellOfferId] = useState(
    initialEditOffer?.downsellOfferId ? String(initialEditOffer.downsellOfferId) : "",
  );
  const [abGroup, setAbGroup] = useState(initialEditOffer?.abGroup || "A");
  const [clientError, setClientError] = useState("");
  const [clientFieldErrors, setClientFieldErrors] = useState({});

  const isSaving = fetcher.state !== "idle";

  const resetForm = () => {
    setEditingId(null);
    setOfferTitle("");
    setMainProductId("");
    setRecommendedProductId("");
    setDiscountPercent("0");
    setShowInCart(true);
    setMinCartValue("0");
    setMaxCartValue("0");
    setMinCartQty("1");
    setNextOfferId("");
    setDownsellOfferId("");
    setAbGroup("A");
    setClientError("");
    setClientFieldErrors({});
  };

  const startEdit = (offer) => {
    setEditingId(offer.id);
    setOfferTitle(offer.title);
    setMainProductId(offer.mainProductId);
    setRecommendedProductId(offer.recommendedProductId);
    setDiscountPercent(String(offer.discountPercent ?? 0));
    setShowInCart(Boolean(offer.showInCart));
    setMinCartValue(String(offer.minCartValue ?? 0));
    setMaxCartValue(String(offer.maxCartValue ?? 0));
    setMinCartQty(String(offer.minCartQty ?? 0));
    setNextOfferId(offer.nextOfferId ? String(offer.nextOfferId) : "");
    setDownsellOfferId(offer.downsellOfferId ? String(offer.downsellOfferId) : "");
    setAbGroup(offer.abGroup || "A");
    setClientError("");
    setClientFieldErrors({});
  };

  const handleSubmit = () => {
    const mainProduct = products.find((p) => p.id === mainProductId);
    const recommendedProduct = products.find((p) => p.id === recommendedProductId);

    if (!offerTitle.trim() || !mainProduct || !recommendedProduct) {
      setClientError("Please enter an offer title and select both products.");
      setClientFieldErrors({});
      return;
    }

    const triggerCheck = validateCartTriggers({
      minCartValue,
      maxCartValue,
      minCartQty,
    });

    if (!triggerCheck.valid) {
      setClientError(triggerCheck.error);
      setClientFieldErrors(triggerCheck.fieldErrors);
      return;
    }

    setClientError("");
    setClientFieldErrors({});
    fetcher.submit(
      {
        intent: editingId ? "update" : "create",
        ...(editingId ? { id: String(editingId) } : {}),
        title: offerTitle.trim(),
        mainProductId: mainProduct.id,
        mainProductTitle: mainProduct.title,
        recommendedProductId: recommendedProduct.id,
        recommendedProductTitle: recommendedProduct.title,
        recommendedProductHandle: recommendedProduct.handle || "",
        discountPercent: String(discountPercent || "0"),
        showInCart: showInCart ? "true" : "false",
        minCartValue: String(minCartValue || "0"),
        maxCartValue: String(maxCartValue || "0"),
        minCartQty: String(minCartQty || "0"),
        nextOfferId,
        downsellOfferId,
        abGroup,
      },
      { method: "POST" },
    );
  };

  const handleDelete = (id) => {
    if (editingId === id) {
      resetForm();
    }
    fetcher.submit(
      { intent: "delete", id: String(id) },
      { method: "POST" },
    );
  };

  const handleToggle = (offer) => {
    fetcher.submit(
      {
        intent: "toggle",
        id: String(offer.id),
        isActive: offer.isActive ? "true" : "false",
      },
      { method: "POST" },
    );
  };

  useEffect(() => {
    if (fetcher.data?.success) {
      resetForm();
    }
  }, [fetcher.data]);

  const errorMessage = clientError || fetcher.data?.error;
  const fieldErrors =
    Object.keys(clientFieldErrors).length > 0
      ? clientFieldErrors
      : fetcher.data?.fieldErrors || {};

  return (
    <s-page heading={editingId ? "Edit Upsell Offer" : "Upsell Offers"}>
      {!shopConnected && (
        <s-section heading="Connect Your Shopify Store">
          <s-paragraph>
            No Shopify store is connected yet. Enter your store domain to connect and load products.
          </s-paragraph>
          <form
            method="get"
            action="/auth/login"
            style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}
          >
            <input
              type="text"
              name="shop"
              required
              placeholder="your-store.myshopify.com"
              style={{
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid #8c9196",
                fontSize: "14px",
                minWidth: "240px",
              }}
            />
            <button
              type="submit"
              style={{
                padding: "10px 16px",
                borderRadius: "8px",
                border: "none",
                background: "#008060",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Connect Store
            </button>
          </form>
        </s-section>
      )}
      <s-section heading={editingId ? "Edit Offer" : "Create Offer"}>
        <s-paragraph>
          Create or update product and cart upsell recommendations with optional discounts.
        </s-paragraph>

        {errorMessage && (
          <div
            style={{
              padding: "10px 12px",
              marginBottom: "12px",
              borderRadius: "8px",
              background: "#fff4f4",
              border: "1px solid #fed3d1",
              color: "#d72c0d",
              fontSize: "14px",
            }}
          >
            {errorMessage}
          </div>
        )}

        {fetcher.data?.success && !errorMessage && (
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
            {fetcher.data.message || "Offer saved."}
          </div>
        )}

        <s-stack gap="base">
          <s-text-field
            label="Offer Title"
            value={offerTitle}
            onInput={(e) => setOfferTitle(e.currentTarget.value)}
            placeholder="Example: Shirt + Trouser Offer"
          />

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
            <span>Main Product</span>
            <select
              value={mainProductId}
              onChange={(e) => setMainProductId(e.target.value)}
              style={selectStyle}
            >
              <option value="">Select main product...</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.title}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
            <span>Recommended Product</span>
            <select
              value={recommendedProductId}
              onChange={(e) => setRecommendedProductId(e.target.value)}
              style={selectStyle}
            >
              <option value="">Select recommended product...</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.title}
                </option>
              ))}
            </select>
          </label>

          <s-text-field
            label="Discount (%)"
            type="number"
            min="0"
            max="90"
            value={discountPercent}
            onInput={(e) => setDiscountPercent(e.currentTarget.value)}
            placeholder="0"
          />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={showInCart}
              onChange={(e) => setShowInCart(e.target.checked)}
            />
            <span>Show this offer in Cart Upsell</span>
          </label>

          <s-grid gridTemplateColumns="repeat(3, 1fr)" gap="small-200">
            <s-grid-item>
              <s-text-field
                label="Min Cart Value ($)"
                type="number"
                min="0"
                step="0.01"
                value={minCartValue}
                onInput={(e) => setMinCartValue(e.currentTarget.value)}
                error={fieldErrors.minCartValue}
                placeholder="0"
              />
            </s-grid-item>
            <s-grid-item>
              <s-text-field
                label="Max Cart Value ($)"
                type="number"
                min="0"
                step="0.01"
                value={maxCartValue}
                onInput={(e) => setMaxCartValue(e.currentTarget.value)}
                error={fieldErrors.maxCartValue}
                placeholder="0 = no limit"
              />
            </s-grid-item>
            <s-grid-item>
              <s-text-field
                label="Min Cart Qty"
                type="number"
                min="1"
                step="1"
                value={minCartQty}
                onInput={(e) => setMinCartQty(e.currentTarget.value)}
                error={fieldErrors.minCartQty}
                placeholder="1"
              />
            </s-grid-item>
          </s-grid>

          <s-grid gridTemplateColumns="repeat(2, 1fr)" gap="small-200">
            <s-grid-item>
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
                <span>On Accept → Next Upsell</span>
                <select
                  value={nextOfferId}
                  onChange={(e) => setNextOfferId(e.target.value)}
                  style={selectStyle}
                >
                  <option value="">None (end funnel)</option>
                  {offers
                    .filter((o) => o.id !== editingId)
                    .map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.title}
                      </option>
                    ))}
                </select>
              </label>
            </s-grid-item>
            <s-grid-item>
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
                <span>On Decline → Downsell</span>
                <select
                  value={downsellOfferId}
                  onChange={(e) => setDownsellOfferId(e.target.value)}
                  style={selectStyle}
                >
                  <option value="">None</option>
                  {offers
                    .filter((o) => o.id !== editingId)
                    .map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.title}
                      </option>
                    ))}
                </select>
              </label>
            </s-grid-item>
          </s-grid>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
            <span>A/B Split Test Group</span>
            <select
              value={abGroup}
              onChange={(e) => setAbGroup(e.target.value)}
              style={selectStyle}
            >
              <option value="A">Group A (Control)</option>
              <option value="B">Group B (Variant)</option>
            </select>
          </label>

          <s-stack direction="inline" gap="small-200">
            <s-button
              variant="primary"
              loading={isSaving ? true : undefined}
              onClick={handleSubmit}
            >
              {editingId ? "Save Changes" : "Create Offer"}
            </s-button>
            {editingId && (
              <s-button onClick={resetForm}>Cancel Edit</s-button>
            )}
          </s-stack>
        </s-stack>
      </s-section>

      <s-section heading={`All Upsell Offers (${offers.length})`}>
        {offers.length === 0 ? (
          <s-paragraph>No offers created yet.</s-paragraph>
        ) : (
          <s-stack gap="small-200">
            {offers.map((offer) => (
              <s-box
                key={offer.id}
                padding="base"
                borderWidth="base"
                borderRadius="base"
              >
                <s-stack
                  direction="inline"
                  gap="base"
                  alignItems="center"
                  justifyContent="space-between"
                >
                  <div>
                    <s-heading>
                      [{offer.abGroup || "A"}] {offer.title}{" "}
                      {offer.discountPercent > 0 ? `(${offer.discountPercent}% OFF)` : ""}
                    </s-heading>
                    <s-text color="subdued">
                      {offer.mainProductTitle} → {offer.recommendedProductTitle}
                    </s-text>
                    <div style={{ fontSize: "12px", color: "#6d7175", marginTop: "4px" }}>
                      Status: {offer.isActive ? "Active" : "Paused"} ·{" "}
                      Cart: {offer.showInCart ? "Enabled" : "Off"} ·{" "}
                      Views: {offer.views} · Conversions: {offer.conversions}
                      {(offer.minCartValue > 0 || offer.maxCartValue > 0 || offer.minCartQty > 0) && (
                        <>
                          {" "}· Triggers:{" "}
                          {offer.minCartValue > 0 ? `Min $${offer.minCartValue} ` : ""}
                          {offer.maxCartValue > 0 ? `Max $${offer.maxCartValue} ` : ""}
                          {offer.minCartQty > 0 ? `Min Qty ${offer.minCartQty}` : ""}
                        </>
                      )}
                      {(offer.nextOfferId || offer.downsellOfferId) && (
                        <>
                          {" "}· Funnel:{" "}
                          {offer.nextOfferId ? `Accept→#${offer.nextOfferId} ` : ""}
                          {offer.downsellOfferId ? `Decline→#${offer.downsellOfferId}` : ""}
                        </>
                      )}
                    </div>
                  </div>
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", fontWeight: 500 }}>
            <span>A/B Split Test Group</span>
            <select
              value={abGroup}
              onChange={(e) => setAbGroup(e.target.value)}
              style={selectStyle}
            >
              <option value="A">Group A (Control)</option>
              <option value="B">Group B (Variant)</option>
            </select>
          </label>

          <s-stack direction="inline" gap="small-200">
                    <s-button onClick={() => handleToggle(offer)}>
                      {offer.isActive ? "Pause" : "Activate"}
                    </s-button>
                    <s-button onClick={() => startEdit(offer)}>Edit</s-button>
                    <s-button tone="critical" onClick={() => handleDelete(offer.id)}>
                      Delete
                    </s-button>
                  </s-stack>
                </s-stack>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
