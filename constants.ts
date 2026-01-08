
export const TILE_SIZE = 48;
export const WORLD_WIDTH = 20; // in tiles
export const WORLD_HEIGHT = 15; // in tiles
export const PLAYER_SPEED = 4;
export const INTERACTION_RANGE = 60;

export const SPRITES = {
  PLAYER: '🚶',
  BUG_NET: '🕸️',
  VILLAGERS: {
    ELDER: '👴',
    LASS: '👧',
    BOY: '👦',
    SAGE: '🧙‍♂️'
  },
  BUGS: [
    { species: '幻彩蝶', emoji: '🦋', rarity: '普通', points: 10, speed: 1.5 },
    { species: '甲壳骑士', emoji: '🪲', rarity: '优秀', points: 25, speed: 1.0 },
    { species: '荧光蚁', emoji: '🐜', rarity: '普通', points: 5, speed: 0.8 },
    { species: '幽灵蛛', emoji: '🕷️', rarity: '稀有', points: 50, speed: 2.5 },
    { species: '蜂后', emoji: '🐝', rarity: '稀有', points: 40, speed: 2.0 },
    { species: '机械蜻蜓', emoji: '🦗', rarity: '传说', points: 100, speed: 3.5 }
  ],
  TILES: {
    GRASS: '#4ade80',
    PATH: '#fbbf24',
    WATER: '#60a5fa',
    TREE: '🌲',
    FLOWER: '🌸'
  }
};

export const INITIAL_VILLAGERS = [
  {
    id: 'v1',
    type: 'VILLAGER',
    name: '柳木长者',
    personality: '睿智且语速缓慢。知晓关于这片森林的许多古老秘密。',
    sprite: SPRITES.VILLAGERS.ELDER,
    position: { x: 300, y: 200 },
    width: 48,
    height: 48
  },
  {
    id: 'v2',
    type: 'VILLAGER',
    name: '少年皮蓬',
    personality: '充满活力的昆虫爱好者。总是想看看你抓到了什么新奇玩意！',
    sprite: SPRITES.VILLAGERS.BOY,
    position: { x: 700, y: 500 },
    width: 48,
    height: 48
  }
];
