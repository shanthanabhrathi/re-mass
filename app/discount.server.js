import db from "./db.server";

const CREATE_DISCOUNT_MUTATION = `
  mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode {
        id
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const DELETE_DISCOUNT_MUTATION = `
  mutation discountCodeDelete($id: ID!) {
    discountCodeDelete(id: $id) {
      deletedCodeDiscountId
      userErrors {
        field
        message
      }
    }
  }
`;

export async function deleteOfferDiscount(admin, shopifyDiscountId) {
  if (!shopifyDiscountId) return;
  try {
    await admin.graphql(DELETE_DISCOUNT_MUTATION, {
      variables: { id: shopifyDiscountId },
    });
  } catch (err) {
    console.warn("Failed to delete Shopify discount:", err);
  }
}

export async function syncOfferDiscount(admin, offer) {
  if (offer.shopifyDiscountId) {
    await deleteOfferDiscount(admin, offer.shopifyDiscountId);
  }

  if (!offer.isActive || !offer.discountPercent || offer.discountPercent <= 0) {
    await db.upsellOffer.update({
      where: { id: offer.id },
      data: { shopifyDiscountId: null, discountCode: null },
    });
    return { discountCode: null, warning: null };
  }

  const code = `REMASS${offer.id}P${offer.discountPercent}`;
  try {
    const response = await admin.graphql(CREATE_DISCOUNT_MUTATION, {
      variables: {
        basicCodeDiscount: {
          title: `Re-Mass Upsell: ${offer.title}`,
          code,
          startsAt: new Date().toISOString(),
          customerSelection: { all: true },
          customerGets: {
            value: { percentage: offer.discountPercent / 100 },
            items: {
              products: {
                productsToAdd: [offer.recommendedProductId],
              },
            },
          },
        },
      },
    });

    const json = await response.json();
    const result = json.data?.discountCodeBasicCreate;
    if (result?.userErrors?.length > 0) {
      return {
        discountCode: null,
        warning: result.userErrors.map((e) => e.message).join(", "),
      };
    }

    const shopifyDiscountId = result?.codeDiscountNode?.id || null;
    await db.upsellOffer.update({
      where: { id: offer.id },
      data: { shopifyDiscountId, discountCode: shopifyDiscountId ? code : null },
    });

    return { discountCode: shopifyDiscountId ? code : null, warning: null };
  } catch (err) {
    console.warn("Failed to create Shopify discount:", err);
    return {
      discountCode: null,
      warning: "Offer saved, but Shopify discount permission (write_discounts) needs approval.",
    };
  }
}
