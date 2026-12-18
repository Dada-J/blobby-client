import { Position } from "./position.model";

export interface WorldItem {
  id: number;
  name: string;
  position: Position;
  spriteKey: string;
}