import { WalletResponse } from "./player-wallet.model";

export type PlayerSpec = {
  name: string,
  level: number,
  currentMana: number,
  currentEndurance: number,
  availableStatPoints: number,
  currentLevelExperience: number,
  maxCurrentLevelExperience: number,
  endurance: number,
  strength: number,
  dexterity: number,
  madness: number,
  spriteKeyMe: string,
  spriteKeyOther: string,
}

export interface PlayerHpEvent {
  currentEndurance: number;
}

export interface CombatPlayerUpdate {
  damageDealt: number;
  damageReceived: number;
  experienceGained: number;
  hasLevelUp: boolean,
  levelUpCount: number,
  statPointsGained: number,
}

export interface PickUpItemPlayerUpdate {
  currentEndurance: number,
  updatedWallet: WalletResponse,
}

export interface StatAllocationPayload {
  strengthAdded: number;
  dexterityAdded: number;
  enduranceAdded: number;
}
