import { useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { requireAppContext } from "../auth.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await requireAppContext(request);

  const settings = session
    ? await db.shopSettings.findUnique({ where: { shop: session.shop } })
    : null;

  return {
    settings: settings || {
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
    },
  };
};

export const action = async ({ request }) => {
  const { session } = await requireAppContext(request);
  if (!session) {
    return { error: "Please connect your Shopify store first." };
  }
  const form = await request.formData();

  const widgetHeading = String(form.get("widgetHeading") || "").trim() || "You may also like";
  const cartHeading = String(form.get("cartHeading") || "").trim() || "Complete your order";
  const enableProductUpsell = form.get("enableProductUpsell") === "true";
  const enableCartUpsell = form.get("enableCartUpsell") === "true";
  const enablePostPurchase = form.get("enablePostPurchase") === "true";
  const enableThankYouSurvey = form.get("enableThankYouSurvey") === "true";
  const surveyQuestion =
    String(form.get("surveyQuestion") || "").trim() || "How did you hear about us?";
  const accentColor = String(form.get("accentColor") || "#008060").trim();
  const badgeColor = String(form.get("badgeColor") || "#d72c0d").trim();
  const rawMax = Number(form.get("maxOffersToShow") || 1);
  const maxOffersToShow = Number.isFinite(rawMax)
    ? Math.max(1, Math.min(5, Math.round(rawMax)))
    : 1;

  const data = {
    widgetHeading,
    cartHeading,
    enableProductUpsell,
    enableCartUpsell,
    enablePostPurchase,
    enableThankYouSurvey,
    surveyQuestion,
    accentColor,
    badgeColor,
    maxOffersToShow,
  };

  await db.shopSettings.upsert({
    where: { shop: session.shop },
    create: { shop: session.shop, ...data },
    update: data,
  });

  return { success: true };
};

export default function Settings() {
  const { settings } = useLoaderData();
  const fetcher = useFetcher();

  const [widgetHeading, setWidgetHeading] = useState(settings.widgetHeading);
  const [cartHeading, setCartHeading] = useState(settings.cartHeading);
  const [enableProductUpsell, setEnableProductUpsell] = useState(settings.enableProductUpsell);
  const [enableCartUpsell, setEnableCartUpsell] = useState(settings.enableCartUpsell);
  const [enablePostPurchase, setEnablePostPurchase] = useState(settings.enablePostPurchase);
  const [enableThankYouSurvey, setEnableThankYouSurvey] = useState(settings.enableThankYouSurvey);
  const [surveyQuestion, setSurveyQuestion] = useState(settings.surveyQuestion);
  const [accentColor, setAccentColor] = useState(settings.accentColor);
  const [badgeColor, setBadgeColor] = useState(settings.badgeColor);
  const [maxOffersToShow, setMaxOffersToShow] = useState(String(settings.maxOffersToShow));

  const isSaving = fetcher.state !== "idle";

  const handleSave = () => {
    fetcher.submit(
      {
        widgetHeading,
        cartHeading,
        enableProductUpsell: enableProductUpsell ? "true" : "false",
        enableCartUpsell: enableCartUpsell ? "true" : "false",
        enablePostPurchase: enablePostPurchase ? "true" : "false",
        enableThankYouSurvey: enableThankYouSurvey ? "true" : "false",
        surveyQuestion,
        accentColor,
        badgeColor,
        maxOffersToShow,
      },
      { method: "POST" },
    );
  };

  return (
    <s-page heading="Upsell Settings">
      <s-section heading="Storefront Display & Styling">
        <s-paragraph>
          Control upsell blocks, post-purchase flows, survey questions, and branding colors.
        </s-paragraph>

        {fetcher.data?.success && (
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
            Settings saved.
          </div>
        )}

        <s-stack gap="base">
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={enableProductUpsell}
              onChange={(e) => setEnableProductUpsell(e.target.checked)}
            />
            <span>Enable Product Page Upsell</span>
          </label>

          <s-text-field
            label="Product Upsell Heading"
            value={widgetHeading}
            onInput={(e) => setWidgetHeading(e.currentTarget.value)}
          />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={enableCartUpsell}
              onChange={(e) => setEnableCartUpsell(e.target.checked)}
            />
            <span>Enable Cart Page Upsell</span>
          </label>

          <s-text-field
            label="Cart Upsell Heading"
            value={cartHeading}
            onInput={(e) => setCartHeading(e.currentTarget.value)}
          />

          <s-text-field
            label="Max Offers to Show in Cart (1-5)"
            type="number"
            min="1"
            max="5"
            value={maxOffersToShow}
            onInput={(e) => setMaxOffersToShow(e.currentTarget.value)}
          />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={enablePostPurchase}
              onChange={(e) => setEnablePostPurchase(e.target.checked)}
            />
            <span>Enable Post-Purchase Upsell API</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={enableThankYouSurvey}
              onChange={(e) => setEnableThankYouSurvey(e.target.checked)}
            />
            <span>Enable Post-Purchase Survey</span>
          </label>

          <s-text-field
            label="Survey Question"
            value={surveyQuestion}
            onInput={(e) => setSurveyQuestion(e.currentTarget.value)}
          />

          <s-grid gridTemplateColumns="repeat(2, 1fr)" gap="small-200">
            <s-grid-item>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                <span>Button Color</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                />
              </label>
            </s-grid-item>
            <s-grid-item>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                <span>Discount Badge Color</span>
                <input
                  type="color"
                  value={badgeColor}
                  onChange={(e) => setBadgeColor(e.target.value)}
                />
              </label>
            </s-grid-item>
          </s-grid>

          <s-button
            variant="primary"
            loading={isSaving ? true : undefined}
            onClick={handleSave}
          >
            Save Settings
          </s-button>
        </s-stack>
      </s-section>
    </s-page>
  );
}
