import { Position } from "./position.model";

export interface WorldMonster {
  id: number;
  currentHp: number;
  name: string;
  position: Position;
}