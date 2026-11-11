import { Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import * as Phaser from 'phaser';

interface WorldMetadata {
  worldName: string;
  worldBasePath: string;
  worldFileName: string;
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

      this.createGame(resolvedMapData);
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
      && value.worldFileName.length > 0;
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

  private createGame(mapData: ResolvedTiledMapData): void {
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