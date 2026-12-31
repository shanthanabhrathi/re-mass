
import { useLoaderData } from "react-router";
import { requireAppContext } from "../auth.server";

export const loader = async ({ request }) => {
  const { admin } = await requireAppContext(request);
  if (!admin) {
    return { products: [] };
  }

  const response = await admin.graphql(`
    query {
      products(first: 20) {
        nodes {
          id
          title
          status
          featuredImage {
            url
            altText
          }
          variants(first: 1) {
            nodes {
              price
            }
          }
        }
      }
    }
  `);

  const result = await response.json();

  return {
    products: result.data.products.nodes,
  };
};

export default function Products() {
  const { products } = useLoaderData();

  return (
    <s-page heading="Products">
      <s-section heading="Your Shopify Products">
        <s-paragraph>
          Products fetched from your Shopify store.
        </s-paragraph>

        {products.length === 0 ? (
          <s-paragraph>No products found.</s-paragraph>
        ) : (
          products.map((product) => (
            <s-box
              key={product.id}
              padding="base"
              borderWidth="base"
              borderRadius="base"
            >
              <s-stack direction="inline" gap="base">
                <s-box>
                  <s-heading>{product.title}</s-heading>
                  <s-text>
                    Price: {product.variants.nodes[0]?.price ?? "N/A"}
                  </s-text>
                  <s-text> Status: {product.status}</s-text>
                </s-box>
              </s-stack>
            </s-box>
          ))
        )}
      </s-section>
    </s-page>
  );
}
