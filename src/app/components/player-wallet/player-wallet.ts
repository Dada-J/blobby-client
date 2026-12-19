import { Component, inject, OnInit } from '@angular/core';
import { PlayerService } from '../../services/player.service';
import { WalletCategory } from '../../models/player-wallet.model';
import { Panel } from 'primeng/panel';
import { Divider } from 'primeng/divider';

@Component({
  imports: [Panel, Divider],
  selector: 'app-player-wallet',
  styleUrl: './player-wallet.scss',
  templateUrl: './player-wallet.html',
})
export class PlayerWallet implements OnInit {
    protected readonly playerService = inject(PlayerService);

    visible: boolean = false;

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
