export type InvoiceLineInput = {
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
};

export type InvoiceCalculationInput = {
  items: InvoiceLineInput[];
  discount: string;
};

export type CalculatedInvoiceItem = {
  description: string;
  quantity: string;
  unitPriceCents: number;
  taxRateBps: number;
  subtotalCents: number;
  taxCents: number;
};

export type InvoiceCalculation =
  | {
      success: true;
      items: CalculatedInvoiceItem[];
      subtotalCents: number;
      taxCents: number;
      discountCents: number;
      totalCents: number;
    }
  | { success: false; message: string };

const MAX_SAFE_CENTS = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_QUANTITY_MILLI = BigInt(999_999_999_999);

function parseScaledDecimal(value: string, scale: number, pattern: RegExp): bigint | null {
  const trimmed = value.trim();

  if (!pattern.test(trimmed)) {
    return null;
  }

  const [whole, fraction = ""] = trimmed.split(".");
  return BigInt(whole) * BigInt(10) ** BigInt(scale) + BigInt(fraction.padEnd(scale, "0"));
}

export function parseCurrencyToCents(value: string): number | null {
  if (value.trim() === "") {
    return 0;
  }

  const amount = parseScaledDecimal(value, 2, /^\d{1,15}(?:\.\d{1,2})?$/);
  return amount !== null && amount <= MAX_SAFE_CENTS ? Number(amount) : null;
}

function parseQuantity(value: string): bigint | null {
  const quantity = parseScaledDecimal(value, 3, /^\d{1,9}(?:\.\d{1,3})?$/);

  return quantity !== null && quantity > BigInt(0) && quantity <= MAX_QUANTITY_MILLI
    ? quantity
    : null;
}

function parseTaxRate(value: string): number | null {
  if (value.trim() === "") {
    return 0;
  }

  const rate = parseScaledDecimal(value, 2, /^\d{1,3}(?:\.\d{1,2})?$/);

  return rate !== null && rate <= BigInt(10_000) ? Number(rate) : null;
}

function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / BigInt(2)) / denominator;
}

function safeCents(value: bigint): number | null {
  return value >= BigInt(0) && value <= MAX_SAFE_CENTS ? Number(value) : null;
}

function formatQuantity(quantityMilli: bigint): string {
  const whole = quantityMilli / BigInt(1000);
  const fraction = (quantityMilli % BigInt(1000)).toString().padStart(3, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export function calculateInvoice(input: InvoiceCalculationInput): InvoiceCalculation {
  const parsedDiscount = parseCurrencyToCents(input.discount);

  if (parsedDiscount === null) {
    return { success: false, message: "Enter a discount with no more than two decimal places." };
  }
  const discount = BigInt(parsedDiscount);

  if (input.items.length === 0 || input.items.length > 100) {
    return { success: false, message: "An invoice must contain between 1 and 100 line items." };
  }

  let subtotal = BigInt(0);
  let taxTotal = BigInt(0);
  const calculatedItems: CalculatedInvoiceItem[] = [];

  for (const item of input.items) {
    const quantity = parseQuantity(item.quantity);
    const parsedUnitPrice = parseCurrencyToCents(item.unitPrice);
    const taxRate = parseTaxRate(item.taxRate);

    if (item.description.trim().length === 0 || item.description.trim().length > 500) {
      return { success: false, message: "Each line item needs a description of 1–500 characters." };
    }

    if (quantity === null) {
      return { success: false, message: "Quantities must be greater than zero and use at most three decimal places." };
    }

    if (parsedUnitPrice === null) {
      return { success: false, message: "Unit prices must be non-negative and use at most two decimal places." };
    }
    const unitPrice = BigInt(parsedUnitPrice);

    if (taxRate === null) {
      return { success: false, message: "Tax rates must be between 0% and 100% with at most two decimal places." };
    }

    const lineSubtotal = roundHalfUp(unitPrice * quantity, BigInt(1000));
    const lineTax = roundHalfUp(lineSubtotal * BigInt(taxRate), BigInt(10_000));
    const safeSubtotal = safeCents(lineSubtotal);
    const safeTax = safeCents(lineTax);

    if (safeSubtotal === null || safeTax === null) {
      return { success: false, message: "An invoice line exceeds the supported amount." };
    }

    subtotal += lineSubtotal;
    taxTotal += lineTax;

    if (safeCents(subtotal) === null || safeCents(taxTotal) === null) {
      return { success: false, message: "The invoice total exceeds the supported amount." };
    }

    calculatedItems.push({
      description: item.description.trim(),
      quantity: formatQuantity(quantity),
      unitPriceCents: Number(unitPrice),
      taxRateBps: taxRate,
      subtotalCents: safeSubtotal,
      taxCents: safeTax,
    });
  }

  const total = subtotal + taxTotal - discount;
  const subtotalCents = safeCents(subtotal);
  const taxCents = safeCents(taxTotal);
  const discountCents = safeCents(discount);
  const totalCents = safeCents(total);

  if (discount > subtotal + taxTotal) {
    return { success: false, message: "The discount cannot exceed the invoice subtotal and tax." };
  }

  if (
    subtotalCents === null ||
    taxCents === null ||
    discountCents === null ||
    totalCents === null
  ) {
    return { success: false, message: "The invoice total exceeds the supported amount." };
  }

  return {
    success: true,
    items: calculatedItems,
    subtotalCents,
    taxCents,
    discountCents,
    totalCents,
  };
}

export function isSupportedCurrency(currency: string): boolean {
  if (!/^[A-Z]{3}$/.test(currency)) {
    return false;
  }

  try {
    return (
      new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits === 2
    );
  } catch {
    return false;
  }
}

export function formatCurrency(cents: number | bigint, currency: string): string {
  if (!isSupportedCurrency(currency)) {
    throw new Error(`Unsupported two-decimal currency: ${currency}`);
  }

  const formatter = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const amount = BigInt(cents);
  const absoluteAmount = amount < BigInt(0) ? -amount : amount;
  const whole = absoluteAmount / BigInt(100);
  const fraction = (absoluteAmount % BigInt(100)).toString().padStart(2, "0");
  const formattedWhole =
    amount < BigInt(0) && whole === BigInt(0)
      ? BigInt(-1)
      : amount < BigInt(0)
        ? -whole
        : whole;

  return formatter
    .formatToParts(formattedWhole)
    .map((part) => {
      if (part.type === "fraction") {
        return fraction;
      }

      if (amount < BigInt(0) && whole === BigInt(0) && part.type === "integer") {
        return "0";
      }

      return part.value;
    })
    .join("");
}

export function formatCentsInput(cents: number | bigint): string {
  const amount = BigInt(cents);
  const whole = amount / BigInt(100);
  const fraction = (amount % BigInt(100)).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function formatQuantityForDisplay(quantity: string): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(Number(quantity));
}
