import { Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import * as Phaser from 'phaser';
import { MoveResponse } from './models/move-response.model';
import { WebSocketGameService } from './websocket-game.service';

interface WorldMetadata {
  worldName: string;
  worldBasePath: string;
  worldFileName: string;
  players?: WorldPlayer[];
  monsters?: WorldMonster[];
}

interface WorldPlayer {
  id: number;
  isCurrentPlayer: boolean;
  name: string;
  position: Position;
}

interface Position {
  x: number;
  y: number;
}

interface WorldMonster {
  id: number;
  currentHp: number;
  name: string;
  position: Position;
}

interface TiledMapData {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayerData[];
  tilesets: TiledTilesetReference[];
}

interface TiledLayerData {
  name: string;
  type: string;
  visible?: boolean;
  opacity?: number;
}

interface TiledTilesetReference {
  name?: string;
  image?: string;
  source?: string;
  firstgid?: number;
}

type ResolvedTiledTileset = TiledTilesetReference & { name: string; image: string };
type ResolvedTiledMapData = Omit<TiledMapData, 'tilesets'> & { tilesets: ResolvedTiledTileset[] };

@Component({
  selector: 'app-game',
  template: `
    <div class="game-container">
      <!-- 🌟 Boîte de dialogue de saisie de l'ID du joueur si non connecté -->
      @if (!isPlayerIdSubmitted()) {
        <div class="login-dialog">
          <h2>Connexion au jeu</h2>
          <p>Veuillez entrer votre ID de joueur pour continuer :</p>
          <input 
            type="number" 
            [value]="tempPlayerId()" 
            (input)="tempPlayerId.set($any($event.target).valueAsNumber)" 
            placeholder="ID du joueur (ex: 1)"
          />
          <button (click)="submitPlayerId()">Rejoindre le monde</button>
        </div>
      } @else {
        <!-- 🌟 Jeu affiché une fois l'ID validé -->
        <p role="status">{{ loadingMessage() }}</p>
        @if (movementMessage(); as message) {
          <p role="status">{{ message }}</p>
        }
        @if (errorMessage(); as error) {
          <p role="alert">{{ error }}</p>
        }
        <div #gameContainer class="game-canvas"></div>
      }
    </div>
  `,
  styles: [`
    .game-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      margin-top: 20px;
    }
    .login-dialog {
      background: #f0f0f0;
      padding: 20px;
      border-radius: 8px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .login-dialog input {
      padding: 8px;
      font-size: 16px;
    }
    .login-dialog button {
      padding: 8px 16px;
      font-size: 16px;
      background: #007bff;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
    }
    .game-canvas {
      display: flex;
      justify-content: center;
    }
  `]
})
export class GameComponent implements OnInit, OnDestroy {
  @ViewChild('gameContainer', { static: false }) gameContainer!: ElementRef<HTMLDivElement>;
  private game!: Phaser.Game;
  private destroyed = false;
  private gameScene?: Phaser.Scene & { updateWorldEntities?: (state: any) => void };

  // 🌟 Gestion de l'ID du joueur
  protected readonly isPlayerIdSubmitted = signal(false);
  protected readonly tempPlayerId = signal<number>(1);
  private currentPlayerId: number = 1;

  protected readonly loadingMessage = signal('Chargement du monde...');
  protected readonly movementMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  constructor(private wsService: WebSocketGameService) {}

  ngOnInit(): void {
    // Rien ne se charge automatiquement au ngOnInit, on attend la saisie de l'ID via l'UI
  }

  // 🌟 Déclencheur lors du clic sur "Rejoindre le monde"
  protected submitPlayerId(): void {
    const id = this.tempPlayerId();
    if (!id || isNaN(id)) {
      this.errorMessage.set("Veuillez entrer un ID valide.");
      return;
    }

    this.currentPlayerId = id;
    this.isPlayerIdSubmitted.set(true);

    // Lancer le chargement du monde et la connexion WS avec cet ID
    void this.loadWorld();
    
    // Si votre WebSocket a besoin de l'ID (ex: /topic/world/1 ou via header/paramètre)
    this.wsService.connect(1, (worldState) => {
      console.log('État du monde reçu via WebSocket :', worldState);
      if (this.gameScene && typeof this.gameScene.updateWorldEntities === 'function') {
        this.gameScene.updateWorldEntities(worldState);
      }
    });
  }

  private async loadWorld(): Promise<void> {
    try {
      // Optionnel : Passer l'ID dans les headers HTTP si le backend en a besoin
      const response = await fetch('http://localhost:8080/world', {
        headers: { 'X-Player-Id': this.currentPlayerId.toString() }
      });
      if (!response.ok) {
        throw new Error(`L'API a répondu avec le statut ${response.status}.`);
      }

      const data: unknown = await response.json();
      if (!this.isWorldMetadata(data)) {
        throw new Error('La réponse de l’API ne contient pas les informations du monde attendues.');
      }

      const mapResponse = await fetch(data.worldFileName);
      if (!mapResponse.ok) {
        throw new Error(`Le fichier Tiled a répondu avec le statut ${mapResponse.status}.`);
      }

      const mapData: unknown = await mapResponse.json();
      if (!this.isTiledMapData(mapData)) {
        throw new Error('Le fichier Tiled ne contient pas des dimensions valides.');
      }

      const resolvedMapData: ResolvedTiledMapData = {
        ...mapData,
        tilesets: await this.resolveTilesets(mapData.tilesets, data.worldFileName)
      };

      if (this.destroyed) {
        return;
      }

      this.createGame(resolvedMapData, this.currentPlayerId, data.players ?? [], data.monsters ?? []);
      this.loadingMessage.set(`Monde ${data.worldName}`);
    } catch (error) {
      if (!this.destroyed) {
        const message = error instanceof Error ? error.message : 'Erreur inconnue.';
        this.errorMessage.set(`Impossible de charger le monde : ${message}`);
      }
    }
  }

  private isWorldMetadata(value: unknown): value is WorldMetadata {
    return typeof value === 'object'
      && value !== null
      && 'worldName' in value
      && typeof value.worldName === 'string'
      && value.worldName.length > 0
      && 'worldBasePath' in value
      && typeof value.worldBasePath === 'string'
      && value.worldBasePath.length > 0
      && 'worldFileName' in value
      && typeof value.worldFileName === 'string'
      && value.worldFileName.length > 0
      && (!('players' in value) || (
        Array.isArray(value.players)
        && value.players.every((player: unknown) =>
          typeof player === 'object'
          && player !== null
          && 'isCurrentPlayer' in player
          && typeof player.isCurrentPlayer === 'boolean'
          && 'name' in player
          && typeof player.name === 'string'
          && 'position' in player
          && typeof player.position === 'object'
          && player.position !== null
          && 'x' in player.position
          && typeof player.position.x === 'number'
          && Number.isFinite(player.position.x)
          && 'y' in player.position
          && typeof player.position.y === 'number'
          && Number.isFinite(player.position.y))
      ))
      && (!('monsters' in value) || (
        Array.isArray(value.monsters)
        && value.monsters.every((monster: unknown) =>
          typeof monster === 'object'
          && monster !== null
          && 'currentHp' in monster
          && typeof monster.currentHp === 'number'
          && Number.isFinite(monster.currentHp)
          && 'name' in monster
          && typeof monster.name === 'string'
          && 'position' in monster
          && typeof monster.position === 'object'
          && monster.position !== null
          && 'x' in monster.position
          && typeof monster.position.x === 'number'
          && Number.isFinite(monster.position.x)
          && 'y' in monster.position
          && typeof monster.position.y === 'number'
          && Number.isFinite(monster.position.y))
      ));
  }

  private async movePlayer(x: number, y: number): Promise<MoveResponse> {
    // 🌟 Transmission de l'ID du joueur dans les headers (ou dans le body selon votre API)
    const response = await fetch('http://localhost:8080/move', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-Id': this.currentPlayerId.toString() // Transmis à chaque requête de mouvement
      },
      body: JSON.stringify({ x, y })
    });

    if (!response.ok) {
      throw new Error(`L'API de déplacement a répondu avec le statut ${response.status}.`);
    }

    const moveResponseResult: MoveResponse = await response.json();
    return moveResponseResult;
  }

  private isTiledMapData(value: unknown): value is TiledMapData {
    return typeof value === 'object'
      && value !== null
      && 'width' in value
      && typeof value.width === 'number'
      && Number.isFinite(value.width)
      && value.width > 0
      && 'height' in value
      && typeof value.height === 'number'
      && Number.isFinite(value.height)
      && value.height > 0
      && 'tilewidth' in value
      && typeof value.tilewidth === 'number'
      && Number.isFinite(value.tilewidth)
      && value.tilewidth > 0
      && 'tileheight' in value
      && typeof value.tileheight === 'number'
      && Number.isFinite(value.tileheight)
      && value.tileheight > 0
      && 'layers' in value
      && Array.isArray(value.layers)
      && value.layers.every((layer: unknown) =>
        typeof layer === 'object'
        && layer !== null
        && 'name' in layer
        && typeof layer.name === 'string'
        && 'type' in layer
        && typeof layer.type === 'string')
      && 'tilesets' in value
      && Array.isArray(value.tilesets)
      && value.tilesets.every((tileset: unknown) =>
        typeof tileset === 'object'
        && tileset !== null
        && (!('name' in tileset) || typeof tileset.name === 'string')
        && (!('image' in tileset) || typeof tileset.image === 'string')
        && (!('source' in tileset) || typeof tileset.source === 'string')
        && (!('firstgid' in tileset) || typeof tileset.firstgid === 'number'));
  }

  private async resolveTilesets(
    tilesets: TiledTilesetReference[],
    mapFileName: string
  ): Promise<ResolvedTiledTileset[]> {
    return Promise.all(tilesets.map(async (tileset) => {
      let resolvedTileset = tileset;
      let tilesetUrl = mapFileName;

      if (tileset.source) {
        tilesetUrl = new URL(tileset.source, mapFileName).href;
        if (!new URL(tilesetUrl).pathname.endsWith('.json')) {
          throw new Error(`Le tileset externe "${tileset.source}" doit être au format JSON.`);
        }

        const response = await fetch(tilesetUrl);
        if (!response.ok) {
          throw new Error(`Le tileset ${tileset.source} a répondu avec le statut ${response.status}.`);
        }

        const externalTileset: unknown = await response.json();
        if (!this.isTilesetWithImage(externalTileset)) {
          throw new Error(`Le tileset ${tileset.source} ne contient pas de nom ou d’image valide.`);
        }

        resolvedTileset = { ...externalTileset, firstgid: tileset.firstgid };
      }

      if (!this.isTilesetWithImage(resolvedTileset)) {
        throw new Error('Chaque tileset doit avoir un nom et une image définis.');
      }

      return {
        ...resolvedTileset,
        image: new URL(resolvedTileset.image, tilesetUrl).href
      };
    }));
  }

  private isTilesetWithImage(value: unknown): value is ResolvedTiledTileset {
    return typeof value === 'object'
      && value !== null
      && 'name' in value
      && typeof value.name === 'string'
      && value.name.length > 0
      && 'image' in value
      && typeof value.image === 'string'
      && value.image.length > 0;
  }

  private createGame(
    mapData: ResolvedTiledMapData,
    currentPlayerId: integer,
    players: WorldPlayer[],
    monsters: WorldMonster[]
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
            const textureKey = player.id == currentPlayerId.toString() ? 'blob0' : 'blob1';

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

        void component.movePlayer(x, y).then((response) => {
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
        }).catch((error: unknown) => {
          if (!component.destroyed) {
            const message = error instanceof Error ? error.message : 'Erreur inconnue.';
            component.errorMessage.set(`Impossible de déplacer le joueur : ${message}`);
          }
        });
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