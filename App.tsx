
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  Vector2, 
  GameState, 
  EntityType, 
  Bug as BugType, 
  Villager, 
  Entity,
  WeatherType
} from './types';
import { 
  PLAYER_SPEED, 
  WORLD_WIDTH, 
  WORLD_HEIGHT, 
  TILE_SIZE, 
  SPRITES, 
  INITIAL_VILLAGERS,
  INTERACTION_RANGE
} from './constants';
import { getVillagerResponse } from './services/geminiService';

// --- 类型定义扩展 ---
interface Decoration extends Entity {
  lastInteracted: number;
  interactionCount: number;
}

// --- 音效系统 ---
const playSound = (type: 'success' | 'fail' | 'click') => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    if (type === 'success') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'fail') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  } catch (e) {
    // Silent fail if audio context is blocked
  }
};

// --- 天气粒子组件 ---
const WeatherOverlay: React.FC<{ type: WeatherType }> = ({ type }) => {
  const particles = useMemo(() => {
    if (type === WeatherType.SUNNY) return [];
    return Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100 + '%',
      delay: Math.random() * 2 + 's',
      duration: type === WeatherType.RAINY ? (0.5 + Math.random() * 0.5) + 's' : (3 + Math.random() * 2) + 's',
      size: type === WeatherType.RAINY ? '2px' : (2 + Math.random() * 4) + 'px'
    }));
  }, [type]);

  if (type === WeatherType.SUNNY) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[60]">
      <div className={`absolute inset-0 transition-colors duration-[2000ms] ${
        type === WeatherType.RAINY ? 'bg-blue-900/20' : 
        type === WeatherType.SNOWY ? 'bg-white/10' : 
        type === WeatherType.MISTY ? 'bg-gray-400/30 backdrop-blur-[1px]' : ''
      }`} />
      
      {type === WeatherType.RAINY && particles.map(p => (
        <div 
          key={p.id} 
          className="rain-drop" 
          style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration }} 
        />
      ))}
      {type === WeatherType.SNOWY && particles.map(p => (
        <div 
          key={p.id} 
          className="snow-flake" 
          style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration, width: p.size, height: p.size }} 
        />
      ))}
    </div>
  );
};

// --- 动画反馈文字组件 ---
const FloatingText: React.FC<{ text: string; x: number; y: number; color?: string; onComplete: () => void }> = ({ text, x, y, color = 'text-yellow-400', onComplete }) => {
  useEffect(() => {
    const timer = setTimeout(onComplete, 1000);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div 
      className={`absolute z-[100] ${color} font-bold animate-float-up pointer-events-none whitespace-nowrap`}
      style={{ left: x, top: y, fontSize: '14px', textShadow: '2px 2px 0 #000' }}
    >
      {text}
    </div>
  );
};

// --- 优化后的角色组件 (用于村民) ---
const NPCCharacter: React.FC<{ 
  villager: Villager; 
  playerPos: Vector2; 
 }> = ({ villager, playerPos }) => {
  const isNear = Math.sqrt(
    Math.pow(villager.position.x - playerPos.x, 2) + 
    Math.pow(villager.position.y - playerPos.y, 2)
  ) < INTERACTION_RANGE + 40;

  return (
    <div 
      className="absolute flex flex-col items-center" 
      style={{ 
        left: villager.position.x, 
        top: villager.position.y, 
        width: 48, 
        height: 80, 
        zIndex: Math.floor(villager.position.y) 
      }}
    >
      {/* 名字标签 */}
      <div className={`transition-all duration-300 transform ${isNear ? 'opacity-100 -translate-y-2' : 'opacity-0 translate-y-0'}`}>
        <div className="bg-black/80 text-white px-2 py-1 text-[6px] border border-white/20 whitespace-nowrap">
          {villager.name}
        </div>
        <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] border-t-black/80 mx-auto"></div>
      </div>

      <div className="char-idle flex flex-col items-center relative -mt-1">
        {/* 头部 (Emoji) */}
        <div className="text-[36px] leading-none z-10 select-none">
          {villager.sprite}
        </div>
        
        {/* 身体组件 (解决大头浮空感) */}
        <div className="text-[24px] leading-none -mt-4 z-0 opacity-90 select-none">
          🧥
        </div>
      </div>

      {/* 动态像素阴影 */}
      <div className="pixel-shadow w-8 h-2 -mt-1 opacity-30"></div>
    </div>
  );
};

