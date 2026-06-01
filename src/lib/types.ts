export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'covert';

export interface Skin {
  id: string;
  name: string;
  weapon: string;
  price: number;
  priceUsd: number;
  image: string;
  imageUrl: string;
  rarity: Rarity;
  marketHashName: string;
}

export interface InventoryItem extends Skin {
  /** Unique row id for this owned copy (selection, withdraw, remove). */
  acquiredAt: string;
  /** Strapi catalog skin id (documentId); same for duplicate purchases. */
  skinId: string;
}

export interface LiveDrop {
  id: string;
  user: { name: string; avatar: string };
  skin: Skin;
  multiplier: number;
  timestamp: number;
}

export interface UpgradeRecord {
  id: string;
  from: Skin;
  to: Skin;
  chance: number;
  success: boolean;
  date: string;
}

export interface UserProfile {
  id: string;
  steamId: string;
  name: string;
  avatar: string;
  profileUrl: string;
  balance: number;
  role: 'user' | 'moderator' | 'admin' | 'super_admin';
  isBanned: boolean;
  /** Cuenta de prueba de la página Upgrade (solo estas ven el modo prueba). */
  isPageUser: boolean;
  withdrawn: number;
  upgradesCount: number;
  bestDrop: number;
  promoCode: string;
}