export type ZoneId = 'A' | 'B' | 'C' | 'D';

export type PlantKind =
  | 'rose'
  | 'marigold'
  | 'lavender'
  | 'hibiscus'
  | 'monstera'
  | 'fern'
  | 'snake'
  | 'aglaonema'
  | 'tomato'
  | 'lettuce'
  | 'basil'
  | 'chili'
  | 'lime'
  | 'orange'
  | 'mango'
  | 'lemon';

export type ControlMode = 'auto' | 'manual';

export type MoistureLevelKey = 'dry' | 'low' | 'optimal' | 'high';

export type NavPage =
  | 'dashboard'
  | 'garden3d'
  | 'control'
  | 'zones'
  | 'schedule'
  | 'reports'
  | 'iot';

export type WateringEventType =
  | 'auto'
  | 'manual'
  | 'schedule'
  | 'dry_run_block'
  | 'emergency_stop'
  | 'refill';

export interface Plant {
  id: string;
  name: string;
  species: string;
  zoneId: ZoneId;
  kind: PlantKind;
  moisture: number; // 0-100 %
  position: { x: number; z: number }; // World coordinates in Three.js scene
  ageDays: number;
  idealNote: string;
}

export interface ZoneConfig {
  id: ZoneId;
  code: string;
  name: string;
  category: string;
  description: string;
  color: string;
  accentHex: string;
  bounds: { x: number; z: number; width: number; depth: number };
  targetMinMoisture: number; // Start watering below this in auto mode
  targetMaxMoisture: number; // Stop watering above this in auto mode
  defaultDurationSec: number; // Default manual / scheduled watering duration (seconds in sim or real demo)
  valveOpen: boolean;
  remainingManualSec: number; // Countdown when manually timed
  flowRateLpm: number; // Liters per minute when valve is open
  totalWaterUsedTodayL: number;
  autoWaterCyclesToday: number;
}

export interface WateringSchedule {
  id: string;
  label: string;
  time: string; // HH:MM (24h)
  days: number[]; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  zoneIds: ZoneId[];
  durationSec: number;
  enabled: boolean;
  skipIfMoist: boolean;
  lastTriggeredKey?: string;
}

export interface WateringLogEntry {
  id: string;
  timestamp: string; // ISO string
  simTimeLabel: string; // e.g., "06:00 น."
  zoneId: ZoneId | 'ALL';
  zoneName: string;
  eventType: WateringEventType;
  action: string;
  durationSec: number;
  waterUsedL: number;
  moistureBefore: number;
  moistureAfter: number;
}

export interface DailyStatPoint {
  dateLabel: string; // e.g. "จ.", "อ."
  avgMoistureA: number;
  avgMoistureB: number;
  avgMoistureC: number;
  avgMoistureD: number;
  waterUsedA: number;
  waterUsedB: number;
  waterUsedC: number;
  waterUsedD: number;
}

export interface MoistureSnapshot {
  timeLabel: string;
  zoneA: number;
  zoneB: number;
  zoneC: number;
  zoneD: number;
  airTemp: number;
  airHumidity: number;
}

export interface SimulationSettings {
  isRunning: boolean;
  speedMultiplier: 1 | 5 | 20;
  airTempC: number;
  airHumidityPct: number;
  evaporationRate: number; // base moisture drop multiplier
  tankCapacityL: number;
  tankMinProtectPct: number; // dry-run protection cutoff
  rainActive: boolean;
}

export interface InspectTarget {
  type: 'plant' | 'zone' | 'tank' | 'pump' | 'sensor' | 'weather' | 'esp32' | 'sprinkler';
  id: string;
  zoneId?: ZoneId;
}

export interface FarmState {
  mode: ControlMode;
  pumpOn: boolean;
  emergencyLocked: boolean;
  dryRunAlert: string | null;
  tankWaterL: number;
  dailyWaterUsedL: number;
  pumpRuntimeTodaySec: number;
  simMinutesOfDay: number; // 0..1439 (e.g., 510 = 08:30)
  simDayOfWeek: number; // 0..6
  plants: Plant[];
  zones: Record<ZoneId, ZoneConfig>;
  schedules: WateringSchedule[];
  logs: WateringLogEntry[];
  historySnapshots: MoistureSnapshot[];
  dailyStats: DailyStatPoint[];
  settings: SimulationSettings;
}
