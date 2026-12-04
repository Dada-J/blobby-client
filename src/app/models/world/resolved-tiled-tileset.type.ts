import { TiledTilesetReference } from "./tiled-tileset-reference.model";

export type ResolvedTiledTileset = TiledTilesetReference & { name: string; image: string };