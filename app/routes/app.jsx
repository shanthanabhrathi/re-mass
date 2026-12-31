import { Link, Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { requireAppContext } from "../auth.server";

export const loader = async ({ request }) => {
  const { user } = await requireAppContext(request);

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "", user };
};

export default function App() {
  const { apiKey, user } = useLoaderData();

  return (
    <AppProvider apiKey={apiKey}>
      <nav
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 24px",
          background: "#ffffff",
          borderBottom: "1px solid #e1e3e5",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <Link to="/app" style={{ textDecoration: "none", color: "#202223", fontWeight: 600 }}>
            Home
          </Link>
          <Link to="/app/upsell" style={{ textDecoration: "none", color: "#202223" }}>
            Create Upsell
          </Link>
          <Link to="/app/products" style={{ textDecoration: "none", color: "#202223" }}>
            Products
          </Link>
          <Link to="/app/analytics" style={{ textDecoration: "none", color: "#202223" }}>
            Analytics
          </Link>
          <Link to="/app/settings" style={{ textDecoration: "none", color: "#202223" }}>
            Settings
          </Link>
        </div>
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <span style={{ fontSize: "13px", color: "#6d7175" }}>{user.email}</span>
          <a
            href="/logout"
            style={{
              textDecoration: "none",
              color: "#d72c0d",
              fontSize: "13px",
              fontWeight: 500,
            }}
          >
            Log out
          </a>
        </div>
      </nav>
      <Outlet context={{ user }} />
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
