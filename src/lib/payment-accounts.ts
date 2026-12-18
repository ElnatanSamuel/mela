export interface PaymentAccount {
  id: string;
  provider: string;
  accountName: string;
  accountNumber: string;
}

export const ETHIOPIAN_PAYMENT_PROVIDERS = [
  "Telebirr",
  "CBE",
  "Dashen Bank",
  "Awash Bank",
  "Bank of Abyssinia",
  "CBE Birr",
  "Wegagen Bank",
  "Cooperative Bank of Oromia",
  "M-Pesa",
] as const;
