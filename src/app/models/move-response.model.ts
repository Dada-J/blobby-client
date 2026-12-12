export type MoveOutcome =
  | 'SIMPLE_MOVE'
  | 'WALL_MOVE'
  | 'ITEM_PICKED_UP'
  | 'COMBAT'
  | 'TELEPORTER_DESTINATION';


// export interface PortalDestinationDto {
//   destinationId: string;
//   label: string;
//   targetMapId: string;
//   targetX: number;
//   targetY: number;
// }

interface BaseMoveResult {
  outcome: MoveOutcome;
  x: number;
  y: number;
}

export interface SimpleMoveResult extends BaseMoveResult {
  outcome: 'SIMPLE_MOVE';
}

export interface WallMoveResult extends BaseMoveResult {
  outcome: 'WALL_MOVE';
}

export interface ItemPickedUpResult extends BaseMoveResult {
  outcome: 'ITEM_PICKED_UP';
}

export interface CombatTriggeredResult extends BaseMoveResult {
  outcome: 'COMBAT';
  damageDealt: number;
  damageReceived: number;
  currentEndurance: number;
  experienceGained: number;

  hasLevelUp: boolean,
  levelUpCount: number,
  level: number,
  currentLevelExperience: number,
  maxCurrentLevelExperience: number,
  statPointsGained: number,
  availableStatPoints: number,
}

export interface TeleporterDestinationResult extends BaseMoveResult {
  outcome: 'TELEPORTER_DESTINATION';
}

// export interface PortalPromptResult extends BaseMoveResult {
//   outcome: 'PORTAL_DESTINATIONS';
//   portalId: string;
//   destinations: PortalDestinationDto[];
// }

export type MoveOutputDto =
  | SimpleMoveResult
  | WallMoveResult
  | ItemPickedUpResult
  | CombatTriggeredResult
  | TeleporterDestinationResult;
  // | PortalPromptResult;
