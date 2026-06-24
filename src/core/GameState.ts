export enum GameStateType {
  TITLE = 'TITLE',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
}

export interface GameStateData {
  money: number;
  health: number;
  maxHealth: number;
  wantedLevel: number;
  currentWeapon: string | null;
  isDriving: boolean;
  missionActive: boolean;
  missionName: string;
  missionObjective: string;
  score: number;
}

export function createDefaultGameState(): GameStateData {
  return {
    money: 0,
    health: 100,
    maxHealth: 100,
    wantedLevel: 0,
    currentWeapon: null,
    isDriving: false,
    missionActive: false,
    missionName: '',
    missionObjective: '',
    score: 0,
  };
}
