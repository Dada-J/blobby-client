import { inject, Service } from '@angular/core';
import { Client, StompHeaders } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth-service';

@Service()
export class WebSocketGameService {
  private stompClient!: Client;
  authService = inject(AuthService);

  public connect(worldId: number, onStateUpdate: (state: any) => void) {
    this.disconnect();

    const socket = new SockJS(environment.wsUrl);
    const token = this.authService.accessToken();

    const headers: StompHeaders = {
      Authorization: `Bearer ${token}`,
    };

    this.stompClient = new Client({
      webSocketFactory: () => socket,
      connectHeaders: headers,
      reconnectDelay: 5000,
      onConnect: () => {
        // S'abonner au canal du monde
        this.stompClient.subscribe(`/topic/world/${worldId}`, (message) => {
          const worldState = JSON.parse(message.body);
          onStateUpdate(worldState); // Transmet les nouvelles positions à Phaser
        }, {'Authorization': `Bearer ${token}`});
      }
    });

    this.stompClient.activate();
  }

  public disconnect() {
    if (this.stompClient) {
      this.stompClient.deactivate();
    }
  }
}