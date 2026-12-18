import { Component, computed, inject, OnInit } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { PlayerService } from '../../services/player.service';
import { WalletCategory } from '../../models/player-wallet.model';

@Component({
  imports: [ButtonDirective, Dialog],
  selector: 'app-player-wallet',
  styleUrl: './player-wallet.scss',
  templateUrl: './player-wallet.html',
})
export class PlayerWallet implements OnInit {
    protected readonly playerService = inject(PlayerService);

    visible: boolean = false;

    // readonly groupedCategories = computed(() => {
    //   const walletData = this.playerService.wallet();
      
    //   return walletData;
    // });

    readonly categoryLabels: Record<WalletCategory, string> = {
      WEAPON: 'Armes',
      ARMOR: 'Armures',
      ITEM: 'Objets',
      USELESS: 'Divers',
    };

    ngOnInit(): void {
      if (!this.playerService.wallet()) {
        this.playerService.getPlayerWallet().subscribe();
      }
    }
}
