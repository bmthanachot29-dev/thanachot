import React, { useState } from 'react';
import {
  CloudRain,
  Droplets,
  Flame,
  Gauge,
  OctagonAlert,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  Waves,
  Zap,
} from 'lucide-react';
import { ZONE_ORDER } from '../data/seedData';
import { ControlMode, FarmState, SimulationSettings, ZoneId } from '../types/farm';
import { formatDuration, getMoistureMeta, getZoneAverageMoisture } from '../utils/farmHelpers';

interface ControlCenterViewProps {
  state: FarmState;
  onSetMode: (mode: ControlMode) => void;
  onTogglePump: () => void;
  onToggleZoneValve: (zoneId: ZoneId, durationSec?: number) => void;
  onEmergencyStop: () => void;
  onReleaseEmergency: () => void;
  onRefillTank: (pct?: number) => void;
  onSetTankWaterLevel: (liters: number) => void;
  onUpdateSettings: (patch: Partial<SimulationSettings>) => void;
  onApplyScenario: (scenario: 'hot_dry' | 'rainy' | 'low_tank' | 'balanced') => void;
  onResetDemo: () => void;
}

export const ControlCenterView: React.FC<ControlCenterViewProps> = ({
  state,
  onSetMode,
  onTogglePump,
  onToggleZoneValve,
  onEmergencyStop,
  onReleaseEmergency,
  onRefillTank,
  onSetTankWaterLevel,
  onUpdateSettings,
  onApplyScenario,
  onResetDemo,
}) => {
  const [manualDuration, setManualDuration] = useState(30);
  const tankPct = Math.round((state.tankWaterL / Math.max(1, state.settings.tankCapacityL)) * 100);

  return (
    <div className="space-y-6">
      {/* Mode Selection & Emergency Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE6DF] p-6">
          <h2 className="text-base font-semibold text-[#112119] mb-1">รูปแบบการควบคุมระบบรดน้ำ</h2>
          <p className="text-xs text-[#51665A] mb-4">
            เลือกให้ระบบตรวจสอบความชื้นและรดน้ำอัตโนมัติ หรือสั่งเปิด/ปิดปั๊มน้ำและสปริงเกอร์ด้วยตนเอง
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <button
              onClick={() => onSetMode('auto')}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                state.mode === 'auto'
                  ? 'border-[#15803D] bg-[#ECFDF3]'
                  : 'border-[#DCE6DF] bg-[#F8FBF9] hover:bg-[#EFF5F1]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-[#112119]">โหมดอัตโนมัติ (Automatic)</span>
                <ShieldCheck className={`w-4.5 h-4.5 ${state.mode === 'auto' ? 'text-[#15803D]' : 'text-[#8FA396]'}`} />
              </div>
              <p className="text-xs text-[#51665A] leading-relaxed">
                เปิดปั๊มและวาล์วเฉพาะโซนที่ความชื้นต่ำกว่าค่าเป้าหมาย และตัดไฟอัตโนมัติเมื่อถึงเป้าหมายหรือน้ำในถังต่ำ
              </p>
            </button>

            <button
              onClick={() => onSetMode('manual')}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                state.mode === 'manual'
                  ? 'border-[#0284C7] bg-[#F0F9FF]'
                  : 'border-[#DCE6DF] bg-[#F8FBF9] hover:bg-[#EFF5F1]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-[#112119]">โหมดควบคุมเอง (Manual)</span>
                <Zap className={`w-4.5 h-4.5 ${state.mode === 'manual' ? 'text-[#0284C7]' : 'text-[#8FA396]'}`} />
              </div>
              <p className="text-xs text-[#51665A] leading-relaxed">
                สั่งงานเปิด-ปิดปั๊มน้ำหลัก วาล์วโซน และตั้งเวลารดน้ำเองได้ทันที เหมาะสำหรับการสาธิตและทดสอบระบบ
              </p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#EBF1ED]">
            <div>
              <div className="text-xs text-[#51665A]">ปั๊มน้ำหลัก (Main Water Pump)</div>
              <div className="text-lg font-bold text-[#112119] mt-0.5">
                {state.emergencyLocked
                  ? 'ถูกล็อกฉุกเฉิน'
                  : state.pumpOn
                    ? 'กำลังทำงาน (ON)'
                    : 'หยุดทำงาน (OFF)'}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={onTogglePump}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
                  state.pumpOn
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {state.pumpOn ? 'ปิดปั๊มน้ำหลัก' : 'เปิดปั๊มน้ำหลัก'}
              </button>
            </div>
          </div>
        </div>

        {/* Emergency Stop & Dry-Run Protection Card */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE6DF] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#112119] mb-1">ความปลอดภัยและฉุกเฉิน</h2>
            <p className="text-xs text-[#51665A] mb-4">
              หยุดการทำงานทั้งระบบทันที หรือปรับเกณฑ์ป้องกันปั๊มน้ำไหม้เมื่อระดับน้ำต่ำ
            </p>

            {state.emergencyLocked ? (
              <button
                onClick={onReleaseEmergency}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm transition-colors cursor-pointer mb-4"
              >
                <Play className="w-4 h-4" /> ปลดล็อกระบบกลับมาทำงาน
              </button>
            ) : (
              <button
                onClick={onEmergencyStop}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-sm transition-colors cursor-pointer mb-4"
              >
                <OctagonAlert className="w-4.5 h-4.5" /> หยุดระบบฉุกเฉิน (Emergency Stop)
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-[#EBF1ED]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#51665A]">เกณฑ์ป้องกันน้ำแห้ง (Dry-Run Cutoff)</span>
              <span className="font-bold tabular-nums text-[#DC2626]">{state.settings.tankMinProtectPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={40}
              value={state.settings.tankMinProtectPct}
              onChange={(e) => onUpdateSettings({ tankMinProtectPct: Number(e.target.value) })}
              className="w-full farm-slider sky-slider"
            />
            <p className="text-[11px] text-[#51665A] mt-1.5">
              ตัดการทำงานปั๊มน้ำอัตโนมัติเมื่อปริมาณน้ำต่ำกว่า {Math.round((state.settings.tankMinProtectPct / 100) * state.settings.tankCapacityL)} ลิตร
            </p>
          </div>
        </div>
      </div>

      {/* Per-Zone Sprinkler Manual Controls */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#112119]">ควบคุมสปริงเกอร์รายโซน</h2>
            <p className="text-xs text-[#51665A]">เปิด/ปิดวาล์วโซลินอยด์แต่ละโซน หรือตั้งเวลาถอยหลังรดน้ำด้วยตนเอง</p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#51665A]">ตั้งเวลารดน้ำ:</span>
            {[15, 30, 60, 120].map((sec) => (
              <button
                key={sec}
                onClick={() => setManualDuration(sec)}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer tabular-nums ${
                  manualDuration === sec
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F0F5F2] text-[#42574B] hover:bg-[#E1ECE5]'
                }`}
              >
                {sec < 60 ? `${sec} วิ.` : `${sec / 60} นาที`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {ZONE_ORDER.map((zid) => {
            const z = state.zones[zid];
            const avg = getZoneAverageMoisture(state.plants, zid);
            const meta = getMoistureMeta(avg);

            return (
              <div
                key={zid}
                className={`rounded-xl border p-4 transition-colors ${
                  z.valveOpen && state.pumpOn
                    ? 'border-[#0284C7] bg-[#F0F9FF]'
                    : 'border-[#DCE6DF] bg-[#FAFDFB]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[#112119]">{z.name}</span>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.accentHex }} />
                </div>

                <div className="flex items-baseline justify-between mb-1">
                  <span className="text-xs text-[#51665A]">ความชื้นเฉลี่ย</span>
                  <span className="text-xl font-bold tabular-nums" style={{ color: meta.color }}>
                    {avg}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#E5ECE7] overflow-hidden mb-3">
                  <div className="h-full rounded-full" style={{ width: `${avg}%`, backgroundColor: meta.color }} />
                </div>

                <div className="text-[11px] text-[#51665A] mb-3 h-4 tabular-nums">
                  {z.valveOpen
                    ? z.remainingManualSec > 0
                      ? `กำลังรดน้ำ · เหลือ ${formatDuration(z.remainingManualSec)}`
                      : 'กำลังรดน้ำต่อเนื่อง'
                    : `สถานะวาล์ว: ปิด · เป้าหมาย ${z.targetMinMoisture}–${z.targetMaxMoisture}%`}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onToggleZoneValve(zid)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium text-white transition-colors cursor-pointer ${
                      z.valveOpen ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    {z.valveOpen ? 'ปิดวาล์ว' : 'เปิดต่อเนื่อง'}
                  </button>
                  <button
                    onClick={() => onToggleZoneValve(zid, manualDuration)}
                    className="py-2 px-2 rounded-lg text-xs font-medium bg-[#15803D] hover:bg-[#166534] text-white transition-colors cursor-pointer tabular-nums"
                  >
                    ตั้งเวลา {manualDuration < 60 ? `${manualDuration}วิ` : `${manualDuration / 60}น.`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simulation Environment & Scenario Controls */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#112119]">ตัวจำลองสภาพแวดล้อมสำหรับการเรียนรู้</h2>
            <p className="text-xs text-[#51665A]">
              ปรับค่าอุณหภูมิ ความชื้นอากาศ ระดับน้ำ และสถานการณ์ทดสอบ เพื่อสังเกตการตอบสนองของระบบอัตโนมัติในสวน 3D
            </p>
          </div>
          <button
            onClick={onResetDemo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6DF] text-xs font-medium text-[#42574B] hover:bg-[#EFF5F1] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> รีเซ็ตข้อมูลตัวอย่าง
          </button>
        </div>

        {/* Quick Scenarios */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => onApplyScenario('hot_dry')}
            className="flex items-center gap-2.5 p-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] hover:bg-[#FEF3C7] text-left cursor-pointer transition-colors"
          >
            <Flame className="w-5 h-5 text-[#D97706] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#92400E]">อากาศร้อนจัด · ดินแห้ง</div>
              <div className="text-[11px] text-[#B45309]">ทดสอบปั๊มเปิดอัตโนมัติ</div>
            </div>
          </button>
          <button
            onClick={() => onApplyScenario('rainy')}
            className="flex items-center gap-2.5 p-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-left cursor-pointer transition-colors"
          >
            <CloudRain className="w-5 h-5 text-[#0284C7] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#075985]">จำลองฝนตกชุ่มฉ่ำ</div>
              <div className="text-[11px] text-[#0369A1]">เพิ่มความชื้นและน้ำในถัง</div>
            </div>
          </button>
          <button
            onClick={() => onApplyScenario('low_tank')}
            className="flex items-center gap-2.5 p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-left cursor-pointer transition-colors"
          >
            <Droplets className="w-5 h-5 text-[#DC2626] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#991B1B]">น้ำในถังใกล้หมด (11%)</div>
              <div className="text-[11px] text-[#B91C1C]">ทดสอบตัดปั๊มป้องกันแห้ง</div>
            </div>
          </button>
          <button
            onClick={() => onApplyScenario('balanced')}
            className="flex items-center gap-2.5 p-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-left cursor-pointer transition-colors"
          >
            <Sun className="w-5 h-5 text-[#15803D] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#166534]">สภาพสมดุลปกติ</div>
              <div className="text-[11px] text-[#15803D]">ความชื้นเหมาะสม น้ำ 80%</div>
            </div>
          </button>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#51665A] flex items-center gap-1"><Gauge className="w-3.5 h-3.5" /> อุณหภูมิอากาศ</span>
              <span className="font-bold tabular-nums text-[#112119]">{state.settings.airTempC.toFixed(1)} °C</span>
            </div>
            <input
              type="range"
              min={18}
              max={42}
              step={0.5}
              value={state.settings.airTempC}
              onChange={(e) => onUpdateSettings({ airTempC: Number(e.target.value) })}
              className="w-full farm-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#51665A] flex items-center gap-1"><Waves className="w-3.5 h-3.5" /> ความชื้นอากาศ</span>
              <span className="font-bold tabular-nums text-[#112119]">{Math.round(state.settings.airHumidityPct)}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={95}
              value={state.settings.airHumidityPct}
              onChange={(e) => onUpdateSettings({ airHumidityPct: Number(e.target.value) })}
              className="w-full farm-slider sky-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#51665A]">ระดับน้ำในถังจำลอง</span>
              <span className="font-bold tabular-nums text-[#0284C7]">{tankPct}% ({Math.round(state.tankWaterL)} ล.)</span>
            </div>
            <input
              type="range"
              min={0}
              max={state.settings.tankCapacityL}
              step={10}
              value={Math.round(state.tankWaterL)}
              onChange={(e) => onSetTankWaterLevel(Number(e.target.value))}
              className="w-full farm-slider sky-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#51665A]">ความเร็วการจำลอง</span>
              <span className="font-bold tabular-nums text-[#15803D]">{state.settings.speedMultiplier}x</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([1, 5, 20] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => onUpdateSettings({ speedMultiplier: sp })}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    state.settings.speedMultiplier === sp
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#F0F5F2] text-[#42574B] hover:bg-[#E1ECE5]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
