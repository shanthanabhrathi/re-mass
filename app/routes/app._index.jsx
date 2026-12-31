import { boundary } from "@shopify/shopify-app-react-router/server";
import { Form, useLoaderData, useOutletContext } from "react-router";
import { requireAppContext } from "../auth.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await requireAppContext(request);
  if (!session) {
    return {
      offers: [],
      stats: {
        activeOffers: 0,
        totalOffers: 0,
        totalViews: 0,
        totalConversions: 0,
        upsellRevenue: "0.00",
        conversionRate: "0",
      },
    };
  }

  const allOffers = await db.upsellOffer.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
  });

  const activeOffers = allOffers.filter((o) => o.isActive).length;
  const totalViews = allOffers.reduce((sum, o) => sum + (o.views || 0), 0);
  const totalConversions = allOffers.reduce((sum, o) => sum + (o.conversions || 0), 0);
  const upsellRevenue = allOffers.reduce((sum, o) => sum + (o.revenue || 0), 0);
  const conversionRate =
    totalViews > 0 ? ((totalConversions / totalViews) * 100).toFixed(1) : "0";

  return {
    offers: allOffers.slice(0, 5),
    stats: {
      activeOffers,
      totalOffers: allOffers.length,
      totalViews,
      totalConversions,
      upsellRevenue: upsellRevenue.toFixed(2),
      conversionRate,
    },
  };
};

export default function Index() {
  const { offers, stats } = useLoaderData();
  const { user } = useOutletContext() || {};

  return (
    <s-page heading="Re-Mass Upsell Dashboard">
      {user && (
        <s-section>
          <s-stack direction="inline" gap="base" alignItems="center" justifyContent="space-between">
            <s-text color="subdued">Signed in as {user.email}</s-text>
            <Form method="post" action="/logout" reloadDocument>
              <s-button type="submit">Log out</s-button>
            </Form>
          </s-stack>
        </s-section>
      )}

      <s-section heading="Overview">
        <s-grid gridTemplateColumns="repeat(4, 1fr)" gap="base">
          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Upsell Revenue</s-text>
              <s-heading>${stats.upsellRevenue}</s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Active Offers</s-text>
              <s-heading>
                {stats.activeOffers} / {stats.totalOffers}
              </s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Offer Views</s-text>
              <s-heading>{stats.totalViews}</s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Conversion Rate</s-text>
              <s-heading>{stats.conversionRate}%</s-heading>
            </s-box>
          </s-grid-item>
        </s-grid>
      </s-section>

      <s-section heading="Quick Actions">
        <s-stack direction="inline" gap="small-200">
          <s-button variant="primary" href="/app/upsell">
            Manage Upsell Offers
          </s-button>
          <s-button href="/app/settings">Settings</s-button>
        </s-stack>
      </s-section>

      <s-section heading="Upsell Performance">
        {offers.length === 0 ? (
          <s-box padding="large" borderWidth="base" borderRadius="base">
            <s-heading>No analytics available yet</s-heading>
            <s-text color="subdued">
              Create your first upsell offer to start tracking views, clicks, and conversions.
            </s-text>
          </s-box>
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
                      {offer.title}
                      {offer.discountPercent > 0 ? ` (${offer.discountPercent}% OFF)` : ""}
                    </s-heading>
                    <s-text color="subdued">
                      {offer.mainProductTitle} → {offer.recommendedProductTitle}
                    </s-text>
                  </div>
                  <s-text color="subdued">
                    Views: {offer.views} · Clicks: {offer.clicks} · Added: {offer.conversions} · Revenue: $
                    {(offer.revenue || 0).toFixed(2)}
                  </s-text>
                </s-stack>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
