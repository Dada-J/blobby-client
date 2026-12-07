import { Position } from "./position.model";

export interface WorldMonster {
  id: number;
  currentEndurance: number;
  name: string;
  position: Position;
  level: number;
}