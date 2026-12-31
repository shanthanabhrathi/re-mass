export const MIN_CART_VALUE_LIMIT = 10;
export const MIN_CART_QTY_LIMIT = 1;

export function validateCartTriggers({ minCartValue, maxCartValue, minCartQty }) {
  const fieldErrors = {};

  const minRaw = String(minCartValue ?? "").trim();
  const maxRaw = String(maxCartValue ?? "").trim();
  const qtyRaw = String(minCartQty ?? "").trim();

  const parsedMin = minRaw === "" ? 0 : Number(minRaw);
  const parsedMax = maxRaw === "" ? 0 : Number(maxRaw);
  const parsedQty = qtyRaw === "" ? MIN_CART_QTY_LIMIT : Number(qtyRaw);

  if (!Number.isFinite(parsedMin) || parsedMin < 0) {
    fieldErrors.minCartValue =
      "Minimum Cart Value must be 0 or greater (cannot be negative).";
  } else if (parsedMin > 0 && parsedMin < MIN_CART_VALUE_LIMIT) {
    fieldErrors.minCartValue = `Minimum Cart Value must be at least ${MIN_CART_VALUE_LIMIT} (or 0 for no limit).`;
  }

  if (!Number.isFinite(parsedMax) || parsedMax < 0) {
    fieldErrors.maxCartValue =
      "Maximum Cart Value must be 0 or greater (cannot be negative).";
  } else if (parsedMax > 0 && parsedMax < MIN_CART_VALUE_LIMIT) {
    fieldErrors.maxCartValue = `Maximum Cart Value must be at least ${MIN_CART_VALUE_LIMIT} (or 0 for no limit).`;
  } else if (
    Number.isFinite(parsedMin) &&
    parsedMin > 0 &&
    parsedMax > 0 &&
    parsedMax < parsedMin
  ) {
    fieldErrors.maxCartValue =
      "Maximum Cart Value cannot be lower than Minimum Cart Value.";
  }

  if (!Number.isFinite(parsedQty) || parsedQty < MIN_CART_QTY_LIMIT) {
    fieldErrors.minCartQty = `Minimum Cart Quantity must be at least ${MIN_CART_QTY_LIMIT}.`;
  } else if (!Number.isInteger(parsedQty)) {
    fieldErrors.minCartQty = `Minimum Cart Quantity must be a whole number (${MIN_CART_QTY_LIMIT} or greater).`;
  }

  const firstError =
    fieldErrors.minCartValue ||
    fieldErrors.maxCartValue ||
    fieldErrors.minCartQty ||
    null;

  return {
    valid: !firstError,
    error: firstError,
    fieldErrors,
    values: {
      minCartValue: Math.round(parsedMin * 100) / 100,
      maxCartValue: Math.round(parsedMax * 100) / 100,
      minCartQty: parsedQty,
    },
  };
}
