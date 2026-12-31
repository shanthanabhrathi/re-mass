import { useEffect, useState } from "react";
import {
  extend,
  render,
  useExtensionInput,
  BlockStack,
  Button,
  CalloutBanner,
  Heading,
  Image,
  Layout,
  Text,
  TextBlock,
  TextContainer,
  View,
} from "@shopify/post-purchase-ui-extensions-react";

const APP_URL = "https://re-mass.onrender.com";

extend("Checkout::PostPurchase::ShouldRender", async ({ inputData, storage }) => {
  if (!APP_URL) {
    return { render: false };
  }

  const purchasedProductIds = (inputData.initialPurchase?.lineItems || []).map(
    (item) => item.product?.id,
  );

  const response = await fetch(`${APP_URL}/api/post-purchase/offer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: inputData.token,
      shop: inputData.shop?.domain,
      purchasedProductIds,
    }),
  });

  const data = await response.json().catch(() => ({ offer: null }));
  await storage.update(data);
  return { render: Boolean(data?.offer) };
});

render("Checkout::PostPurchase::Render", () => <App />);

export function App() {
  const { storage, inputData, calculateChangeset, applyChangeset, done } =
    useExtensionInput();
  const [loading, setLoading] = useState(false);
  const [calculatedTotal, setCalculatedTotal] = useState(null);

  const offer = storage.initialData?.offer;

  useEffect(() => {
    if (!offer) return;
    const changes = [
      {
        type: "add_variant",
        variantId: offer.variantId,
        quantity: 1,
        ...(offer.discountPercent > 0
          ? {
              discount: {
                value: offer.discountPercent,
                valueType: "percentage",
                title: `${offer.discountPercent}% OFF`,
              },
            }
          : {}),
      },
    ];
    calculateChangeset({ changes })
      .then((res) => {
        if (res.calculatedPurchase?.totalOutstandingSet?.presentmentMoney) {
          setCalculatedTotal(res.calculatedPurchase.totalOutstandingSet.presentmentMoney);
        }
      })
      .catch(() => {});
  }, [offer, calculateChangeset]);

  if (!offer) {
    return null;
  }

  const changes = [
    {
      type: "add_variant",
      variantId: offer.variantId,
      quantity: 1,
      ...(offer.discountPercent > 0
        ? {
            discount: {
              value: offer.discountPercent,
              valueType: "percentage",
              title: `${offer.discountPercent}% OFF`,
            },
          }
        : {}),
    },
  ];

  async function acceptOffer() {
    setLoading(true);
    try {
      const response = await fetch(`${APP_URL}/api/post-purchase/sign-changeset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: inputData.token,
          shop: inputData.shop?.domain,
          referenceId: inputData.initialPurchase.referenceId,
          offerId: offer.id,
          price: offer.originalPrice,
          changes,
        }),
      });
      const { token } = await response.json();
      await applyChangeset(token);
      done();
    } catch {
      setLoading(false);
    }
  }

  return (
    <BlockStack spacing="loose">
      <CalloutBanner title={offer.title}>
        <Text size="medium">
          {offer.discountPercent > 0
            ? `Special post-purchase offer: ${offer.discountPercent}% OFF!`
            : "Add this item to your order in one click."}
        </Text>
      </CalloutBanner>
      <Layout
        media={[
          { viewportSize: "small", sizes: [1, 0, 1], maxInlineSize: 0.9 },
          { viewportSize: "medium", sizes: [532, 0, 1], maxInlineSize: 420 },
          { viewportSize: "large", sizes: [560, 38, 340] },
        ]}
      >
        <View>
          {offer.imageUrl ? <Image source={offer.imageUrl} /> : null}
        </View>
        <View />
        <BlockStack spacing="xloose">
          <TextContainer>
            <Heading>{offer.productTitle}</Heading>
            {offer.description ? <TextBlock>{offer.description}</TextBlock> : null}
            {calculatedTotal ? (
              <Text emphasized>
                Extra to pay: {calculatedTotal.amount} {calculatedTotal.currencyCode}
              </Text>
            ) : null}
          </TextContainer>
          <BlockStack spacing="tight">
            <Button submit loading={loading} onPress={acceptOffer}>
              Pay now · Add to order
            </Button>
            <Button subdued disabled={loading} onPress={done}>
              Decline offer
            </Button>
          </BlockStack>
        </BlockStack>
      </Layout>
    </BlockStack>
  );
}
