export interface MoveResponse {
  type: 'MOVE' | 'FIGHT_PVP' | 'FIGHT_PVE' | 'PICK_UP_ITEM' | 'WALL'; // | 'TELEPORTER'
  fightType?: 'PVE' | 'PVP';
  message?: string;
  refreshPosition?: {
    x: number;
    y: number;
  };
  pickUpDescription?: {
    type: string;
    name: string;
  };
  fightDescription?: {
    damageDealt: number;
    damageReceived: number;
    remainingHp: number;
    opponentRemainingHp: number;
  };
//   teleporterResult?: {
//     destinations: Array<{
//       id: number;
//       name: string;
//     }>;
//   };
}