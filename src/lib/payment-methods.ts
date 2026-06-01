import type { LucideIcon } from 'lucide-react';
import { CreditCard, Wallet, Bitcoin, Coins, DollarSign, Banknote } from 'lucide-react';

export interface PaymentMethod {
  id: string;
  name: string;
  category: 'card' | 'local' | 'crypto';
  icon: LucideIcon;
  symbol?: string;
  network?: string;
  provider?: string; // future backend provider id
  minAmount: number;
  bonus?: number; // percent
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  // Cards
  { id: 'visa', name: 'Visa', category: 'card', icon: CreditCard, provider: 'stripe', minAmount: 5 },
  { id: 'mastercard', name: 'Mastercard', category: 'card', icon: CreditCard, provider: 'stripe', minAmount: 5 },
  // Local
  { id: 'mercadopago', name: 'Mercado Pago', category: 'local', icon: Wallet, provider: 'mercadopago', minAmount: 2, bonus: 5 },
  // Crypto
  { id: 'btc', name: 'Bitcoin', category: 'crypto', icon: Bitcoin, symbol: 'BTC', network: 'Bitcoin', minAmount: 5, bonus: 10 },
  { id: 'eth', name: 'Ethereum', category: 'crypto', icon: Coins, symbol: 'ETH', network: 'ERC20', minAmount: 5, bonus: 10 },
  { id: 'usdt', name: 'Tether', category: 'crypto', icon: DollarSign, symbol: 'USDT', network: 'ERC20', minAmount: 1, bonus: 10 },
  { id: 'usdt-trc20', name: 'USDT TRC20', category: 'crypto', icon: DollarSign, symbol: 'USDT', network: 'TRON (TRC20)', minAmount: 1, bonus: 12 },
  { id: 'trx', name: 'TRON', category: 'crypto', icon: Coins, symbol: 'TRX', network: 'TRON', minAmount: 1, bonus: 10 },
  { id: 'sol', name: 'Solana', category: 'crypto', icon: Coins, symbol: 'SOL', network: 'Solana', minAmount: 1, bonus: 10 },
  { id: 'ltc', name: 'Litecoin', category: 'crypto', icon: Coins, symbol: 'LTC', network: 'Litecoin', minAmount: 1, bonus: 10 },
  { id: 'doge', name: 'Dogecoin', category: 'crypto', icon: Coins, symbol: 'DOGE', network: 'Dogecoin', minAmount: 1, bonus: 10 },
  { id: 'bnb', name: 'BNB', category: 'crypto', icon: Coins, symbol: 'BNB', network: 'BSC (BEP20)', minAmount: 1, bonus: 10 },
  { id: 'xrp', name: 'XRP', category: 'crypto', icon: Coins, symbol: 'XRP', network: 'XRP Ledger', minAmount: 1, bonus: 10 },
  { id: 'usdc', name: 'USD Coin', category: 'crypto', icon: Banknote, symbol: 'USDC', network: 'ERC20', minAmount: 1, bonus: 10 },
];