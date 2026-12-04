import { WorldMonster } from "./world-monster.model";
import { WorldPlayer } from "./world-player.model";

export interface WorldMetadata {
  worldId: number;
  worldName: string;
  worldBasePath: string;
  worldFileName: string;
  players?: WorldPlayer[];
  monsters?: WorldMonster[];
}