import { Component, computed, inject, OnInit } from '@angular/core';
import { PlayerService } from '../../services/player.service';
import { WalletCategory, WalletItem, WalletTab } from '../../models/player-wallet.model';
import { Panel } from 'primeng/panel';
import { Tabs, TabList, Tab, TabPanels, TabPanel } from 'primeng/tabs';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';

@Component({
  imports: [Panel, Tabs, TabList, Tab, TabPanels, TabPanel, Badge, ButtonDirective],
  selector: 'app-player-wallet',
  styleUrl: './player-wallet.scss',
  templateUrl: './player-wallet.html',
})
export class PlayerWallet implements OnInit {
    protected readonly playerService = inject(PlayerService);

    readonly tabs: WalletTab[] = [
      { value: 'WEAPON', label: 'Armes', actionLabel: 'Équiper', icon: 'pi-hammer' },
      { value: 'ARMOR', label: 'Armures', actionLabel: 'Équiper', icon: 'pi-shield' },
      { value: 'ITEM', label: 'Objets', actionLabel: 'Utiliser', icon: 'pi-box' },
      { value: 'USELESS', label: 'Divers', actionLabel: '', icon: 'pi-tag' },
    ];

    readonly itemsByCategory = computed<Record<WalletCategory, WalletItem[]>>(() => {
      const grouped: Record<WalletCategory, WalletItem[]> = {
        WEAPON: [],
        ARMOR: [],
        ITEM: [],
        USELESS: [],
      };

      const cats = this.playerService.wallet() ?? [];
      
      for (const cat of cats) {
        grouped[cat.category]?.push(...cat.items);
      }

      return grouped;
    });

    ngOnInit(): void {
      if (!this.playerService.wallet()) {
        this.playerService.getPlayerWallet().subscribe();
      }
    }

    useItem(item: WalletItem): void {
      // Branche ici ton action (équiper / consommer)
      // console.log('Utiliser :', item);
      this.playerService.useItemWallet(item.id).subscribe();
    }

    deleteItem(item: WalletItem): void {
      this.playerService.deleteItemWallet(item.id).subscribe();
    }
}
