import { Component, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import * as Phaser from 'phaser';
import { WebSocketGameService } from '../../services/websocket-game.service';
import { AuthService } from '../../auth/auth-service';
import { TiledMapData } from '../../models/world/tiled-map-data.model';
import { WorldPlayer } from '../../models/world/world-player.model';
import { WorldMonster } from '../../models/world/world-monster.model';
import { GameService } from '../../services/game.service';
import { tap } from 'rxjs';

@Component({
  selector: 'app-game-canvas',
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas implements OnInit, OnDestroy {
  @ViewChild('gameContainer', { static: false }) gameContainer!: ElementRef<HTMLDivElement>;
  private game!: Phaser.Game;
  private destroyed = false;
  private gameScene?: Phaser.Scene & { updateWorldEntities?: (state: any) => void };

  protected readonly loadingMessage = signal('Chargement du monde...');
  protected readonly movementMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  wsService = inject(WebSocketGameService);
  authService = inject(AuthService);
  gameService = inject(GameService);

  ngOnInit(): void {
    this.loadWorld();
  }

  private loadWorld(): void {
    this.gameService.loadPlayerWorld().pipe(
      tap(mapData => {
        const players = this.gameService.worldMetadata()?.players;
        const monsters = this.gameService.worldMetadata()?.monsters;
        const worldId = this.gameService.worldMetadata()?.worldId;
        this.createGame(mapData, players, monsters);
        this.loadingMessage.set(`Monde ${this.gameService.worldMetadata()?.worldName}#${this.gameService.worldMetadata()?.worldId}`);

        if (worldId) {
          this.wsService.connect(worldId, (worldState) => {
            console.log('État du monde reçu via WebSocket :', worldState);
            if (this.gameScene && typeof this.gameScene.updateWorldEntities === 'function') {
              this.gameScene.updateWorldEntities(worldState);
            }
          });
        }
      })
    ).subscribe((mapData) => {
    });
  }

  private createGame(
    mapData: TiledMapData,
    players?: WorldPlayer[],
    monsters?: WorldMonster[]
  ): void {
    if (mapData.tilesets.length === 0) {
      throw new Error('La carte Tiled ne contient aucun tileset avec une image.');
    }

    if (!mapData.layers.some((layer) => layer.type === 'tilelayer')) {
      throw new Error('La carte Tiled ne contient aucun calque de tuiles à afficher.');
    }

    const tilesetKeys = mapData.tilesets.map((tileset, index) => ({
      name: tileset.name,
      imageKey: `tileset_image_${index}`
    }));
    const component = this;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: mapData.width * mapData.tilewidth,
      height: mapData.height * mapData.tileheight,
      parent: this.gameContainer.nativeElement,
      transparent: true,
      physics: {
        default: 'arcade',
      },
      scene: {
        preload: preload,
        create: create
      }
    };

    function preload(this: Phaser.Scene): void {
      mapData.tilesets.forEach((tileset, index) => {
        this.load.image(`tileset_image_${index}`, tileset.image);
        this.load.image(`blob0`, 'assets/blob0.png');
        this.load.image(`blob1`, 'assets/blob1.png');

        this.load.spritesheet('monster', 'assets/crab.png', {
          frameWidth: 32,
          frameHeight: 32
        });
      });
      this.load.tilemapTiledJSON('map', mapData);
    }

    function create(this: Phaser.Scene): void {
      component.gameScene = this;

      const map = this.make.tilemap({ key: 'map' });
      const tilesets = tilesetKeys.map(({ name, imageKey }) => {
        const tileset = map.addTilesetImage(name, imageKey);
        if (!tileset) {
          throw new Error(`Impossible d'associer le tileset "${name}" à son image.`);
        }
        return tileset;
      });

      mapData.layers
        .filter((layer) => layer.type === 'tilelayer')
        .forEach((layerData) => {
          const layer = map.createLayer(layerData.name, tilesets, 0, 0);
          if (!layer) {
            throw new Error(`Impossible de créer le calque "${layerData.name}".`);
          }
          layer.setVisible(layerData.visible ?? true);
          layer.setAlpha(layerData.opacity ?? 1);
        });

      const playerSprites = new Map<number, Phaser.GameObjects.Image>();
      const monsterSprites = new Map<number, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
      let currentPlayerMarker: Phaser.GameObjects.Image | undefined;

      const updateWorldEntities = (state: { players?: any[]; monsters?: any[] }) => {
        const receivedPlayerIds = new Set<number>();

        if (state.players) {
          state.players.forEach((player) => {
            const playerId = player.id ?? (player.isCurrentPlayer ? -1 : Math.random());
            receivedPlayerIds.add(playerId);

            const targetX = (player.position.x + 0.5) * mapData.tilewidth;
            const targetY = (player.position.y + 0.5) * mapData.tileheight;
            const textureKey = player.id == component.authService.claims()?.userId ? 'blob0' : 'blob1';

            let sprite = playerSprites.get(playerId);

            if (!sprite) {
              sprite = this.add.image(targetX, targetY, textureKey)
                .setDisplaySize(mapData.tilewidth, mapData.tileheight)
                .setDepth(1);
              playerSprites.set(playerId, sprite);

              if (player.isCurrentPlayer) {
                currentPlayerMarker = sprite;
              }
            } else {
              sprite.setPosition(targetX, targetY);
            }
          });
        }

        playerSprites.forEach((sprite, id) => {
          if (!receivedPlayerIds.has(id)) {
            sprite.destroy();
            playerSprites.delete(id);
          }
        });

        const receivedMonsterIds = new Set<number>();

        if (state.monsters) {
          state.monsters.forEach((monster) => {
            const monsterId = monster.id ?? Math.random();
            receivedMonsterIds.add(monsterId);

            const targetX = monster.position.x * mapData.tilewidth;
            const targetY = monster.position.y * mapData.tileheight;

            let mSprite = monsterSprites.get(monsterId);

            if (!mSprite) {
              const sprite = this.add.sprite(targetX, targetY, 'monster', 0);
              sprite.setOrigin(0, 0);
              sprite.setDepth(1);
              monsterSprites.set(monsterId, sprite);
            } else {
              mSprite.setPosition(targetX, targetY);
            }
          });
        }

        monsterSprites.forEach((sprite, id) => {
          if (!receivedMonsterIds.has(id)) {
            sprite.destroy();
            monsterSprites.delete(id);
          }
        });
      };

      (this as any).updateWorldEntities = updateWorldEntities;
      updateWorldEntities({ players, monsters });

      this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        const x = Math.floor(pointer.worldX / mapData.tilewidth);
        const y = Math.floor(pointer.worldY / mapData.tileheight);
        if (x < 0 || y < 0 || x >= mapData.width || y >= mapData.height) {
          return;
        }

        component.gameService.move(x, y).subscribe((response) => {
          if (component.destroyed) {
            return;
          }

          switch (response.type) {
            case 'MOVE':
              if (response.refreshPosition && currentPlayerMarker) {
                currentPlayerMarker.setPosition(
                  (response.refreshPosition.x + 0.5) * mapData.tilewidth,
                  (response.refreshPosition.y + 0.5) * mapData.tileheight
                );
              }
              break;
            case 'PICK_UP_ITEM':
              console.log(`Objet ramassé : ${response.pickUpDescription?.name}`);
              break;
            case 'WALL':
              break;
            case 'FIGHT_PVP':
            case 'FIGHT_PVE':
              console.log(`Combat ! PV restants : ${response.fightDescription?.remainingHp}`);
              break;
            default:
              console.warn("Type d'événement inconnu :", response.type);
          }
        })
      });
    }

    this.game = new Phaser.Game(config);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.gameScene = undefined;
    if (this.game) {
      this.game.destroy(true);
    }
    this.wsService.disconnect();
  }
}