import "server-only";

import { Resend } from "resend";
import { formatCurrency } from "@/lib/invoice-calculations";

type SendInvoiceEmailInput = {
  invoiceId: string;
  invoiceNumber: string;
  currency: string;
  totalCents: number;
  clientName: string;
  clientEmail: string;
  companyName: string;
  publicToken: string;
};

type SendPaymentReceiptEmailInput = {
  paymentIntentId: string;
  invoiceNumber: string;
  currency: string;
  amountCents: number;
  paymentMethod: "CARD" | "ACH";
  clientName: string;
  clientEmail: string;
  companyName: string;
};

type SendDunningEmailInput = {
  invoiceId: string;
  invoiceNumber: string;
  dueDate: string;
  reminderWindow: string;
  reminderLabel: string;
  currency: string;
  balanceDueCents: number;
  clientName: string;
  clientEmail: string;
  companyName: string;
  publicToken: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

function getAppOrigin(): URL {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL is required to send invoice emails.");
  }

  let baseUrl: URL;

  try {
    baseUrl = new URL(appUrl);
  } catch {
    throw new Error("APP_URL must be an absolute HTTP(S) URL.");
  }

  if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
    throw new Error("APP_URL must not contain credentials, query parameters, or a fragment.");
  }

  const isLoopback =
    baseUrl.hostname === "localhost" ||
    baseUrl.hostname === "127.0.0.1" ||
    baseUrl.hostname === "[::1]";

  if (
    (isLoopback && baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") ||
    (!isLoopback && baseUrl.protocol !== "https:")
  ) {
    throw new Error("APP_URL must use HTTPS outside local development.");
  }

  return new URL(baseUrl.origin);
}

export async function sendInvoiceEmail(input: SendInvoiceEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL are required to send invoices.");
  }

  const paymentUrl = new URL(
    `/pay/${encodeURIComponent(input.publicToken)}`,
    getAppOrigin(),
  );
  const total = formatCurrency(input.totalCents, input.currency);
  const companyName = escapeHtml(input.companyName);
  const clientName = escapeHtml(input.clientName);
  const invoiceNumber = escapeHtml(input.invoiceNumber);
  const subjectCompanyName = input.companyName.replace(/[\r\n]+/g, " ").trim();
  const subjectInvoiceNumber = input.invoiceNumber.replace(/[\r\n]+/g, " ").trim();
  const safePaymentUrl = escapeHtml(paymentUrl.toString());
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send(
    {
      from,
      to: [input.clientEmail],
      subject: `Invoice ${subjectInvoiceNumber} from ${subjectCompanyName}`,
      text: [
        `Hello ${input.clientName},`,
        "",
        `${input.companyName} has sent invoice ${input.invoiceNumber} for ${total}.`,
        `View invoice and payment options: ${paymentUrl.toString()}`,
      ].join("\n"),
      html: `<p>Hello ${clientName},</p><p>${companyName} has sent invoice <strong>${invoiceNumber}</strong> for ${escapeHtml(total)}.</p><p><a href="${safePaymentUrl}">View invoice and payment options</a></p>`,
    },
    { idempotencyKey: `paypulse-invoice-${input.invoiceId}` },
  );

  if (error) {
    throw new Error(`Resend rejected invoice email: ${error.message}`);
  }
}

export async function sendDunningEmail(input: SendDunningEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL are required to send reminders.");
  }

  const paymentUrl = new URL(
    `/pay/${encodeURIComponent(input.publicToken)}`,
    getAppOrigin(),
  );
  const balanceDue = formatCurrency(input.balanceDueCents, input.currency);
  const clientName = escapeHtml(input.clientName);
  const companyName = escapeHtml(input.companyName);
  const invoiceNumber = escapeHtml(input.invoiceNumber);
  const subjectInvoiceNumber = input.invoiceNumber.replace(/[\r\n]+/g, " ").trim();
  const subjectCompanyName = input.companyName.replace(/[\r\n]+/g, " ").trim();
  const safePaymentUrl = escapeHtml(paymentUrl.toString());
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send(
    {
      from,
      to: [input.clientEmail],
      subject: `Payment reminder for invoice ${subjectInvoiceNumber} from ${subjectCompanyName}`,
      text: [
        `Hello ${input.clientName},`,
        "",
        `This is a reminder that invoice ${input.invoiceNumber} for ${balanceDue} ${input.reminderLabel}.`,
        `The invoice due date is ${input.dueDate}.`,
        `Review the invoice and payment options: ${paymentUrl.toString()}`,
      ].join("\n"),
      html: `<p>Hello ${clientName},</p><p>This is a reminder that invoice <strong>${invoiceNumber}</strong> has an outstanding balance of <strong>${escapeHtml(balanceDue)}</strong> ${escapeHtml(input.reminderLabel)}.</p><p>Due date: ${escapeHtml(input.dueDate)}.</p><p><a href="${safePaymentUrl}">Review invoice and payment options</a></p><p>${companyName}</p>`,
    },
    {
      idempotencyKey: `paypulse-dunning-${input.invoiceId}-${input.dueDate}-${input.reminderWindow}`,
    },
  );

  if (error) {
    throw new Error(`Resend rejected dunning email: ${error.message}`);
  }
}

export async function sendPaymentReceiptEmail(
  input: SendPaymentReceiptEmailInput,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL are required to send payment receipts.");
  }

  const amount = formatCurrency(input.amountCents, input.currency);
  const companyName = escapeHtml(input.companyName);
  const clientName = escapeHtml(input.clientName);
  const invoiceNumber = escapeHtml(input.invoiceNumber);
  const subjectCompanyName = input.companyName.replace(/[\r\n]+/g, " ").trim();
  const subjectInvoiceNumber = input.invoiceNumber.replace(/[\r\n]+/g, " ").trim();
  const method = input.paymentMethod === "ACH" ? "US bank account" : "card";
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send(
    {
      from,
      to: [input.clientEmail],
      subject: `Payment receipt for invoice ${subjectInvoiceNumber} from ${subjectCompanyName}`,
      text: [
        `Hello ${input.clientName},`,
        "",
        `We received your payment of ${amount} for invoice ${input.invoiceNumber} from ${input.companyName}.`,
        `Payment method: ${method}.`,
      ].join("\n"),
      html: `<p>Hello ${clientName},</p><p>We received your payment of <strong>${escapeHtml(amount)}</strong> for invoice <strong>${invoiceNumber}</strong> from ${companyName}.</p><p>Payment method: ${method}.</p>`,
    },
    { idempotencyKey: `paypulse-receipt-${input.paymentIntentId}` },
  );

  if (error) {
    throw new Error(`Resend rejected payment receipt: ${error.message}`);
  }
}
