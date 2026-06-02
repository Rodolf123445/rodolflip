export type PaymentProvider = 'stripe' | 'mercadopago' | 'nowpayments';

export type PaymentMethodConfig = {
  id: string;
  name: string;
  category: 'card' | 'local' | 'crypto';
  provider: PaymentProvider;
  minAmount: number;
  bonusPercent?: number;
  /** NowPayments pay_currency code */
  nowpaymentsCurrency?: string;
};

export const PAYMENT_METHODS: PaymentMethodConfig[] = [
  { id: 'visa', name: 'Visa', category: 'card', provider: 'stripe', minAmount: 5 },
  { id: 'mastercard', name: 'Mastercard', category: 'card', provider: 'stripe', minAmount: 5 },
  {
    id: 'mercadopago',
    name: 'Mercado Pago',
    category: 'local',
    provider: 'mercadopago',
    minAmount: 2,
    bonusPercent: 5,
  },
  {
    id: 'btc',
    name: 'Bitcoin',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 5,
    bonusPercent: 10,
    nowpaymentsCurrency: 'btc',
  },
  {
    id: 'eth',
    name: 'Ethereum',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 5,
    bonusPercent: 10,
    nowpaymentsCurrency: 'eth',
  },
  {
    id: 'usdt',
    name: 'Tether',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'usdterc20',
  },
  {
    id: 'usdt-trc20',
    name: 'USDT TRC20',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 12,
    nowpaymentsCurrency: 'usdttrc20',
  },
  {
    id: 'trx',
    name: 'TRON',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'trx',
  },
  {
    id: 'sol',
    name: 'Solana',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'sol',
  },
  {
    id: 'ltc',
    name: 'Litecoin',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'ltc',
  },
  {
    id: 'doge',
    name: 'Dogecoin',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'doge',
  },
  {
    id: 'bnb',
    name: 'BNB',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'bnbbsc',
  },
  {
    id: 'xrp',
    name: 'XRP',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'xrp',
  },
  {
    id: 'usdc',
    name: 'USD Coin',
    category: 'crypto',
    provider: 'nowpayments',
    minAmount: 1,
    bonusPercent: 10,
    nowpaymentsCurrency: 'usdc',
  },
];

export function getPaymentMethod(methodId: string) {
  return PAYMENT_METHODS.find((m) => m.id === methodId) ?? null;
}

export function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

export function computeBonus(amount: number, bonusPercent?: number) {
  if (!bonusPercent) return 0;
  return roundMoney((amount * bonusPercent) / 100);
}
