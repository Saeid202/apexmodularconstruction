"use server";

import { createServerClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe/server";
import { getCartItems } from "@/app/actions/cart";
import { validateSizeCheckout } from "@/lib/cart/validateSizeCheckout";
import type { CanadianProvince } from "@/lib/tax/calculator";
import type { CartItem } from "@/lib/stores/cartStore";

export async function createPaymentIntent(
  amountCents: number,
  items: CartItem[],
  province: CanadianProvince
): Promise<{ clientSecret: string | null; error: string | null }> {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { clientSecret: null, error: "You must be logged in to checkout." };
    }

    const cart = await getCartItems();
    if (cart.error || !cart.data) {
      return { clientSecret: null, error: cart.error ?? "Unable to verify your cart." };
    }

    const validationError = validateSizeCheckout(cart.data, items, province, amountCents);
    if (validationError) return { clientSecret: null, error: validationError };

    const stripe = getStripe();

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: "cad",
      automatic_payment_methods: { enabled: true },
    });

    return { clientSecret: paymentIntent.client_secret, error: null };
  } catch (err) {
    console.error("Error creating payment intent:", err);
    const message =
      err instanceof Error ? err.message : "Failed to create payment intent.";
    return { clientSecret: null, error: message };
  }
}
