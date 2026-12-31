import { Link, useLoaderData } from "react-router";
import { requireAppContext } from "../auth.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await requireAppContext(request);
  const url = new URL(request.url);
  const range = url.searchParams.get("range") || "all";

  if (!session) {
    return {
      range,
      offers: [],
      orders: [],
      surveys: [],
      abStats: [
        { group: "A", count: 0, views: 0, conversions: 0, rate: "0.0", revenue: "0.00" },
        { group: "B", count: 0, views: 0, conversions: 0, rate: "0.0", revenue: "0.00" },
      ],
      summary: {
        totalViews: 0,
        totalClicks: 0,
        totalConversions: 0,
        estimatedRevenue: "0.00",
        verifiedOrderRevenue: "0.00",
        verifiedOrderCount: 0,
        ctr: "0.0",
        conversionRate: "0.0",
      },
    };
  }

  let since = null;
  if (range === "7d") {
    since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === "30d") {
    since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }

  const [offers, orders, surveys] = await Promise.all([
    db.upsellOffer.findMany({
      where: {
        shop: session.shop,
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      orderBy: { revenue: "desc" },
    }),
    db.orderAttribution.findMany({
      where: {
        shop: session.shop,
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.postPurchaseSurvey.findMany({
      where: {
        shop: session.shop,
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const totalViews = offers.reduce((s, o) => s + (o.views || 0), 0);
  const totalClicks = offers.reduce((s, o) => s + (o.clicks || 0), 0);
  const totalConversions = offers.reduce((s, o) => s + (o.conversions || 0), 0);
  const estimatedRevenue = offers.reduce((s, o) => s + (o.revenue || 0), 0);
  const verifiedOrderRevenue = orders.reduce((s, o) => s + (o.upsellRevenue || 0), 0);

  const ctr = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : "0.0";
  const conversionRate =
    totalViews > 0 ? ((totalConversions / totalViews) * 100).toFixed(1) : "0.0";

  const abStats = ["A", "B"].map((group) => {
    const groupOffers = offers.filter((o) => (o.abGroup || "A") === group);
    const views = groupOffers.reduce((s, o) => s + (o.views || 0), 0);
    const conv = groupOffers.reduce((s, o) => s + (o.conversions || 0), 0);
    const rev = groupOffers.reduce((s, o) => s + (o.revenue || 0), 0);
    return {
      group,
      count: groupOffers.length,
      views,
      conversions: conv,
      rate: views > 0 ? ((conv / views) * 100).toFixed(1) : "0.0",
      revenue: rev.toFixed(2),
    };
  });

  return {
    range,
    offers,
    orders,
    surveys,
    abStats,
    summary: {
      totalViews,
      totalClicks,
      totalConversions,
      estimatedRevenue: estimatedRevenue.toFixed(2),
      verifiedOrderRevenue: verifiedOrderRevenue.toFixed(2),
      verifiedOrderCount: orders.length,
      ctr,
      conversionRate,
    },
  };
};

export default function Analytics() {
  const { range, offers, orders, surveys, abStats, summary } = useLoaderData();

  return (
    <s-page heading="Upsell Analytics">
      <s-section heading="Date Range">
        <s-stack direction="inline" gap="small-200">
          {[
            { id: "all", label: "All Time" },
            { id: "7d", label: "Last 7 Days" },
            { id: "30d", label: "Last 30 Days" },
          ].map((item) => (
            <Link
              key={item.id}
              to={`/app/analytics?range=${item.id}`}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
                background: range === item.id ? "#008060" : "#f1f2f3",
                color: range === item.id ? "#ffffff" : "#202223",
              }}
            >
              {item.label}
            </Link>
          ))}
        </s-stack>
      </s-section>

      <s-section heading="Performance Summary">
        <s-grid gridTemplateColumns="repeat(4, 1fr)" gap="base">
          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Cart / Widget Revenue</s-text>
              <s-heading>${summary.estimatedRevenue}</s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Verified Order Revenue</s-text>
              <s-heading>
                ${summary.verifiedOrderRevenue} ({summary.verifiedOrderCount})
              </s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Views / CTR</s-text>
              <s-heading>
                {summary.totalViews} ({summary.ctr}%)
              </s-heading>
            </s-box>
          </s-grid-item>

          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">Added / Conv. Rate</s-text>
              <s-heading>
                {summary.totalConversions} ({summary.conversionRate}%)
              </s-heading>
            </s-box>
          </s-grid-item>
        </s-grid>
      </s-section>

      <s-section heading="A/B Split Test Comparison">
        <s-grid gridTemplateColumns="repeat(2, 1fr)" gap="base">
          {abStats.map((g) => (
            <s-grid-item key={g.group}>
              <s-box padding="base" borderWidth="base" borderRadius="base">
                <s-heading>Group {g.group} ({g.count} offers)</s-heading>
                <s-text color="subdued">
                  Views: {g.views} · Added: {g.conversions} · Conv. Rate: {g.rate}% · Revenue: $
                  {g.revenue}
                </s-text>
              </s-box>
            </s-grid-item>
          ))}
        </s-grid>
      </s-section>

      <s-section heading="Offer Breakdown">
        {offers.length === 0 ? (
          <s-paragraph>No offers yet.</s-paragraph>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e1e3e5", textAlign: "left" }}>
                  <th style={{ padding: "10px 8px" }}>Offer</th>
                  <th style={{ padding: "10px 8px" }}>A/B</th>
                  <th style={{ padding: "10px 8px" }}>Status</th>
                  <th style={{ padding: "10px 8px" }}>Discount</th>
                  <th style={{ padding: "10px 8px" }}>Views</th>
                  <th style={{ padding: "10px 8px" }}>Clicks</th>
                  <th style={{ padding: "10px 8px" }}>Added</th>
                  <th style={{ padding: "10px 8px" }}>Conv. Rate</th>
                  <th style={{ padding: "10px 8px" }}>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => {
                  const rate =
                    offer.views > 0
                      ? ((offer.conversions / offer.views) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <tr key={offer.id} style={{ borderBottom: "1px solid #f1f2f3" }}>
                      <td style={{ padding: "10px 8px", fontWeight: 500 }}>
                        {offer.title}
                        <div style={{ fontSize: "12px", color: "#6d7175", fontWeight: 400 }}>
                          {offer.mainProductTitle} → {offer.recommendedProductTitle}
                        </div>
                      </td>
                      <td style={{ padding: "10px 8px" }}>{offer.abGroup || "A"}</td>
                      <td style={{ padding: "10px 8px" }}>
                        {offer.isActive ? "Active" : "Paused"}
                      </td>
                      <td style={{ padding: "10px 8px" }}>{offer.discountPercent || 0}%</td>
                      <td style={{ padding: "10px 8px" }}>{offer.views}</td>
                      <td style={{ padding: "10px 8px" }}>{offer.clicks}</td>
                      <td style={{ padding: "10px 8px" }}>{offer.conversions}</td>
                      <td style={{ padding: "10px 8px" }}>{rate}%</td>
                      <td style={{ padding: "10px 8px", fontWeight: 600 }}>
                        ${(offer.revenue || 0).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </s-section>

      <s-section heading="Verified Upsell Orders">
        {orders.length === 0 ? (
          <s-paragraph>No completed upsell orders recorded yet.</s-paragraph>
        ) : (
          <s-stack gap="small-200">
            {orders.map((order) => (
              <s-box key={order.id} padding="base" borderWidth="base" borderRadius="base">
                <s-text>
                  Order #{order.orderNumber || order.orderId} · Upsell Revenue: $
                  {order.upsellRevenue.toFixed(2)} · Order Total: ${order.totalPrice.toFixed(2)}
                </s-text>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>

      <s-section heading="Post-Purchase Survey Responses">
        {surveys.length === 0 ? (
          <s-paragraph>No survey responses yet.</s-paragraph>
        ) : (
          <s-stack gap="small-200">
            {surveys.map((s) => (
              <s-box key={s.id} padding="base" borderWidth="base" borderRadius="base">
                <s-text>
                  <strong>{s.answer}</strong> — {s.question}
                </s-text>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
