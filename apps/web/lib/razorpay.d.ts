// Type declaration for Razorpay's checkout script, which attaches
// itself to `window` when loaded. Declaring it here keeps TypeScript
// happy without using `any` everywhere.

export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string;
  amount: number; // in paise, as returned by the server order
  currency: string;
  order_id: string;
  name: string;
  description?: string;
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

export {};
