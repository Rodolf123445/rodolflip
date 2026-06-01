import type { Skin, InventoryItem, UserProfile, UpgradeRecord, Rarity } from './types';

// CS2-style placeholder images via Steam community CDN-like URLs (free public images)
const img = (seed: string) =>
  `https://picsum.photos/seed/${encodeURIComponent(seed)}/200/150`;

const make = (i: number, name: string, weapon: string, price: number, rarity: Rarity): Skin => ({
  id: `skin-${i}`,
  name,
  weapon,
  price,
  priceUsd: price,
  rarity,
  image: img(`${weapon}-${name}-${i}`),
  imageUrl: img(`${weapon}-${name}-${i}`),
  marketHashName: `${weapon} | ${name}`,
});

export const ALL_SKINS: Skin[] = [
  make(1, 'Cuchillo Mariposa', 'Karambit', 2849.5, 'covert'),
  make(2, 'Howl', 'M4A4', 16355.2, 'covert'),
  make(3, 'Dragon Lore', 'AWP', 12290.9, 'covert'),
  make(4, 'Gungnir', 'AWP', 1581.0, 'legendary'),
  make(5, 'Gamma Doppler', 'Karambit', 2869.0, 'legendary'),
  make(6, 'Ruby', 'Bayonet', 3569.0, 'legendary'),
  make(7, 'Fade', 'Glock-18', 569.0, 'epic'),
  make(8, 'Asiimov', 'AWP', 233.05, 'epic'),
  make(9, 'Hyper Beast', 'AK-47', 130.35, 'epic'),
  make(10, 'Neon Rider', 'AK-47', 290.9, 'epic'),
  make(11, 'Vulcan', 'AK-47', 79.7, 'rare'),
  make(12, 'Redline', 'AK-47', 30.3, 'rare'),
  make(13, 'Water Elemental', 'Glock-18', 13.37, 'uncommon'),
  make(14, 'Five-Seven', 'Forest Night', 3.21, 'common'),
  make(15, 'Hurricane', 'P250', 3.36, 'common'),
  make(16, 'Montufar', 'P250', 20.17, 'uncommon'),
  make(17, 'Boweldado', 'Karambit', 96.32, 'rare'),
  make(18, 'Crimson Web', 'Bayonet', 569.5, 'epic'),
  make(19, 'Slaughter', 'Karambit', 305.0, 'rare'),
  make(20, 'Marble Fade', 'Karambit', 2049.0, 'legendary'),
];

export const MOCK_INVENTORY: InventoryItem[] = ALL_SKINS.slice(10, 18).map((s, i) => ({
  ...s,
  skinId: s.id,
  id: `mock-inv-${i}-${s.id}`,
  acquiredAt: new Date(Date.now() - Math.random() * 1e9).toISOString(),
}));

export const MOCK_USER: UserProfile = {
  id: '789756',
  steamId: '789756',
  name: 'JugadorRodolflip',
  avatar: `https://api.dicebear.com/7.x/identicon/svg?seed=rodolflip`,
  profileUrl: 'https://steamcommunity.com/',
  balance: 6.17,
  role: 'user',
  isBanned: false,
  isPageUser: false,
  withdrawn: 0,
  upgradesCount: 0,
  bestDrop: 0,
  promoCode: 'RODOLFLIP-BONUS',
};

export const MOCK_UPGRADE_HISTORY: UpgradeRecord[] = [];