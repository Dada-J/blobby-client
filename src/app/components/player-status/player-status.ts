import { Component, inject, signal } from '@angular/core';
import { Panel } from 'primeng/panel';
import { Divider } from 'primeng/divider';
import { tap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { PlayerService } from '../../services/player.service';
import { PlayerSpec } from '../../models/player-spec.model';
import { JsonPipe } from '@angular/common';

@Component({
  imports: [Panel, Divider],
  selector: 'app-player-status',
  styleUrl: './player-status.scss',
  templateUrl: './player-status.html',
})
export class PlayerStatus {
  playerService = inject(PlayerService);
  loading = signal(true);

  userStatus = toSignal<PlayerSpec | undefined>(this.playerService.getPlayerSpec()
    .pipe(
      tap(() => this.loading.set(false))
    ), 
    {initialValue: undefined}
  );

}