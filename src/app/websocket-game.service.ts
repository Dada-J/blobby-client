import { Injectable } from '@angular/core';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

@Injectable({
  providedIn: 'root' // 🌟 C'est cette ligne qui rend le service disponible partout dans l'application
})
export class WebSocketGameService {
  private stompClient!: Client;

  public connect(worldId: number, onStateUpdate: (state: any) => void) {
    const socket = new SockJS('http://localhost:8080/ws-game');
    
    this.stompClient = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 5000,
      onConnect: () => {
        console.log('Connecté au WebSocket du jeu !');
        
        // S'abonner au canal du monde
        this.stompClient.subscribe(`/topic/world/${worldId}`, (message) => {
          const worldState = JSON.parse(message.body);
          onStateUpdate(worldState); // Transmet les nouvelles positions à Phaser
        });
      },
    });

    this.stompClient.activate();
  }

  public disconnect() {
    if (this.stompClient) {
      this.stompClient.deactivate();
    }
  }
}