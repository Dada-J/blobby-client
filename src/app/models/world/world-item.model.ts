import { Position } from "./position.model";

export interface WorldItem {
  id: number;
  spriteKey: string;
  position: Position;
}