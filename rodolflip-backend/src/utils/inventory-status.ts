export const INVENTORY_STATUS = {
  ACTIVE: 'active',
  SOLD: 'sold',
  LOST: 'lost',
  UPGRADED: 'upgraded',
} as const;

export type InventoryStatus = (typeof INVENTORY_STATUS)[keyof typeof INVENTORY_STATUS];

export function isActiveInventoryStatus(status: unknown): boolean {
  if (status == null || status === '') return true;
  return String(status) === INVENTORY_STATUS.ACTIVE;
}

export function activeInventoryWhere(userId: number) {
  return {
    userId,
    $or: [
      { status: INVENTORY_STATUS.ACTIVE },
      { status: { $null: true } },
    ],
  };
}
