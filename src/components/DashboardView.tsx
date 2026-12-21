import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import {
  AlertTriangle,
  ArrowRight,
  Droplets,
  Sprout,
  Thermometer,
  Waves,
  Zap,
} from 'lucide-react';
import { ZONE_ORDER } from '../data/seedData';
import { FarmState, NavPage, ZoneId } from '../types/farm';
import {
  getEventTypeLabel,
  getMoistureMeta,
  getOverallAverageMoisture,
  getZoneAverageMoisture,
} from '../utils/farmHelpers';
import { GardenViewport } from './GardenViewport';
import { MoistureGauge, WaterTankVisual } from './MoistureGauge';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

interface DashboardViewProps {
  state: FarmState;
  onNavigate: (page: NavPage) => void;
  onWaterZone: (zoneId: ZoneId, durationSec?: number) => void;
  onToggleZoneValve: (zoneId: ZoneId) => void;
  onTogglePump: () => void;
  onRefillTank: () => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
  onSetZoneMoisture: (zoneId: ZoneId, moisture: number) => void;
  onToggleRain: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onWaterZone,
  onToggleZoneValve,
  onTogglePump,
  onRefillTank,
  onSetPlantMoisture,
  onSetZoneMoisture,
  onToggleRain,
}) => {
  const totalPlants = state.plants.length;
  const wateringPlantsCount = state.pumpOn
    ? state.plants.filter((p) => state.zones[p.zoneId].valveOpen).length
    : 0;
  const avgMoisture = getOverallAverageMoisture(state.plants);
  const tankPct = Math.round((state.tankWaterL / Math.max(1, state.settings.tankCapacityL)) * 100);

  const lineData = {
    labels: state.historySnapshots.map((s) => s.timeLabel),
    datasets: [
      {
        label: 'Zone A (ไม้ดอก)',
        data: state.historySnapshots.map((s) => s.zoneA),
        borderColor: '#EC4899',
        backgroundColor: 'rgba(236,72,153,0.08)',
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2.5,
      },
      {
        label: 'Zone B (ไม้ประดับ)',
        data: state.historySnapshots.map((s) => s.zoneB),
        borderColor: '#10B981',
        backgroundColor: 'rgba(16,185,129,0.08)',
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2.5,
      },
      {
        label: 'Zone C (ผักสวนครัว)',
        data: state.historySnapshots.map((s) => s.zoneC),
        borderColor: '#F59E0B',
        backgroundColor: 'rgba(245,158,11,0.08)',
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2.5,
      },
      {
        label: 'Zone D (ไม้ผล)',
        data: state.historySnapshots.map((s) => s.zoneD),
        borderColor: '#0EA5E9',
        backgroundColor: 'rgba(14,165,233,0.08)',
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2.5,
      },
    ],
  };

  const lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { boxWidth: 10, usePointStyle: true, font: { family: 'Noto Sans Thai, sans-serif', size: 11 } },
      },
    },
    scales: {
      y: { min: 0, max: 100, ticks: { callback: (v) => `${v}%`, font: { size: 11 } }, grid: { color: '#EDF2EF' } },
      x: { ticks: { font: { size: 11 } }, grid: { display: false } },
    },
  };

  const zoneUsageData = {
    labels: ZONE_ORDER.map((id) => state.zones[id].code),
    datasets: [
      {
        label: 'ปริมาณน้ำที่ใช้ (ลิตร)',
        data: ZONE_ORDER.map((id) => Number(state.zones[id].totalWaterUsedTodayL.toFixed(1))),
        backgroundColor: ['#EC4899', '#10B981', '#F59E0B', '#0EA5E9'],
        borderRadius: 8,
        barThickness: 28,
      },
    ],
  };

  const barOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (v) => `${v} ล.`, font: { size: 11 } }, grid: { color: '#EDF2EF' } },
      x: { grid: { display: false }, ticks: { font: { size: 12 } } },
    },
  };

  return (
    <div className="space-y-6">
      {/* Alert banner for dry-run protection or emergency lock */}
      {(state.emergencyLocked || state.dryRunAlert) && (
        <div
          className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-4 text-sm ${
            state.emergencyLocked
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4.5 h-4.5 shrink-0" />
            <span className="font-medium">
              {state.emergencyLocked
                ? 'ระบบถูกล็อกจากการกดหยุดฉุกเฉิน ปั๊มน้ำและวาล์วทุกโซนถูกตัดการทำงานแล้ว'
                : state.dryRunAlert}
            </span>
          </div>
          {!state.emergencyLocked && (
            <button
              onClick={onRefillTank}
              className="px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              เติมน้ำถัง
            </button>
          )}
        </div>
      )}

      {/* Top KPI Row (Clean 4-column responsive grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#51665A] mb-3">
            <span>ต้นไม้ทั้งหมดในสวน</span>
            <Sprout className="w-4 h-4 text-[#15803D]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums text-[#112119]">{totalPlants}</span>
            <span className="text-sm text-[#51665A]">ต้น · 4 โซน</span>
          </div>
          <div className="text-xs text-[#51665A] mt-2">
            กำลังได้รับน้ำ:{' '}
            <span className="font-semibold text-[#0284C7] tabular-nums">{wateringPlantsCount} ต้น</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#51665A] mb-3">
            <span>อุณหภูมิและความชื้นอากาศ</span>
            <Thermometer className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold tabular-nums text-[#112119]">
              {state.settings.airTempC.toFixed(1)}°C
            </span>
            <span className="text-base font-medium tabular-nums text-[#0284C7] flex items-center gap-1">
              <Waves className="w-3.5 h-3.5" /> {Math.round(state.settings.airHumidityPct)}%
            </span>
          </div>
          <div className="text-xs text-[#51665A] mt-2">
            เซนเซอร์ DHT22 · {state.settings.rainActive ? 'กำลังจำลองฝนตก' : 'สภาพอากาศปกติ'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#51665A] mb-3">
            <span>สถานะปั๊มน้ำหลัก</span>
            <Zap className={`w-4 h-4 ${state.pumpOn ? 'text-[#15803D]' : 'text-[#7C9083]'}`} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-2xl font-bold ${state.emergencyLocked ? 'text-[#DC2626]' : state.pumpOn ? 'text-[#15803D]' : 'text-[#33443A]'}`}>
              {state.emergencyLocked ? 'ล็อกฉุกเฉิน' : state.pumpOn ? 'กำลังทำงาน' : 'สแตนด์บาย'}
            </span>
            <button
              onClick={onTogglePump}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap ${
                state.pumpOn ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#15803D] hover:bg-[#166534]'
              }`}
            >
              {state.pumpOn ? 'ปิดปั๊ม' : 'เปิดปั๊ม'}
            </button>
          </div>
          <div className="text-xs text-[#51665A] mt-2">
            โหมดควบคุม: {state.mode === 'auto' ? 'อัตโนมัติ (Auto)' : 'ควบคุมเอง (Manual)'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#51665A] mb-3">
            <span>การใช้น้ำสะสมวันนี้</span>
            <Droplets className="w-4 h-4 text-[#0284C7]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums text-[#112119]">
              {state.dailyWaterUsedL.toFixed(1)}
            </span>
            <span className="text-sm text-[#51665A]">ลิตร</span>
          </div>
          <div className="text-xs text-[#51665A] mt-2">
            ถังเก็บน้ำคงเหลือ:{' '}
            <span className="font-semibold tabular-nums" style={{ color: tankPct <= state.settings.tankMinProtectPct ? '#DC2626' : '#0284C7' }}>
              {tankPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Interactive 3D Viewport + Side Gauges */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <GardenViewport
            state={state}
            heightClass="h-[460px] lg:h-[500px]"
            compact
            onWaterZone={onWaterZone}
            onToggleZoneValve={onToggleZoneValve}
            onTogglePump={onTogglePump}
            onRefillTank={onRefillTank}
            onSetPlantMoisture={onSetPlantMoisture}
            onSetZoneMoisture={onSetZoneMoisture}
            onToggleRain={onToggleRain}
            onOpenFull3D={() => onNavigate('garden3d')}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col gap-5">
          {/* Moisture Gauge Card */}
          <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col justify-between">
            <h2 className="text-sm font-semibold text-[#112119] mb-2">ค่าเฉลี่ยความชื้นในดินทั้งสวน</h2>
            <MoistureGauge value={avgMoisture} label="คำนวณจากเซนเซอร์ทั้ง 16 จุด" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 pt-3 border-t border-[#EBF1ED] text-xs">
              {ZONE_ORDER.map((zid) => {
                const avg = getZoneAverageMoisture(state.plants, zid);
                const meta = getMoistureMeta(avg);
                return (
                  <div key={zid} className="flex items-center justify-between">
                    <span className="text-[#51665A]">{state.zones[zid].code}</span>
                    <span className="font-semibold tabular-nums" style={{ color: meta.color }}>
                      {avg}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Water Tank Level Card */}
          <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#112119]">ปริมาณน้ำในถังเก็บน้ำ</h2>
              <button
                onClick={onRefillTank}
                className="text-xs font-medium text-[#0284C7] hover:underline cursor-pointer"
              >
                เติมน้ำเต็มถัง
              </button>
            </div>
            <WaterTankVisual
              currentL={state.tankWaterL}
              capacityL={state.settings.tankCapacityL}
              minProtectPct={state.settings.tankMinProtectPct}
            />
          </div>
        </div>
      </div>

      {/* Real-time Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#112119]">แนวโน้มความชื้นในดินแบบเรียลไทม์</h2>
              <p className="text-xs text-[#51665A]">ติดตามความชื้นเฉลี่ยของโซน A–D ตามเวลาจำลอง</p>
            </div>
          </div>
          <div className="h-64">
            <Line data={lineData} options={lineOptions} />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#112119]">การใช้น้ำแยกตามโซนวันนี้</h2>
            <p className="text-xs text-[#51665A]">หน่วยเป็นลิตร (L)</p>
          </div>
          <div className="h-64">
            <Bar data={zoneUsageData} options={barOptions} />
          </div>
        </div>
      </div>

      {/* Recent Watering History */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#112119]">ประวัติการรดน้ำล่าสุด</h2>
          <button
            onClick={() => onNavigate('reports')}
            className="flex items-center gap-1 text-xs font-medium text-[#15803D] hover:underline cursor-pointer"
          >
            ดูรายงานทั้งหมด <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E7EFEA] text-xs text-[#51665A]">
                <th className="py-2.5 pr-4 font-medium">เวลา</th>
                <th className="py-2.5 pr-4 font-medium">โซน</th>
                <th className="py-2.5 pr-4 font-medium">ประเภท</th>
                <th className="py-2.5 pr-4 font-medium">รายละเอียด</th>
                <th className="py-2.5 pr-4 font-medium text-right">ปริมาณน้ำ</th>
                <th className="py-2.5 font-medium text-right">ความชื้น</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F5F2]">
              {state.logs.slice(0, 6).map((log) => {
                const typeMeta = getEventTypeLabel(log.eventType);
                return (
                  <tr key={log.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-2.5 pr-4 tabular-nums text-[#51665A] whitespace-nowrap">{log.simTimeLabel}</td>
                    <td className="py-2.5 pr-4 font-medium text-[#112119] whitespace-nowrap">{log.zoneName}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap font-medium text-xs" style={{ color: typeMeta.color }}>
                      {typeMeta.label}
                    </td>
                    <td className="py-2.5 pr-4 text-[#42574B]">{log.action}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-[#112119]">
                      {log.waterUsedL > 0 ? `${log.waterUsedL.toFixed(1)} ล.` : '—'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[#51665A]">
                      {log.moistureAfter > 0 ? `${log.moistureBefore}% → ${log.moistureAfter}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
