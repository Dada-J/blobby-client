import { Injectable, NgZone, OnDestroy, Service, inject } from '@angular/core';
import { Client, IMessage, StompHeaders } from '@stomp/stompjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth-service';
import { PlayerHpEvent } from '../models/player-spec.model';
import { PlayerService } from './player.service';

@Service()
export class WebSocketGameService implements OnDestroy {
  private stompClient: Client | null = null;
  private readonly authService = inject(AuthService);
  private readonly zone = inject(NgZone);
  private readonly playerService = inject(PlayerService);

  public connect(worldId: number, onStateUpdate: (state: unknown) => void): void {
    this.disconnect();

    const brokerURL = environment.wsUrl.replace(/\/+$/, '');

    const client = new Client({
      brokerURL,
      reconnectDelay: 5000,
      beforeConnect: () => {
        const token = this.authService.accessToken();
        const headers: StompHeaders = token ? { Authorization: `Bearer ${token}` } : {};
        client.connectHeaders = headers;
      },
      onConnect: () => {
        client.subscribe(`/topic/world/${worldId}`, (message: IMessage) => {
          const worldState = JSON.parse(message.body);
          onStateUpdate(worldState);
        });

        client.subscribe('/user/queue/hp', (message) => {
          const event = JSON.parse(message.body) as PlayerHpEvent;

          this.zone.run(() => {
            this.playerService.applyHpEvent(event);
            // Optionnel : émettre sur un Subject si d'autres couches veulent réagir (ex. flash rouge / toast)
            //this.hpEventsSubject.next(event);
          });
        });
      },
      onStompError: (frame) => {
        console.error('STOMP error:', frame.headers['message'], frame.body);
      },
      onWebSocketError: (event) => {
        console.error('WebSocket error:', event);
      },
    });

    this.stompClient = client;
    client.activate();
  }

  public disconnect(): void {
    if (this.stompClient) {
      void this.stompClient.deactivate();
      this.stompClient = null;
    }
  }

  public ngOnDestroy(): void {
    this.disconnect();
  }
}