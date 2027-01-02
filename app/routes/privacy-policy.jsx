export default function PrivacyPolicy() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f6f6f7",
        padding: "40px 20px",
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: "#202223",
        lineHeight: 1.6,
      }}
    >
      <main
        style={{
          maxWidth: "800px",
          margin: "0 auto",
          background: "#ffffff",
          border: "1px solid #e1e3e5",
          borderRadius: "12px",
          padding: "36px",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
        }}
      >
        <h1 style={{ marginTop: 0, fontSize: "28px" }}>
          Privacy Policy — Re-Mass Upsell App
        </h1>
        <p style={{ color: "#6d7175", fontSize: "14px" }}>
          Effective Date: January 2, 2027
        </p>

        <p>
          Re-Mass Upsell (&ldquo;the App&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;) provides
          product, cart, and post-purchase upsell recommendations, discount
          management, surveys, and analytics for Shopify merchants. This Privacy
          Policy explains how we collect, use, and protect information when
          merchants install or use the App.
        </p>

        <h2 style={{ fontSize: "18px", marginTop: "24px" }}>
          1. Information We Collect
        </h2>
        <ul>
          <li>
            <strong>Merchant &amp; Store Information:</strong> Your Shopify store
            domain, access tokens required to fetch products and create upsell
            discounts, and account login email/name if you register for the
            standalone dashboard.
          </li>
          <li>
            <strong>Upsell &amp; Configuration Data:</strong> Offer titles,
            selected products, discount percentages, cart rules, display settings,
            and aggregated performance metrics (views, clicks, conversions, and
            upsell revenue).
          </li>
          <li>
            <strong>Order &amp; Survey Data:</strong> Order IDs, order totals,
            and attributed upsell revenue (when order webhooks are enabled), as
            well as voluntary post-purchase survey responses submitted by
            customers.
          </li>
        </ul>

        <h2 style={{ fontSize: "18px", marginTop: "24px" }}>
          2. How We Use Information
        </h2>
        <ul>
          <li>To display relevant upsell offers and apply configured discounts on your storefront.</li>
          <li>To calculate upsell conversion analytics and A/B test results in your dashboard.</li>
          <li>To maintain app security, authentication, and Shopify API integrations.</li>
        </ul>
        <p>
          We do <strong>not</strong> sell, rent, or trade merchant or customer
          data to third parties.
        </p>

        <h2 style={{ fontSize: "18px", marginTop: "24px" }}>
          3. Data Retention &amp; Deletion (GDPR / Privacy Compliance)
        </h2>
        <p>
          We retain store data only while the App is installed on your Shopify
          store. We support Shopify&apos;s mandatory compliance webhooks (
          <code>customers/data_request</code>, <code>customers/redact</code>, and{" "}
          <code>shop/redact</code>). When a store uninstalls the App or submits
          a shop redaction request, associated store sessions, offers, settings,
          order attributions, and survey records are deleted from our database.
        </p>

        <h2 style={{ fontSize: "18px", marginTop: "24px" }}>
          4. Data Security
        </h2>
        <p>
          All communications between Shopify, our servers, and our PostgreSQL
          database use HTTPS/TLS encryption, and user passwords are stored
          using salted cryptographic hashing.
        </p>

        <h2 style={{ fontSize: "18px", marginTop: "24px" }}>5. Contact Us</h2>
        <p>
          If you have any questions about this Privacy Policy or wish to request
          data access or deletion, please contact us at:{" "}
          <a href="mailto:shanthanabharathi532@gmail.com">
            shanthanabharathi532@gmail.com
          </a>
        </p>
      </main>
    </div>
  );
}