// --- 增强版 HUD 组件 ---
const HUD: React.FC<{ 
  inventoryCount: number; 
  weather: WeatherType;
  onOpenInventory: () => void;
}> = ({ inventoryCount, weather, onOpenInventory }) => {
  const [isBouncing, setIsBouncing] = useState(false);
  const prevCount = useRef(inventoryCount);

  useEffect(() => {
    if (inventoryCount > prevCount.current) {
      setIsBouncing(true);
      const timer = setTimeout(() => setIsBouncing(false), 300);
      prevCount.current = inventoryCount;
      return () => clearTimeout(timer);
    }
    prevCount.current = inventoryCount;
  }, [inventoryCount]);

  const weatherLabel = {
    [WeatherType.SUNNY]: { label: '晴朗', icon: '☀️' },
    [WeatherType.RAINY]: { label: '下雨', icon: '🌧️' },
    [WeatherType.SNOWY]: { label: '下雪', icon: '❄️' },
    [WeatherType.MISTY]: { label: '大雾', icon: '🌫️' },
  }[weather];

  return (
    <div className="fixed top-6 left-6 z-[70] flex flex-col gap-4">
      <div className="pixel-box p-3 flex flex-col gap-2 bg-[#fefce8] min-w-[160px]">
        <div className="flex items-center gap-4">
          <div className="bg-[#4f46e5] p-2 border-2 border-black flex items-center justify-center">
            <span className="text-2xl">🕸️</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[8px] text-gray-400 uppercase tracking-wider">已捕捉</span>
            <div className={`text-xl font-bold text-gray-900 tabular-nums transition-transform duration-100 ${isBouncing ? 'scale-125 text-green-600' : 'scale-100'}`}>
              {inventoryCount} <span className="text-[10px] text-gray-500 font-normal">只</span>
            </div>
          </div>
        </div>
        <div className="border-t-2 border-black/10 pt-2 flex items-center justify-between px-1">
          <span className="text-[8px] text-gray-500 font-bold uppercase tracking-tighter">当前天气</span>
          <div className="flex items-center gap-1">
            <span className="text-xs">{weatherLabel.icon}</span>
            <span className="text-[9px] font-bold text-gray-700">{weatherLabel.label}</span>
          </div>
        </div>
      </div>
      
      <button 
        onClick={() => { playSound('click'); onOpenInventory(); }}
        className="pixel-button w-full px-4 py-3 text-[10px] text-black font-bold group"
      >
        <span className="mr-2 group-hover:scale-110 transition-transform inline-block">🎒</span>
        打开背包
      </button>
    </div>
  );
};

