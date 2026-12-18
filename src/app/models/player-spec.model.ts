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
}

export interface CombatPlayerUpdate {
  currentMana: number;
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
  availableStatPoints: number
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