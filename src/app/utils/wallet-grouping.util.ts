import { GroupedWalletCategory, WalletCategory, WalletItem } from "../models/player-wallet.model";

export function groupAndSortInventory(items: WalletItem[]): GroupedWalletCategory[] {
  const groupedMap = new Map<WalletCategory, WalletItem[]>();

  for (const item of items) {
    const categoryItems = groupedMap.get(item.walletCategory) ?? [];
    categoryItems.push(item);
    groupedMap.set(item.walletCategory, categoryItems);
  }

  return Array.from(groupedMap.entries())
    .map(([category, categoryItems]) => ({
      category,
      items: [...categoryItems].sort((a, b) =>
        a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
      ),
    }));
}
