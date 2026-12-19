import { Position } from "./position.model";

export interface WorldPlayer {
  id: number;
  name: string;
  position: Position;
  spriteKey: string;
}
