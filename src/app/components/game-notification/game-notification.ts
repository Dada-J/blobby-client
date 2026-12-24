import { Component, input, signal } from '@angular/core';
import { Panel } from 'primeng/panel';

@Component({
  imports: [Panel],
  selector: 'app-game-notification',
  styleUrl: './game-notification.scss',
  templateUrl: './game-notification.html',
})
export class GameNotification {
  notification = input<string>('Coucou');
}
