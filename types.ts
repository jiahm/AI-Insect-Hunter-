
export interface Vector2 {
  x: number;
  y: number;
}

export enum EntityType {
  PLAYER = 'PLAYER',
  VILLAGER = 'VILLAGER',
  BUG = 'BUG',
  DECOR = 'DECOR'
}

export enum WeatherType {
  SUNNY = 'SUNNY',
  RAINY = 'RAINY',
  SNOWY = 'SNOWY',
  MISTY = 'MISTY'
}

export interface Entity {
  id: string;
  type: EntityType;
  position: Vector2;
  width: number;
  height: number;
  sprite: string;
  name: string;
}

export interface Villager extends Entity {
  personality: string;
  lastDialogue?: string;
}

export interface Bug extends Entity {
  species: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Legendary';
  points: number;
  speed: number;
  targetPos: Vector2;
}

export interface GameState {
  playerPos: Vector2;
  playerDirection: 'up' | 'down' | 'left' | 'right';
  inventory: Bug[];
  activeVillager: Villager | null;
  dialogue: string | null;
  isThinking: boolean;
  weather: WeatherType;
}
