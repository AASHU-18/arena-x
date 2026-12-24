// Minimal type declarations for the Razorpay SDK (it ships no official types
// for the parts we use). Only the order-creation API is declared here.
declare module "razorpay" {
  interface RazorpayOrder {
    id: string;
    amount: number;
    currency: string;
    [key: string]: unknown;
  }

  interface RazorpayOptions {
    key_id: string;
    key_secret: string;
  }

  class Razorpay {
    constructor(options: RazorpayOptions);
    orders: {
      create(options: {
        amount: number; // in paise
        currency: string;
        receipt?: string;
      }): Promise<RazorpayOrder>;
    };
  }

  export default Razorpay;
}
