import { GroupedWalletCategory, WalletCategory, WalletItem, WalletResponse } from "../models/player-wallet.model";

const CATEGORY_ORDER: Record<WalletCategory, number> = {
  WEAPON: 1,
  ARMOR: 2,
  ITEM: 3,
  USELESS: 4,
};

const CATEGORY_LABELS: Record<WalletCategory, string> = {
  WEAPON: 'Armes',
  ARMOR: 'Armures',
  ITEM: 'Objets',
  USELESS: 'Divers',
};

export function groupAndSortInventory(items: WalletItem[]): GroupedWalletCategory[] {
  const groupedMap = new Map<WalletCategory, WalletItem[]>();

  for (const item of items) {
    const categoryItems = groupedMap.get(item.walletCategory) ?? [];
    categoryItems.push(item);
    groupedMap.set(item.walletCategory, categoryItems);
  }

  return Array.from(groupedMap.entries())
    .sort(([catA], [catB]) => {
      const orderA = CATEGORY_ORDER[catA] ?? Number.MAX_SAFE_INTEGER;
      const orderB = CATEGORY_ORDER[catB] ?? Number.MAX_SAFE_INTEGER;
      return orderA - orderB;
    })
    .map(([category, categoryItems]) => ({
      category,
      items: [...categoryItems].sort((a, b) =>
        a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
      ),
    }));
}

export function formatInventoryForDisplay(response: WalletResponse): string {
  const sections = groupAndSortInventory(response.items);

  return sections
    .map((section) => {
      const title = `=== ${CATEGORY_LABELS[section.category] ?? section.category} ===`;
      const lines = section.items.map(
        (item) => `- ${item.name} (x${item.quantity})`
      );
      return [title, ...lines].join('\n');
    })
    .join('\n\n');
}