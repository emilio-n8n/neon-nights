type Listener = (...args: any[]) => void;

export class EventBus {
  private listeners: Map<string, Set<Listener>> = new Map();

  on(event: string, callback: Listener): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback: Listener): void {
    this.listeners.get(event)?.delete(callback);
  }

  emit(event: string, ...args: any[]): void {
    this.listeners.get(event)?.forEach(cb => cb(...args));
  }

  clear(): void {
    this.listeners.clear();
  }
}

// Event name constants
export const Events = {
  PLAYER_STEAL_VEHICLE: 'PLAYER_STEAL_VEHICLE',
  PLAYER_EXIT_VEHICLE: 'PLAYER_EXIT_VEHICLE',
  PLAYER_FIRE_WEAPON: 'PLAYER_FIRE_WEAPON',
  PLAYER_HIT_NPC: 'PLAYER_HIT_NPC',
  PLAYER_DAMAGED: 'PLAYER_DAMAGED',
  PLAYER_KILLED: 'PLAYER_KILLED',
  NPC_HIT: 'NPC_HIT',
  NPC_KILLED: 'NPC_KILLED',
  VEHICLE_COLLISION: 'VEHICLE_COLLISION',
  VEHICLE_DAMAGED: 'VEHICLE_DAMAGED',
  MISSION_STARTED: 'MISSION_STARTED',
  MISSION_COMPLETE: 'MISSION_COMPLETE',
  MISSION_FAILED: 'MISSION_FAILED',
  WANTED_CHANGED: 'WANTED_CHANGED',
  MONEY_CHANGED: 'MONEY_CHANGED',
  HEALTH_CHANGED: 'HEALTH_CHANGED',
  GAME_STATE_CHANGED: 'GAME_STATE_CHANGED',
  WEAPON_PICKED_UP: 'WEAPON_PICKED_UP',
  WEAPON_FIRED: 'WEAPON_FIRED',
} as const;