// --- 增强版对话框组件 ---
const DialogueBox: React.FC<{ 
  villager: Villager; 
  text: string; 
  onClose: () => void;
  isThinking: boolean;
  onSendMessage: (msg: string) => void;
}> = ({ villager, text, onClose, isThinking, onSendMessage }) => {
  const [displayedText, setDisplayedText] = useState("");
  const [userInput, setUserInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  
  useEffect(() => {
    setDisplayedText("");
    setIsTyping(true);
    let i = 0;
    const interval = setInterval(() => {
      if (i < text.length) {
        setDisplayedText(prev => prev + text.charAt(i));
        i++;
      } else {
        setIsTyping(false);
        clearInterval(interval);
      }
    }, 40);
    return () => clearInterval(interval);
  }, [text]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (userInput.trim() && !isThinking && !isTyping) {
      playSound('click');
      onSendMessage(userInput.trim());
      setUserInput("");
    }
  };

  return (
    <div className="fixed bottom-10 left-1/2 -translate-x-1/2 w-[95%] max-w-2xl z-[80] dialogue-enter">
      <div className="pixel-box-dark p-6 min-h-[160px] flex flex-col bg-[#262626]">
        <div className="absolute -top-7 left-8 px-4 py-2 bg-[#dc2626] border-x-4 border-t-4 border-black text-white text-[10px] shadow-[4px_0_0_0_rgba(0,0,0,0.3)]">
          {villager.name}
        </div>
        
        <div className="flex gap-6 items-start mb-4">
          <div className="w-20 h-20 bg-[#171717] border-4 border-black flex items-center justify-center text-5xl shrink-0 shadow-inner">
            {villager.sprite}
          </div>
          <div className="flex-1 pt-2">
            <p className={`text-[12px] leading-relaxed tracking-wide ${isTyping ? 'typing-cursor' : ''}`}>
              {isThinking ? "（思考中...）" : displayedText}
            </p>
          </div>
        </div>

        <div className="mt-auto border-t-4 border-white/5 pt-4">
          {!isTyping && !isThinking ? (
            <form onSubmit={handleSubmit} className="flex gap-3">
              <input 
                autoFocus
                className="flex-1 bg-black/40 border-2 border-white/10 p-2 text-[10px] outline-none focus:border-yellow-500 transition-colors placeholder:text-gray-600"
                placeholder="你想说点什么吗？..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
              />
              <button type="submit" className="pixel-button bg-green-500 px-4 text-[9px] hover:bg-green-400">
                发送
              </button>
              <button type="button" onClick={() => { playSound('click'); onClose(); }} className="pixel-button bg-gray-500 px-4 text-[9px] hover:bg-gray-400">
                离开
              </button>
            </form>
          ) : (
            <div className="flex justify-end">
              <span className="text-[8px] text-gray-500 animate-pulse italic">请稍等...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- 主应用组件 ---
export default function App() {
  const [gameState, setGameState] = useState<GameState>({
    playerPos: { x: 400, y: 300 },
    playerDirection: 'down',
    inventory: [],
    activeVillager: null,
    dialogue: null,
    // FIXED: Corrected syntax error where 'boolean' was used as a value.
    isThinking: false,
    weather: WeatherType.SUNNY
  });

  const [villagers] = useState<Villager[]>(INITIAL_VILLAGERS as Villager[]);
  const [bugs, setBugs] = useState<BugType[]>([]);
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [showInventory, setShowInventory] = useState(false);
  const [effects, setEffects] = useState<{ id: number; text: string; x: number; y: number; color?: string }[]>([]);
  const [isShaking, setIsShaking] = useState(false);
  const [isSwinging, setIsSwinging] = useState(false);
  
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const requestRef = useRef<number>(0);

  const bugsRef = useRef<BugType[]>([]);
  const gameStateRef = useRef<GameState>(gameState);
  const decorationsRef = useRef<Decoration[]>([]);

  useEffect(() => { bugsRef.current = bugs; }, [bugs]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { decorationsRef.current = decorations; }, [decorations]);

  // 初始化装饰物
  useEffect(() => {
    const decors: Decoration[] = [];
    const types = ['🌸', '🍄', '🍀', '🌻', '🪵'];
    for (let i = 0; i < 15; i++) {
      decors.push({
        id: `decor-${i}`,
        type: EntityType.DECOR,
        name: '装饰物',
        sprite: types[Math.floor(Math.random() * types.length)],
        position: { 
          x: Math.random() * (WORLD_WIDTH * TILE_SIZE - 48), 
          y: Math.random() * (WORLD_HEIGHT * TILE_SIZE - 48) 
        },
        width: 32,
        height: 32,
        lastInteracted: 0,
        interactionCount: 0
      });
    }
    setDecorations(decors);
  }, []);

  // 天气切换逻辑
  useEffect(() => {
    const changeWeather = () => {
      const weathers = [WeatherType.SUNNY, WeatherType.RAINY, WeatherType.SNOWY, WeatherType.MISTY];
      const newWeather = weathers[Math.floor(Math.random() * weathers.length)];
      setGameState(prev => ({ ...prev, weather: newWeather }));
    };
    const interval = setInterval(changeWeather, 30000);
    return () => clearInterval(interval);
  }, []);

  const addEffect = (text: string, x: number, y: number, color?: string) => {
    const id = Date.now() + Math.random();
    setEffects(prev => [...prev, { id, text, x, y, color }]);
  };

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 200);
  };

  const triggerSwing = () => {
    setIsSwinging(true);
    setTimeout(() => setIsSwinging(false), 200);
  };

  useEffect(() => {
    const spawnBug = () => {
      if (bugsRef.current.length > 12) return;
      const blueprint = SPRITES.BUGS[Math.floor(Math.random() * SPRITES.BUGS.length)];
      const newBug: BugType = {
        id: `bug-${Date.now()}-${Math.random()}`,
        type: EntityType.BUG,
        name: blueprint.species,
        species: blueprint.species,
        rarity: blueprint.rarity as any,
        points: blueprint.points,
        speed: blueprint.speed,
        sprite: blueprint.emoji,
        position: { 
          x: Math.random() * (WORLD_WIDTH * TILE_SIZE - 48), 
          y: Math.random() * (WORLD_HEIGHT * TILE_SIZE - 48) 
        },
        targetPos: { x: 0, y: 0 },
        width: 32,
        height: 32
      };
      setBugs(prev => [...prev, newBug]);
    };
    const interval = setInterval(spawnBug, 3500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const moveBugs = () => {
      setBugs(prev => prev.map(bug => {
        const dx = (Math.random() - 0.5) * bug.speed * 20;
        const dy = (Math.random() - 0.5) * bug.speed * 20;
        return {
          ...bug,
          position: {
            x: Math.max(0, Math.min(WORLD_WIDTH * TILE_SIZE - 32, bug.position.x + dx)),
            y: Math.max(0, Math.min(WORLD_HEIGHT * TILE_SIZE - 32, bug.position.y + dy))
          }
        };
      }));
    };
    const interval = setInterval(moveBugs, 1200);
    return () => clearInterval(interval);
  }, []);

  const update = useCallback(() => {
    setGameState(prev => {
      if (prev.activeVillager) return prev; 
      let dx = 0;
      let dy = 0;
      let dir = prev.playerDirection;
      if (keysPressed.current['ArrowUp'] || keysPressed.current['w']) { dy -= PLAYER_SPEED; dir = 'up'; }
      if (keysPressed.current['ArrowDown'] || keysPressed.current['s']) { dy += PLAYER_SPEED; dir = 'down'; }
      if (keysPressed.current['ArrowLeft'] || keysPressed.current['a']) { dx -= PLAYER_SPEED; dir = 'left'; }
      if (keysPressed.current['ArrowRight'] || keysPressed.current['d']) { dx += PLAYER_SPEED; dir = 'right'; }
      const newX = Math.max(0, Math.min(WORLD_WIDTH * TILE_SIZE - 48, prev.playerPos.x + dx));
      const newY = Math.max(0, Math.min(WORLD_HEIGHT * TILE_SIZE - 48, prev.playerPos.y + dy));
      return {
        ...prev,
        playerPos: { x: newX, y: newY },
        playerDirection: dir as any
      };
    });
    requestRef.current = requestAnimationFrame(update);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.key] = true;
      if (e.key === ' ' || e.key === 'e') {
        handleInteraction();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    requestRef.current = requestAnimationFrame(update);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [update]);

  const handleInteraction = async () => {
    const currentPlayerPos = gameStateRef.current.playerPos;
    const currentInventory = gameStateRef.current.inventory;
    const currentBugs = bugsRef.current;
    const currentDecors = decorationsRef.current;

    triggerSwing();

    const nearbyVillager = villagers.find(v => {
      const dist = Math.sqrt(Math.pow(v.position.x - currentPlayerPos.x, 2) + Math.pow(v.position.y - currentPlayerPos.y, 2));
      return dist < INTERACTION_RANGE;
    });
    if (nearbyVillager) {
      if (gameStateRef.current.activeVillager) return;
      playSound('click');
      setGameState(prev => ({ ...prev, activeVillager: nearbyVillager, isThinking: true }));
      const resp = await getVillagerResponse(nearbyVillager, currentInventory);
      setGameState(prev => ({ ...prev, dialogue: resp, isThinking: false }));
      return;
    }

    const catchableBug = currentBugs.find(b => {
      const dist = Math.sqrt(Math.pow(b.position.x - currentPlayerPos.x, 2) + Math.pow(b.position.y - currentPlayerPos.y, 2));
      return dist < INTERACTION_RANGE;
    });
    if (catchableBug) {
      setBugs(prev => prev.filter(b => b.id !== catchableBug.id));
      setGameState(prev => ({ ...prev, inventory: [...prev.inventory, catchableBug] }));
      playSound('success');
      triggerShake();
      addEffect(`成功捕获! ✨`, catchableBug.position.x, catchableBug.position.y - 20, 'text-yellow-400 scale-125');
      return;
    }

    const nearbyDecorIdx = currentDecors.findIndex(d => {
      const dist = Math.sqrt(Math.pow(d.position.x - currentPlayerPos.x, 2) + Math.pow(d.position.y - currentPlayerPos.y, 2));
      return dist < INTERACTION_RANGE;
    });
    if (nearbyDecorIdx !== -1) {
      const decor = currentDecors[nearbyDecorIdx];
      const newDecors = [...currentDecors];
      newDecors[nearbyDecorIdx] = {
        ...decor,
        lastInteracted: Date.now(),
        interactionCount: decor.interactionCount + 1
      };
      setDecorations(newDecors);
      playSound('click');
      
      const interactionEffects = ['✨', '❤️', '🎶', '💫', '💨'];
      const effectIcon = interactionEffects[Math.floor(Math.random() * interactionEffects.length)];
      addEffect(effectIcon, decor.position.x + 8, decor.position.y - 15);
      return;
    }

    playSound('fail');
    addEffect(`Miss...`, currentPlayerPos.x, currentPlayerPos.y - 40, 'text-gray-400');
  };

  const handleSendMessage = async (msg: string) => {
    if (!gameState.activeVillager) return;
    setGameState(prev => ({ ...prev, isThinking: true }));
    const resp = await getVillagerResponse(gameState.activeVillager, gameState.inventory, msg);
    setGameState(prev => ({ ...prev, dialogue: resp, isThinking: false }));
  };

  return (
    <div className={`relative w-screen h-screen overflow-hidden bg-[#111] flex items-center justify-center ${isShaking ? 'shake' : ''}`}>
      <div 
        className="relative bg-[#33a65e] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] border-4 border-black"
        style={{ 
          width: WORLD_WIDTH * TILE_SIZE, 
          height: WORLD_HEIGHT * TILE_SIZE,
          backgroundImage: `
            linear-gradient(rgba(0,0,0,.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,0,0,.05) 1px, transparent 1px)
          `,
          backgroundSize: `${TILE_SIZE}px ${TILE_SIZE}px`,
          imageRendering: 'pixelated'
        }}
      >
        <WeatherOverlay type={gameState.weather} />

        {decorations.map(d => {
          const isAnimating = Date.now() - d.lastInteracted < 300;
          return (
            <div 
              key={d.id} 
              className={`absolute transition-transform duration-100 ${isAnimating ? 'scale-150 -translate-y-2' : 'scale-100'}`}
              style={{ 
                left: d.position.x, 
                top: d.position.y, 
                width: d.width, 
                height: d.height, 
                zIndex: Math.floor(d.position.y),
                fontSize: '28px'
              }}
            >
              <div className="cursor-pointer select-none hover:scale-110 transition-transform">
                {d.sprite}
              </div>
            </div>
          );
        })}

        <div className="absolute top-[10%] left-[15%] text-4xl opacity-40">🌲</div>
        <div className="absolute top-[70%] left-[80%] text-4xl opacity-40">🌲</div>
        <div className="absolute top-[40%] left-[5%] text-2xl opacity-40">🌸</div>
        <div className="absolute top-[85%] left-[25%] text-2xl opacity-40">🌸</div>
        <div className="absolute top-[15%] left-[75%] text-3xl opacity-40">🍄</div>

        {/* 渲染优化的村民 (NPC) */}
        {villagers.map(v => (
          <NPCCharacter key={v.id} villager={v} playerPos={gameState.playerPos} />
        ))}

        {bugs.map(b => (
          <div key={b.id} className="absolute transition-all duration-1000" style={{ left: b.position.x, top: b.position.y, width: 32, height: 32, zIndex: Math.floor(b.position.y) }}>
            <div className="text-2xl animate-pulse hover:scale-125 transition-transform">{b.sprite}</div>
          </div>
        ))}

        {/* 渲染优化的玩家 */}
        <div
          className="absolute z-50 flex flex-col items-center justify-center transition-none"
          style={{
            left: gameState.playerPos.x,
            top: gameState.playerPos.y - 20, // 调整位置偏移以对齐身体
            width: 48,
            height: 80,
            zIndex: Math.floor(gameState.playerPos.y) + 10
          }}
        >
          {/* 交互提示 */}
          {(villagers.some(v => Math.sqrt(Math.pow(v.position.x - gameState.playerPos.x, 2) + Math.pow(v.position.y - gameState.playerPos.y, 2)) < INTERACTION_RANGE) ||
            bugs.some(b => Math.sqrt(Math.pow(b.position.x - gameState.playerPos.x, 2) + Math.pow(b.position.y - gameState.playerPos.y, 2)) < INTERACTION_RANGE) ||
            decorations.some(d => Math.sqrt(Math.pow(d.position.x - gameState.playerPos.x, 2) + Math.pow(d.position.y - gameState.playerPos.y, 2)) < INTERACTION_RANGE)) && (
            <div className="absolute -top-12 bg-white text-black font-bold px-3 py-1 text-[8px] pixel-box animate-bounce whitespace-nowrap shadow-lg">
              [空格键] 互动/捕捉
            </div>
          )}

          {/* 挥网动画指示器 */}
          {isSwinging && (
            <div className="absolute inset-0 z-10 flex items-center justify-center">
              <div className="success-ring" style={{ width: '80px', height: '80px', top: '0px', left: '-16px' }} />
            </div>
          )}
          
          <div className={`char-idle flex flex-col items-center transition-transform duration-75 ${isSwinging ? 'scale-110' : 'scale-100'}`} style={{ 
            transform: gameState.playerDirection === 'left' ? 'scaleX(-1)' : 'none' 
          }}>
            <div className="text-[40px] leading-none select-none">
              {SPRITES.PLAYER}
            </div>
          </div>
          <div className="pixel-shadow w-8 h-2 mt-auto opacity-30"></div>
        </div>

        {effects.map(eff => (
          <FloatingText 
            key={eff.id} 
            text={eff.text} 
            x={eff.x} 
            y={eff.y} 
            color={eff.color}
            onComplete={() => setEffects(prev => prev.filter(e => e.id !== eff.id))} 
          />
        ))}
      </div>

      <HUD 
        inventoryCount={gameState.inventory.length} 
        weather={gameState.weather}
        onOpenInventory={() => setShowInventory(true)} 
      />

      {gameState.activeVillager && (
        <DialogueBox 
          villager={gameState.activeVillager} 
          text={gameState.dialogue || "..."} 
          isThinking={gameState.isThinking}
          onSendMessage={handleSendMessage}
          onClose={() => setGameState(prev => ({ ...prev, activeVillager: null, dialogue: null }))}
        />
      )}

      {showInventory && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="pixel-box p-8 max-w-lg w-full max-h-[80vh] overflow-hidden flex flex-col bg-[#fffbeb]">
            <h2 className="text-xl mb-6 text-center font-bold text-gray-900 border-b-4 border-black pb-4 flex items-center justify-center gap-3">
              <span className="text-3xl">🎒</span> 捕虫背包
            </h2>
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
              {gameState.inventory.length === 0 ? (
                <div className="text-gray-400 text-center py-20 flex flex-col items-center gap-4">
                  <span className="text-4xl opacity-20">🕳️</span>
                  <p className="text-[10px] italic">背包里空空如也...</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {gameState.inventory.map((b, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-white border-4 border-black/5 hover:bg-yellow-100 transition-colors">
                      <span className="text-3xl shrink-0">{b.sprite}</span>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-gray-800 truncate">{b.species}</div>
                        <div className={`text-[7px] font-bold uppercase mt-1 ${
                          b.rarity === '传说' ? 'text-purple-600' : 
                          b.rarity === '稀有' ? 'text-blue-500' : 'text-gray-400'
                        }`}>
                          {b.rarity}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button 
              onClick={() => { playSound('click'); setShowInventory(false); }}
              className="mt-6 w-full pixel-button bg-red-400 text-black p-4 text-[10px] font-bold"
            >
              继续探索
            </button>
          </div>
        </div>
      )}

      <div className="fixed bottom-6 right-8 text-[8px] text-white/30 text-right space-y-2 pointer-events-none">
        <div className="bg-black/40 p-4 border-2 border-white/5 backdrop-blur-md">
          <p>[W A S D] 或 [方向键] 移动角色</p>
          <p>[空格键] 或 [E] 互动与捕捉</p>
          <p>[回车键] 发