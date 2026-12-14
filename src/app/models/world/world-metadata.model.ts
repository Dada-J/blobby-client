import { WorldItem } from "./world-item.model";
import { WorldMonster } from "./world-monster.model";
import { WorldPlayer } from "./world-player.model";
import { WorldTeleporter } from "./world-teleporter.model";

export interface WorldMetadata {
  worldId: number;
  worldName: string;
  worldBasePath: string;
  worldFileName: string;
  players?: WorldPlayer[];
  monsters?: WorldMonster[];
  teleporters?: WorldTeleporter[];
  items?: WorldItem[];
}