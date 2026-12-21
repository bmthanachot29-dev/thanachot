import React from 'react';
import { Droplets, SlidersHorizontal } from 'lucide-react';
import { ZONE_ORDER } from '../data/seedData';
import { FarmState, ZoneConfig, ZoneId } from '../types/farm';
import { getMoistureMeta, getZoneAverageMoisture } from '../utils/farmHelpers';

interface ZonesViewProps {
  state: FarmState;
  onUpdateZoneConfig: (
    zoneId: ZoneId,
    patch: Partial<Pick<ZoneConfig, 'targetMinMoisture' | 'targetMaxMoisture' | 'defaultDurationSec' | 'flowRateLpm'>>
  ) => void;
  onWaterZoneNow: (zoneId: ZoneId, durationSec?: number) => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
}

export const ZonesView: React.FC<ZonesViewProps> = ({
  state,
  onUpdateZoneConfig,
  onWaterZoneNow,
  onSetPlantMoisture,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#112119]">การจัดการแปลงปลูกทั้ง 4 โซน</h2>
          <p className="text-xs text-[#51665A] mt-0.5">
            ตั้งค่าเกณฑ์ความชื้นเป้าหมาย (เริ่มรดน้ำ / หยุดรดน้ำ) ระยะเวลารดน้ำ และปรับค่าทดลองของต้นไม้แต่ละต้นได้แยกอิสระ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#51665A]">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> 0–30% ดินแห้ง</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> 31–50% ต่ำ</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> 51–80% เหมาะสม</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> 81–100% สูง</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {ZONE_ORDER.map((zid) => {
          const zone = state.zones[zid];
          const plants = state.plants.filter((p) => p.zoneId === zid);
          const avg = getZoneAverageMoisture(state.plants, zid);
          const meta = getMoistureMeta(avg);

          return (
            <div key={zid} className="bg-white rounded-2xl border border-[#DCE6DF] p-6 flex flex-col gap-5">
              {/* Zone Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#51665A]">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: zone.accentHex }} />
                    <span>{zone.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{zone.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>ใช้น้ำวันนี้ {zone.totalWaterUsedTodayL.toFixed(1)} ล.</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#112119] mt-1">{zone.name}</h3>
                  <p className="text-xs text-[#51665A] mt-0.5 leading-relaxed">{zone.description}</p>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-3xl font-bold tabular-nums leading-none" style={{ color: meta.color }}>
                    {avg}%
                  </div>
                  <div className="text-[11px] font-medium mt-1" style={{ color: meta.textColor }}>
                    {meta.shortLabel}
                  </div>
                </div>
              </div>

              {/* Zone Threshold Sliders */}
              <div className="rounded-xl bg-[#F6FAF7] border border-[#E4EDE7] p-4 space-y-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#112119]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>เกณฑ์ควบคุมอัตโนมัติ</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#51665A]">เริ่มรดเมื่อต่ำกว่า</span>
                      <span className="font-bold tabular-nums text-[#D97706]">{zone.targetMinMoisture}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={Math.max(20, zone.targetMaxMoisture - 10)}
                      value={zone.targetMinMoisture}
                      onChange={(e) => onUpdateZoneConfig(zid, { targetMinMoisture: Number(e.target.value) })}
                      className="w-full farm-slider"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#51665A]">หยุดรดเมื่อถึง</span>
                      <span className="font-bold tabular-nums text-[#15803D]">{zone.targetMaxMoisture}%</span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(85, zone.targetMinMoisture + 10)}
                      max={92}
                      value={zone.targetMaxMoisture}
                      onChange={(e) => onUpdateZoneConfig(zid, { targetMaxMoisture: Number(e.target.value) })}
                      className="w-full farm-slider"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#51665A]">ระยะเวลารดมาตรฐาน</span>
                      <span className="font-bold tabular-nums text-[#112119]">{zone.defaultDurationSec} วิ.</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={120}
                      step={5}
                      value={zone.defaultDurationSec}
                      onChange={(e) => onUpdateZoneConfig(zid, { defaultDurationSec: Number(e.target.value) })}
                      className="w-full farm-slider sky-slider"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => onWaterZoneNow(zid, zone.defaultDurationSec)}
                      className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Droplets className="w-3.5 h-3.5" />
                      รดน้ำโซน {zid} ({zone.defaultDurationSec} วิ.)
                    </button>
                  </div>
                </div>
              </div>

              {/* Plant List inside Zone */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#112119]">ต้นไม้ในโซน ({plants.length} ต้น)</div>
                <div className="divide-y divide-[#EDF2EF]">
                  {plants.map((plant) => {
                    const pm = getMoistureMeta(plant.moisture);
                    return (
                      <div key={plant.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[#112119] truncate">{plant.name}</span>
                            <span className="text-xs font-bold tabular-nums sm:hidden" style={{ color: pm.color }}>
                              {Math.round(plant.moisture)}%
                            </span>
                          </div>
                          <div className="text-[11px] text-[#51665A] truncate">{plant.idealNote}</div>
                        </div>

                        <div className="flex items-center gap-3 w-full sm:w-48 shrink-0">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(plant.moisture)}
                            onChange={(e) => onSetPlantMoisture(plant.id, Number(e.target.value))}
                            className="flex-1 farm-slider"
                          />
                          <span className="hidden sm:inline-block w-10 text-right text-xs font-bold tabular-nums" style={{ color: pm.color }}>
                            {Math.round(plant.moisture)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
