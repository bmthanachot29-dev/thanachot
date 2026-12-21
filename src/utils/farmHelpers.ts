import { FarmState, MoistureLevelKey, Plant, WateringEventType, WateringLogEntry, ZoneId } from '../types/farm';

export const STORAGE_KEY = 'smart_farm_3d_state_v1';

export interface MoistureMeta {
  key: MoistureLevelKey;
  label: string;
  shortLabel: string;
  color: string;
  hexInt: number;
  bgSoft: string;
  textColor: string;
}

export function getMoistureMeta(moisture: number): MoistureMeta {
  if (moisture <= 30) {
    return {
      key: 'dry',
      label: 'ดินแห้ง ต้องรดน้ำ',
      shortLabel: 'ดินแห้ง',
      color: '#DC2626',
      hexInt: 0xdc2626,
      bgSoft: 'rgba(220, 38, 38, 0.12)',
      textColor: '#991B1B',
    };
  }
  if (moisture <= 50) {
    return {
      key: 'low',
      label: 'ความชื้นต่ำ',
      shortLabel: 'ต่ำ',
      color: '#D97706',
      hexInt: 0xd97706,
      bgSoft: 'rgba(217, 119, 6, 0.13)',
      textColor: '#92400E',
    };
  }
  if (moisture <= 80) {
    return {
      key: 'optimal',
      label: 'ความชื้นเหมาะสม',
      shortLabel: 'เหมาะสม',
      color: '#16A34A',
      hexInt: 0x16a34a,
      bgSoft: 'rgba(22, 163, 74, 0.12)',
      textColor: '#166534',
    };
  }
  return {
    key: 'high',
    label: 'ความชื้นสูง',
    shortLabel: 'สูง',
    color: '#0284C7',
    hexInt: 0x0284c7,
    bgSoft: 'rgba(2, 132, 199, 0.12)',
    textColor: '#075985',
  };
}

export function getEventTypeLabel(type: WateringEventType): { label: string; color: string } {
  switch (type) {
    case 'auto':
      return { label: 'อัตโนมัติ', color: '#15803D' };
    case 'manual':
      return { label: 'ควบคุมเอง', color: '#0284C7' };
    case 'schedule':
      return { label: 'ตารางเวลา', color: '#7C3AED' };
    case 'dry_run_block':
      return { label: 'ป้องกันน้ำแห้ง', color: '#D97706' };
    case 'emergency_stop':
      return { label: 'หยุดฉุกเฉิน', color: '#DC2626' };
    case 'refill':
      return { label: 'เติมน้ำถัง', color: '#0891B2' };
  }
}

export function formatSimTime(minutesOfDay: number): string {
  const normalized = ((Math.floor(minutesOfDay) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0');
  const mm = String(normalized % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem} วิ.`;
  if (rem === 0) return `${m} นาที`;
  return `${m} นาที ${rem} วิ.`;
}

export function getZoneAverageMoisture(plants: Plant[], zoneId: ZoneId): number {
  const zonePlants = plants.filter((p) => p.zoneId === zoneId);
  if (zonePlants.length === 0) return 0;
  const sum = zonePlants.reduce((acc, p) => acc + p.moisture, 0);
  return Math.round(sum / zonePlants.length);
}

export function getOverallAverageMoisture(plants: Plant[]): number {
  if (plants.length === 0) return 0;
  const sum = plants.reduce((acc, p) => acc + p.moisture, 0);
  return Math.round(sum / plants.length);
}

export function saveFarmState(state: FarmState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadFarmState(): FarmState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FarmState;
    if (!parsed || !Array.isArray(parsed.plants) || !parsed.zones) return null;
    return parsed;
  } catch {
    return null;
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, csvBody: string): void {
  // Include UTF-8 BOM so Thai characters open cleanly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportLogsToCsv(logs: WateringLogEntry[]): void {
  const headers = [
    'รหัสเหตุการณ์',
    'เวลาจำลอง',
    'เวลาบันทึก (ISO)',
    'โซน',
    'ประเภท',
    'รายละเอียดการทำงาน',
    'ระยะเวลา (วินาที)',
    'ปริมาณน้ำ (ลิตร)',
    'ความชื้นก่อน (%)',
    'ความชื้นหลัง (%)',
  ];
  const rows = logs.map((l) => [
    l.id,
    l.simTimeLabel,
    l.timestamp,
    l.zoneName,
    getEventTypeLabel(l.eventType).label,
    l.action,
    l.durationSec,
    l.waterUsedL.toFixed(1),
    l.moistureBefore,
    l.moistureAfter,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerCsvDownload(`smartfarm-watering-logs-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}

export function exportPlantsToCsv(plants: Plant[]): void {
  const headers = ['รหัสต้นไม้', 'ชื่อต้นไม้', 'ชื่อวิทยาศาสตร์', 'โซน', 'ความชื้น (%)', 'สถานะ', 'อายุ (วัน)', 'คำแนะนำ'];
  const rows = plants.map((p) => {
    const meta = getMoistureMeta(p.moisture);
    return [
      p.id,
      p.name,
      p.species,
      `Zone ${p.zoneId}`,
      Math.round(p.moisture),
      meta.label,
      p.ageDays,
      p.idealNote,
    ];
  });
  const csv = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerCsvDownload(`smartfarm-plants-moisture-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
