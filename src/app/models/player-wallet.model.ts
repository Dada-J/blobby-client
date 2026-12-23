export type WalletCategory = 'WEAPON' | 'ARMOR' | 'ITEM' | 'USELESS';

export interface WalletItem {
  id: number;
  name: string;
  walletCategory: WalletCategory;
  quantity: number;
  maxStackable: number;
}

export interface WalletResponse {
  items: WalletItem[];
}

export interface GroupedWalletCategory {
  category: WalletCategory;
  items: WalletItem[];
}

export interface WalletTab {
  value: WalletCategory;
  label: string;
  actionLabel: string;
  icon: string;
}
