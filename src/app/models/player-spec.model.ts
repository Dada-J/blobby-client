export type PlayerSpec = {
  name: string,
  level: number,
  currentLevelExperience: number,
  maxCurrentLevelExperience: number,
  currentEndurance: number,
  endurance: number,
  currentMana: number,
  strength: number,
  dexterity: number,
  madness: number,
  availableStatPoints: number,
}

export interface CombatPlayerUpdate {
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

export interface StatAllocationPayload {
  strengthAdded: number;
  dexterityAdded: number;
  enduranceAdded: number;
}