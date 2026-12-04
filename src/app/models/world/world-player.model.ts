import { Position } from "./position.model";

export interface WorldPlayer {
  id: number;
  isCurrentPlayer: boolean;
  name: string;
  position: Position;
}
