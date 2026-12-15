import "server-only";

import Stripe from "stripe";
import type { Client } from "@/db/schema";

let stripeClient: Stripe | undefined;

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is required to synchronize clients with Stripe.");
  }

  stripeClient ??= new Stripe(secretKey);
  return stripeClient;
}

export async function syncStripeCustomer(client: Client): Promise<string> {
  const stripe = getStripeClient();
  const customerParams: Stripe.CustomerCreateParams = {
    name: client.name,
    email: client.email,
    metadata: { paypulse_client_id: client.id },
  };

  if (client.stripeCustomerId) {
    const updatedCustomer = await stripe.customers.update(
      client.stripeCustomerId,
      customerParams,
    );
    return updatedCustomer.id;
  }

  const createdCustomer = await stripe.customers.create(customerParams, {
    idempotencyKey: `paypulse-client-${client.id}`,
  });

  return createdCustomer.id;
}
