import { Component, computed, inject, OnInit } from '@angular/core';
import { Panel } from 'primeng/panel';
import { Divider } from 'primeng/divider';
import { PlayerService } from '../../services/player.service';
import { ProgressBarModule } from 'primeng/progressbar';
import { StatPointsForm } from '../stat-points-form/stat-points-form';
import { StatAllocationPayload } from '../../models/player-spec.model';
import { PlayerWallet } from '../player-wallet/player-wallet';

@Component({
  imports: [Panel, Divider, ProgressBarModule, StatPointsForm, PlayerWallet],
  selector: 'app-player-status',
  styleUrl: './player-status.scss',
  templateUrl: './player-status.html',
})
export class PlayerStatus implements OnInit {
  protected readonly playerService = inject(PlayerService);

  percentExperience = computed(() => {
    const currentPlayer = this.playerService.player()

    return currentPlayer && (currentPlayer.currentLevelExperience / currentPlayer.maxCurrentLevelExperience * 100);
  });

  percentEndurance = computed(() => {
    const currentPlayer = this.playerService.player()

    return currentPlayer && (currentPlayer.currentEndurance / currentPlayer.endurance * 100);
  });

  percentMana = computed(() => {
    const currentPlayer = this.playerService.player()

    return currentPlayer && (currentPlayer.currentMana / 30 * 100);
  });

  onStatsAllocated(payload: StatAllocationPayload): void {
    // Option A : appel backend (@Transactional) puis mise à jour du signal avec la réponse serveur
    // Option B : mise à jour locale immédiate du signal playerState
    //this.playerState.applyStatAllocation(payload);
    this.playerService.updatePlayerSpec(payload).subscribe();
  }

  ngOnInit(): void {
    if (!this.playerService.player()) {
      this.playerService.getPlayerSpec().subscribe();
    }
  }
}