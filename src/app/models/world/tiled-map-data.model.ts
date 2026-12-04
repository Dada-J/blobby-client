import { TiledLayerData } from "./tiled-layer-data.model";
import { TiledTilesetReference } from "./tiled-tileset-reference.model";

export interface TiledMapData {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayerData[];
  tilesets: TiledTilesetReference[];
}