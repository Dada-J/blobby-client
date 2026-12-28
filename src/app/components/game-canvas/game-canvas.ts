import { Component, computed, effect, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import * as Phaser from 'phaser';
import { WebSocketGameService } from '../../services/websocket-game.service';
import { AuthService } from '../../auth/auth-service';
import { TiledMapData } from '../../models/world/tiled-map-data.model';
import { WorldPlayer } from '../../models/world/world-player.model';
import { WorldMonster } from '../../models/world/world-monster.model';
import { GameService } from '../../services/game.service';
import { tap } from 'rxjs';
import { PlayerStatus } from '../player-status/player-status';
import { PlayerService } from '../../services/player.service';
import { WorldTeleporter } from '../../models/world/world-teleporter.model';
import { WorldItem } from '../../models/world/world-item.model';
import { GameNotification } from '../game-notification/game-notification';

@Component({
  selector: 'app-game-canvas',
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
    imports: [PlayerStatus, GameNotification]
})
export class GameCanvas implements OnInit, OnDestroy {
  @ViewChild('gameContainer', { static: false }) gameContainer!: ElementRef<HTMLDivElement>;
  private game!: Phaser.Game;
  private destroyed = false;
  private gameScene?: Phaser.Scene & { updateWorldEntities?: (state: any) => void };

  protected readonly loadingMessage = signal('Chargement du monde...');
  protected readonly movementMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly notification = signal<string>('');

  wsService = inject(WebSocketGameService);
  authService = inject(AuthService);
  gameService = inject(GameService);
  playerService = inject(PlayerService);

  readonly coordOffset = 1;
  readonly maxViewTiles = 17;
  readonly tileSize = signal<number>(32);
  readonly mapCols = signal(20);
  readonly mapRows = signal(25);
  readonly viewStartX = signal(0);
  readonly viewStartY = signal(0);
  readonly visibleCols = computed(() =>
    Math.min(this.maxViewTiles, Math.max(0, this.mapCols() - this.viewStartX()))
  );
  readonly visibleRows = computed(() =>
    Math.min(this.maxViewTiles, Math.max(0, this.mapRows() - this.viewStartY()))
  );
  readonly xCoords = computed(() =>
    Array.from({ length: this.visibleCols() }, (_, i) => this.viewStartX() + i + this.coordOffset)
  );
  readonly yCoords = computed(() =>
    Array.from({ length: this.visibleRows() }, (_, i) => this.viewStartY() + i + this.coordOffset)
  );
  readonly stageWidthPx = computed(() => this.visibleCols() * this.tileSize());
  readonly stageHeightPx = computed(() => this.visibleRows() * this.tileSize());

  playerWorldId = computed(() => {
    const worldData = this.gameService.worldMetadata()

    return worldData && worldData.worldId;
  });

  constructor() {
    effect(() => {
      const playerWorldId = this.playerWorldId();

      if (playerWorldId !== null) {
        this.wsService.connect(playerWorldId, (worldState) => {
          if (this.gameScene && typeof this.gameScene.updateWorldEntities === 'function') {
            this.gameScene.updateWorldEntities(worldState);
          }
        });
      }
    })
  }

  ngOnInit(): void {
    this.loadWorld();
  }

  syncRulersFromCamera(camScrollX: number, camScrollY: number, camWidthPx: number, camHeightPx: number): void {
    const startX = Math.max(0, Math.floor(camScrollX / this.tileSize()));
    const startY = Math.max(0, Math.floor(camScrollY / this.tileSize()));

    const cols = Math.min(
      this.maxViewTiles,
      Math.max(1, Math.ceil((camScrollX + camWidthPx) / this.tileSize()) - startX)
    );
    const rows = Math.min(
      this.maxViewTiles,
      Math.max(1, Math.ceil((camScrollY + camHeightPx) / this.tileSize()) - startY)
    );

    this.viewStartX.set(startX);
    this.viewStartY.set(startY);
  }

  private loadWorld(): void {
    this.gameService.loadPlayerWorld().pipe(
      tap(mapData => {
        this.tileSize.set(mapData.tilewidth);
        this.mapCols.set(mapData.width);
        this.mapRows.set(mapData.height);
        const players = this.gameService.worldMetadata()?.players;
        const monsters = this.gameService.worldMetadata()?.monsters;
        const teleporter = this.gameService.worldMetadata()?.teleporters;
        const item = this.gameService.worldMetadata()?.items;
        this.createGame(mapData, players, monsters, teleporter, item);
        this.loadingMessage.set(`Monde ${this.gameService.worldMetadata()?.worldName}`);
      })
    ).subscribe();
  }

  private createGame(
    mapData: TiledMapData,
    players?: WorldPlayer[],
    monsters?: WorldMonster[],
    teleporters?: WorldTeleporter[],
    items?: WorldItem[],
  ): void {
    if (this.game) {
      this.game.destroy(true);
    }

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

    const TILE_SIZE = mapData.tilewidth;
    const VIEW_TILES_X = component.maxViewTiles; //mapData.width;
    const VIEW_TILES_Y = component.maxViewTiles; //mapData.height;

    const mapWidthPx = mapData.width * TILE_SIZE;
    const mapHeightPx = mapData.height * TILE_SIZE;

    // 1. Taille visible : 11x11 cases maximum
    const viewWidthPx = Math.min(mapWidthPx, VIEW_TILES_X * TILE_SIZE);
    const viewHeightPx = Math.min(mapHeightPx, VIEW_TILES_Y * TILE_SIZE);

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: viewWidthPx,
      height: viewHeightPx,
      parent: this.gameContainer.nativeElement,
      transparent: true,
      physics: {
        default: 'arcade',
      },
      scene: {
        preload: preload,
        create: create
      },
    };

    function preload(this: Phaser.Scene): void {
      mapData.tilesets.forEach((tileset, index) => {
        this.load.image(`tileset_image_${index}`, tileset.image);
        this.load.image(`blob0`, 'assets/blob0.png');
        this.load.image(`blob1`, 'assets/blob1.png');
        this.load.image(`teleporter`, 'assets/terminal.gif');
        this.load.image(`nana.gif`, 'assets/nana.gif');
        this.load.image(`zit0.gif`, 'assets/zit0.gif');
        this.load.image(`zit1.gif`, 'assets/zit1.gif');
        this.load.image(`alive-other.gif`, 'assets/alive-other.gif');
        this.load.image(`dead-other.gif`, 'assets/dead-other.gif');
        this.load.image(`alive-me-male.gif`, 'assets/alive-me-male.gif');
        this.load.image(`alive-me-female.gif`, 'assets/alive-me-female.gif');
        this.load.image(`dead-me-male.gif`, 'assets/dead-me-male.gif');
        this.load.image(`dead-me-female.gif`, 'assets/dead-me-female.gif');

        this.load.spritesheet('monster', 'assets/crab.png', {
          frameWidth: 32,
          frameHeight: 32
        });
      });
      this.load.tilemapTiledJSON('map', mapData);
    }

    function create(this: Phaser.Scene): void {
      component.gameScene = this;

      if (!this.anims.exists('monster-idle')) {
        this.anims.create({
          key: 'monster-idle',
          frames: this.anims.generateFrameNumbers('monster', { start: 72, end: 78 }),
          frameRate: 6,
          repeat: -1,
        });
      }

      const map = this.make.tilemap({ key: 'map' });
      const tilesets = tilesetKeys.map(({ name, imageKey }) => {
        const tileset = map.addTilesetImage(name, imageKey);
        if (!tileset) {
          throw new Error(`Impossible d'associer le tileset "${name}" à son image.`);
        }
        return tileset;
      });

      const cam = this.cameras.main;
      cam.setSize(viewWidthPx, viewHeightPx);
      cam.setBounds(0, 0, mapWidthPx, mapHeightPx);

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
      const itemSprites = new Map<number, Phaser.GameObjects.Image>();
      let currentPlayerMarker: Phaser.GameObjects.Image | undefined;

      const updateWorldEntities = (state: { players?: any[]; monsters?: any[]; teleporters?: any[]; items?: any[] }) => {
        const receivedPlayerIds = new Set<number>();

        if (state.players) {
          state.players.forEach((player) => {
            const playerId = player.id;
            const isCurrentPlayer = playerId === component.authService.claims()?.sub;
            receivedPlayerIds.add(playerId);

            const targetX = (player.position.x + 0.5) * mapData.tilewidth;
            const targetY = (player.position.y + 0.5) * mapData.tileheight;
            const textureKey = isCurrentPlayer ? player.spriteKeyMe : player.spriteKeyOther;

            let sprite = playerSprites.get(playerId);

            if (!sprite) {
              sprite = this.add.image(targetX, targetY, textureKey)
                .setDisplaySize(23, 23)
                .setDepth(1);
              playerSprites.set(playerId, sprite);

              if (true === isCurrentPlayer) {
                currentPlayerMarker = sprite;
                cam.startFollow(currentPlayerMarker, true);

                component.syncRulersFromCamera(
                  this.cameras.main.scrollX, 
                  this.cameras.main.scrollY, 
                  VIEW_TILES_X*TILE_SIZE, 
                  VIEW_TILES_X*TILE_SIZE
                )
              }
            } else {
              sprite.setPosition(targetX, targetY);
              sprite.setTexture(textureKey);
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
        const receivedItemIds = new Set<number>();

        if (state.monsters) {
          state.monsters.forEach((monster) => {
            const monsterId = monster.id ?? Math.random();
            receivedMonsterIds.add(monsterId);

            const targetX = monster.position.x * mapData.tilewidth;
            const targetY = monster.position.y * mapData.tileheight;

            let mSprite = monsterSprites.get(monsterId);

            if (!mSprite) {
              const sprite = this.add.sprite(targetX, targetY, 'monster');
              sprite.setOrigin(0, 0);
              sprite.setDepth(1);
              monsterSprites.set(monsterId, sprite);
              sprite.play('monster-idle', true);
            } else {
              mSprite.setPosition(targetX, targetY);
            }
          });
        }

        if (state.teleporters) {
          state.teleporters.forEach((teleporter) => {
            const targetX = (teleporter.position.x + 0.5) * mapData.tilewidth;
            const targetY = (teleporter.position.y + 0.5) * mapData.tileheight;

            this.add.image(targetX, targetY, 'teleporter')
              .setDepth(1);
          });
        }

        if (state.items) {
          state.items.forEach((item) => {
            const itemId = item.id ?? Math.random();
            receivedItemIds.add(itemId);

            const targetX = (item.position.x + 0.5) * mapData.tilewidth;
            const targetY = (item.position.y + 0.5) * mapData.tileheight;

            let iSprite = itemSprites.get(itemId);

            if (!iSprite) {
              const sprite = this.add.image(targetX, targetY, item.spriteKey).setDepth(1);
              itemSprites.set(itemId, sprite);
            } else {
              iSprite.setPosition(targetX, targetY);
            }
          });
        }

        itemSprites.forEach((sprite, id) => {
          if (!receivedItemIds.has(id)) {
            sprite.destroy();
            itemSprites.delete(id);
          }
        });

        monsterSprites.forEach((sprite, id) => {
          if (!receivedMonsterIds.has(id)) {
            sprite.destroy();
            monsterSprites.delete(id);
          }
        });
      };

      (this as any).updateWorldEntities = updateWorldEntities;
      updateWorldEntities({ players, monsters, teleporters, items });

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

          switch (response.outcome) {
            case 'SIMPLE_MOVE':
              if (currentPlayerMarker) {
                cam.startFollow(currentPlayerMarker, true);
                component.syncRulersFromCamera(
                  this.cameras.main.scrollX, 
                  this.cameras.main.scrollY, 
                  VIEW_TILES_X*TILE_SIZE, 
                  VIEW_TILES_X*TILE_SIZE
                )
              }
              break;
            case 'ITEM_PICKED_UP':
              break;
            case 'WALL_MOVE':
              break;
            case 'COMBAT':
              component.playerService.applyCombatResult({...response});
              break;
            case 'TELEPORTER_DESTINATION':
              component.loadWorld();
              break;
          }

          component.notification.set(response.notification)

          component.playerService.applyPlayerSpecResult({...response.playerSpec});
          component.playerService.applyWalletResult({...response.wallet});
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