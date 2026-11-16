import { Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import * as Phaser from 'phaser';
import { MoveResponse } from './models/move-response.model';

interface WorldMetadata {
  worldName: string;
  worldBasePath: string;
  worldFileName: string;
  players?: WorldPlayer[];
  monsters?: WorldMonster[];
}

interface WorldPlayer {
  isCurrentPlayer: boolean;
  name: string;
  position: Position;
}

interface Position {
  x: number;
  y: number;
}

interface WorldMonster {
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
      <p role="status">{{ loadingMessage() }}</p>
      @if (movementMessage(); as message) {
        <p role="status">{{ message }}</p>
      }
      @if (errorMessage(); as error) {
        <p role="alert">{{ error }}</p>
      }
      <div #gameContainer class="game-canvas"></div>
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

    .game-canvas {
      display: flex;
      justify-content: center;
    }
  `]
})
export class GameComponent implements OnInit, OnDestroy {
  @ViewChild('gameContainer', { static: true }) gameContainer!: ElementRef<HTMLDivElement>;
  private game!: Phaser.Game;
  private destroyed = false;
  protected readonly loadingMessage = signal('Chargement du monde...');
  protected readonly movementMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    void this.loadWorld();
  }

  private async loadWorld(): Promise<void> {
    try {
      const response = await fetch('http://localhost:8080/world');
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

      this.createGame(resolvedMapData, data.players ?? [], data.monsters ?? []);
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
    const response = await fetch('http://localhost:8080/move', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ x, y })
    });

    if (!response.ok) {
      throw new Error(`L'API de déplacement a répondu avec le statut ${response.status}.`);
    }

    const moveResponseResult: MoveResponse = await response.json();
    // if (!this.isPosition(position)) {
    //   throw new Error("La réponse de l'API de déplacement ne contient pas une position valide.");
    // }

    return moveResponseResult;
  }

  // private isPosition(value: unknown): value is Position {
  //   return typeof value === 'object'
  //     && value !== null
  //     && 'x' in value
  //     && typeof value.x === 'number'
  //     && Number.isFinite(value.x)
  //     && 'y' in value
  //     && typeof value.y === 'number'
  //     && Number.isFinite(value.y);
  // }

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

      const playerMarkers = this.add.graphics();
      let currentPlayerMarker: Phaser.GameObjects.Image | undefined;
      players.forEach((player) => {
        if (player.isCurrentPlayer) {
          currentPlayerMarker = this.add.image(
            (player.position.x + 0.5) * mapData.tilewidth,
            (player.position.y + 0.5) * mapData.tileheight,
            'blob0'
          )
          .setDisplaySize(mapData.tilewidth, mapData.tileheight) // Optionnel : force l'image à adapter sa taille à la tuile
          .setDepth(1);

        } else {
          this.add.image(
            (player.position.x + 0.5) * mapData.tilewidth,
            (player.position.y + 0.5) * mapData.tileheight,
            'blob1'
          )
          .setDisplaySize(mapData.tilewidth, mapData.tileheight) // Optionnel : force l'image à adapter sa taille à la tuile
          .setDepth(1);
        }
      });

      monsters.forEach((monster) => {
        
        const monsterSprite = this.add.sprite(
          monster.position.x * mapData.tilewidth, 
          monster.position.y * mapData.tileheight, 
          'monster', 
          0
        );
        monsterSprite.setOrigin(0, 0);
      });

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
              if (!currentPlayerMarker) {
                // currentPlayerMarker = this.add.rectangle(
                //   (response.refreshPosition!.x + 0.5) * mapData.tilewidth,
                //   (response.refreshPosition!.y + 0.5) * mapData.tileheight,
                //   mapData.tilewidth,
                //   mapData.tileheight,
                //   0xffffff
                // ).setDepth(1);

                currentPlayerMarker = this.add.image(
                  (response.refreshPosition!.x + 0.5) * mapData.tilewidth,
                  (response.refreshPosition!.y + 0.5) * mapData.tileheight,
                  'blob0'
                )
                .setDisplaySize(mapData.tilewidth, mapData.tileheight) // Optionnel : force l'image à adapter sa taille à la tuile
                .setDepth(1);
              } else {
                currentPlayerMarker.setPosition(
                  (response.refreshPosition!.x + 0.5) * mapData.tilewidth,
                  (response.refreshPosition!.y + 0.5) * mapData.tileheight
                );
              }
              break;
            case 'PICK_UP_ITEM':
              // 1. Déplacer le sprite du joueur visuellement vers la position validée
              if (response.refreshPosition) {
                // this.tweenPlayerTo(response.refreshPosition.x, response.refreshPosition.y);
              }
              // 2. Si c'est un item, supprimer l'objet graphiquement de la grille
              if (response.type === 'PICK_UP_ITEM') {
                console.log(`Objet ramassé : ${response.pickUpDescription?.name}`);
                // this.removeVisualItem(response.refreshPosition!.x, response.refreshPosition!.y);
                // this.showFloatingText(response.message || "Objet ramassé !", 0x00ff00);
              }
              break;

            case 'WALL':
              // Le serveur a refusé le mouvement : faire un petit effet de "bump" (secousse)
              // this.playBumpAnimation();
              break;

            case 'FIGHT_PVP':
              // Lancer une animation de combat ou ouvrir l'interface de combat
              console.log(`Combat ${response.fightType} ! PV restants : ${response.fightDescription?.remainingHp}`);
              // this.openCombatModal(response.fightDescription);
              break;

            case 'FIGHT_PVE':
              // Lancer une animation de combat ou ouvrir l'interface de combat
              console.log(`Combat ${response.fightType} ! PV restants : ${response.fightDescription?.remainingHp}`);
              // this.openCombatModal(response.fightDescription);
              break;

            // case 'TELEPORTER':
            //   // Afficher une boîte de dialogue avec les choix de destination
            //   if (response.teleporterResult) {
            //     this.openTeleportModal(response.teleporterResult.destinations);
            //   }
            //   break;

            default:
              console.warn("Type d'événement inconnu :", response.type);
        }

          // if (position.x < 0 || position.y < 0 || position.x >= mapData.width || position.y >= mapData.height) {
          //   throw new Error(`La position renvoyée (${position.x}, ${position.y}) est en dehors de la carte.`);
          // }

          // component.errorMessage.set(null);
          // component.movementMessage.set(`Déplacement vers (${position.x}, ${position.y}) effectué.`);
          // if (!currentPlayerMarker) {
          //   currentPlayerMarker = this.add.rectangle(
          //     (position.x + 0.5) * mapData.tilewidth,
          //     (position.y + 0.5) * mapData.tileheight,
          //     mapData.tilewidth,
          //     mapData.tileheight,
          //     0xffffff
          //   ).setDepth(1);
          // } else {
          //   currentPlayerMarker.setPosition(
          //     (position.x + 0.5) * mapData.tilewidth,
          //     (position.y + 0.5) * mapData.tileheight
          //   );
          // }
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
    if (this.game) {
      this.game.destroy(true);
    }
  }
}