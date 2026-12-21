import { Component, computed, inject, OnInit } from '@angular/core';
import { Panel } from 'primeng/panel';
import { PlayerService } from '../../services/player.service';
import { ProgressBarModule } from 'primeng/progressbar';
import { StatPointsForm } from '../stat-points-form/stat-points-form';
import { StatAllocationPayload } from '../../models/player-spec.model';
import { PlayerWallet } from '../player-wallet/player-wallet';
import { UpperCasePipe } from '@angular/common';

interface StatItem {
  key: 'strength' | 'dexterity' | 'endurance' | 'madness' | 'destiny';
  label: string;
  value: number;
  icon: string;
  color: string;
  fullWidth?: boolean;
}

@Component({
  imports: [Panel, ProgressBarModule, StatPointsForm, PlayerWallet, UpperCasePipe],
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

  get stats(): StatItem[] {
    const player = this.playerService.player();

    return [
      { key: 'strength', label: 'Force', value: player?.strength ?? 0, icon: 'pi-bolt', color: 'text-orange-400' },
      { key: 'dexterity', label: 'Dextérité', value: player?.dexterity ?? 0, icon: 'pi-compass', color: 'text-emerald-400' },
      { key: 'endurance', label: 'Endurance', value: player?.endurance ?? 0, icon: 'pi-heart', color: 'text-red-500' },
      { key: 'madness', label: 'Folie', value: player?.madness ?? 0, icon: 'pi-sparkles', color: 'text-purple-400' },
    ];
  }
}