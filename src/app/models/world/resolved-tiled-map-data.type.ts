import { ResolvedTiledTileset } from "./resolved-tiled-tileset.type";
import { TiledMapData } from "./tiled-map-data.model";

export type ResolvedTiledMapData = Omit<TiledMapData, 'tilesets'> & { tilesets: ResolvedTiledTileset[] };