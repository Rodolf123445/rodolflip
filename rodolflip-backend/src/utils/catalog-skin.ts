export function parseWeaponAndName(rawName: string) {
  const parts = rawName.split('|').map((part) => part.trim());
  if (parts.length >= 2) {
    return { weapon: parts[0], name: parts.slice(1).join(' | ') };
  }
  return { weapon: 'CS2', name: rawName };
}

export function mapCatalogSkin(doc: Record<string, unknown>) {
  const rawName = String(doc.name ?? doc.marketHashName ?? '').trim();
  const weaponType = String(doc.weaponType ?? '').trim();
  const parsed = parseWeaponAndName(rawName);
  const priceUsd = Number(doc.priceUsd ?? 0);
  const imageUrl = String(doc.imageUrl ?? '').trim();

  return {
    skinId: String(doc.documentId ?? doc.id ?? ''),
    skinName: rawName.includes('|') ? parsed.name : rawName,
    skinWeapon: weaponType || parsed.weapon,
    skinImageUrl: imageUrl,
    skinPriceUsd: priceUsd,
    skinRarity: String(doc.rarity ?? 'common') || 'common',
    skinMarketHashName: String(doc.marketHashName ?? rawName),
  };
}
