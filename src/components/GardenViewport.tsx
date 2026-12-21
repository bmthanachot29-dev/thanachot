import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Cpu,
  Droplets,
  Eye,
  EyeOff,
  Gauge,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Thermometer,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { CameraPreset, GardenSceneController, ProjectedLabel } from '../three/GardenScene';
import { FarmState, InspectTarget, ZoneId } from '../types/farm';
import { getMoistureMeta, getZoneAverageMoisture } from '../utils/farmHelpers';

interface GardenViewportProps {
  state: FarmState;
  heightClass?: string;
  compact?: boolean;
  onWaterZone: (zoneId: ZoneId, durationSec?: number) => void;
  onToggleZoneValve: (zoneId: ZoneId) => void;
  onTogglePump: () => void;
  onRefillTank: () => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
  onSetZoneMoisture: (zoneId: ZoneId, moisture: number) => void;
  onToggleRain: () => void;
  onOpenFull3D?: () => void;
}

export const GardenViewport: React.FC<GardenViewportProps> = ({
  state,
  heightClass = 'h-[580px]',
  compact = false,
  onWaterZone,
  onToggleZoneValve,
  onTogglePump,
  onRefillTank,
  onSetPlantMoisture,
  onSetZoneMoisture,
  onToggleRain,
  onOpenFull3D,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GardenSceneController | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [showLabels, setShowLabels] = useState(!compact);
  const [xrayPipes, setXrayPipes] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selected, setSelected] = useState<InspectTarget | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const ctrl = new GardenSceneController(
      mountRef.current,
      state,
      (target) => setSelected(target),
      (nextLabels) => setLabels(nextLabels)
    );
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.updateState(state);
  }, [state]);

  useEffect(() => {
    controllerRef.current?.setXrayPipes(xrayPipes);
  }, [xrayPipes]);

  const handlePreset = (preset: CameraPreset) => controllerRef.current?.setCameraPreset(preset);
  const handleZoomIn = () => controllerRef.current?.zoomBy(0.78);
  const handleZoomOut = () => controllerRef.current?.zoomBy(1.28);

  const tankPct = Math.round((state.tankWaterL / Math.max(1, state.settings.tankCapacityL)) * 100);
  const activeZones = (['A', 'B', 'C', 'D'] as ZoneId[]).filter((z) => state.zones[z].valveOpen);

  const renderInspectorCard = () => {
    if (!selected) return null;

    const closeBtn = (
      <button
        onClick={() => {
          setSelected(null);
          controllerRef.current?.setSelectedTarget(null);
        }}
        className="p-1.5 rounded-lg text-[#51665A] hover:bg-[#EAF1EC] hover:text-[#112119] transition-colors cursor-pointer"
        aria-label="ปิดหน้าต่างข้อมูล"
      >
        <X className="w-4 h-4" />
      </button>
    );

    if (selected.type === 'plant') {
      const plant = state.plants.find((p) => p.id === selected.id);
      if (!plant) return null;
      const meta = getMoistureMeta(plant.moisture);
      const zone = state.zones[plant.zoneId];

      return (
        <div className="canvas-hud-panel rounded-xl p-4 w-72 max-w-[calc(100vw-2rem)] text-[#112119]">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <p className="text-[11px] font-medium text-[#51665A]">{zone.name} · อายุ {plant.ageDays} วัน</p>
              <h4 className="text-base font-semibold leading-tight mt-0.5">{plant.name}</h4>
              <p className="text-xs italic text-[#51665A]">{plant.species}</p>
            </div>
            {closeBtn}
          </div>

          <div className="flex items-end justify-between mb-1.5">
            <span className="text-xs text-[#51665A]">ความชื้นในดินปัจจุบัน</span>
            <span className="text-xl font-bold tabular-nums" style={{ color: meta.color }}>
              {Math.round(plant.moisture)}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#E5ECE7] overflow-hidden mb-1.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.round(plant.moisture)}%`, backgroundColor: meta.color }}
            />
          </div>
          <p className="text-xs font-medium mb-3" style={{ color: meta.textColor }}>
            {meta.label}
          </p>

          <label className="block text-[11px] text-[#51665A] mb-1">
            ทดลองปรับค่าความชื้นจำลอง ({Math.round(plant.moisture)}%)
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(plant.moisture)}
            onChange={(e) => onSetPlantMoisture(plant.id, Number(e.target.value))}
            className="w-full farm-slider mb-3"
          />

          <p className="text-[11px] text-[#51665A] leading-relaxed mb-3">{plant.idealNote}</p>

          <button
            onClick={() => onWaterZone(plant.zoneId, 25)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Droplets className="w-3.5 h-3.5" />
            รดน้ำ {zone.code} (25 วินาที)
          </button>
        </div>
      );
    }

    if (selected.type === 'zone' || selected.type === 'sensor' || selected.type === 'sprinkler') {
      const zid = (selected.zoneId ?? selected.id) as ZoneId;
      const zone = state.zones[zid];
      if (!zone) return null;
      const avg = getZoneAverageMoisture(state.plants, zid);
      const meta = getMoistureMeta(avg);
      const heading =
        selected.type === 'sensor'
          ? `เซนเซอร์ความชื้นดิน (${zone.code})`
          : selected.type === 'sprinkler'
            ? `หัวสปริงเกอร์ (${zone.code})`
            : zone.name;

      return (
        <div className="canvas-hud-panel rounded-xl p-4 w-72 max-w-[calc(100vw-2rem)] text-[#112119]">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <p className="text-[11px] font-medium text-[#51665A]">
                {selected.type === 'sensor' ? 'Soil Moisture Sensor (Analog)' : selected.type === 'sprinkler' ? 'Rotary Sprinkler' : zone.category}
              </p>
              <h4 className="text-base font-semibold leading-tight mt-0.5">{heading}</h4>
            </div>
            {closeBtn}
          </div>

          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#51665A]">ความชื้นเฉลี่ยโซน</span>
            <span className="font-bold text-base tabular-nums" style={{ color: meta.color }}>
              {avg}%
            </span>
          </div>
          <p className="text-[11px] text-[#51665A] mb-3">
            เป้าหมายอัตโนมัติ: {zone.targetMinMoisture}% – {zone.targetMaxMoisture}% · สถานะวาล์ว:{' '}
            <span className="font-semibold text-[#112119]">{zone.valveOpen ? 'เปิดอยู่' : 'ปิด'}</span>
          </p>

          <label className="block text-[11px] text-[#51665A] mb-1">
            ปรับความชื้นทั้งโซน ({avg}%)
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={avg}
            onChange={(e) => onSetZoneMoisture(zid, Number(e.target.value))}
            className="w-full farm-slider mb-3"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onToggleZoneValve(zid)}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                zone.valveOpen
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                  : 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
              }`}
            >
              {zone.valveOpen ? 'ปิดวาล์ว' : 'เปิดวาล์ว'}
            </button>
            <button
              onClick={() => onWaterZone(zid, 25)}
              className="py-2 px-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              รดน้ำ 25 วิ.
            </button>
          </div>
        </div>
      );
    }

    if (selected.type === 'tank') {
      return (
        <div className="canvas-hud-panel rounded-xl p-4 w-72 text-[#112119]">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <p className="text-[11px] font-medium text-[#51665A]">Ultrasonic Level Sensor</p>
              <h4 className="text-base font-semibold">ถังเก็บน้ำหลัก (1,000 ลิตร)</h4>
            </div>
            {closeBtn}
          </div>
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-xs text-[#51665A]">ปริมาณน้ำคงเหลือ</span>
            <span className="text-xl font-bold tabular-nums text-[#0284C7]">
              {Math.round(state.tankWaterL)} ลิตร ({tankPct}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#E5ECE7] overflow-hidden mb-2">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${tankPct}%`,
                backgroundColor: tankPct <= state.settings.tankMinProtectPct ? '#DC2626' : '#0284C7',
              }}
            />
          </div>
          <p className="text-[11px] text-[#51665A] mb-3">
            ระบบจะตัดการทำงานปั๊มน้ำอัตโนมัติเมื่อน้ำต่ำกว่า {state.settings.tankMinProtectPct}%
          </p>
          <button
            onClick={onRefillTank}
            className="w-full py-2 px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            เติมน้ำให้เต็มถัง (100%)
          </button>
        </div>
      );
    }

    if (selected.type === 'pump') {
      return (
        <div className="canvas-hud-panel rounded-xl p-4 w-72 text-[#112119]">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <p className="text-[11px] font-medium text-[#51665A]">DC/AC Water Pump · Relay CH1</p>
              <h4 className="text-base font-semibold">ปั๊มน้ำอัตโนมัติ</h4>
            </div>
            {closeBtn}
          </div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[#51665A]">สถานะปัจจุบัน</span>
            <span className={`font-semibold ${state.pumpOn ? 'text-[#15803D]' : 'text-[#51665A]'}`}>
              {state.emergencyLocked ? 'ถูกล็อกฉุกเฉิน' : state.pumpOn ? 'กำลังทำงาน (ON)' : 'หยุดทำงาน (OFF)'}
            </span>
          </div>
          <p className="text-[11px] text-[#51665A] mb-3">
            โซนที่กำลังจ่ายน้ำ: {activeZones.length > 0 ? activeZones.map((z) => `Zone ${z}`).join(', ') : 'ไม่มี'}
          </p>
          <button
            onClick={onTogglePump}
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-white text-xs font-medium transition-colors cursor-pointer ${
              state.pumpOn ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#15803D] hover:bg-[#166534]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {state.pumpOn ? 'ปิดปั๊มน้ำหลัก' : 'เปิดปั๊มน้ำหลัก'}
          </button>
        </div>
      );
    }

    if (selected.type === 'weather') {
      return (
        <div className="canvas-hud-panel rounded-xl p-4 w-72 text-[#112119]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <p className="text-[11px] font-medium text-[#51665A]">DHT22 · Solar Powered</p>
              <h4 className="text-base font-semibold">สถานีวัดอากาศ</h4>
            </div>
            {closeBtn}
          </div>
          <div className="grid grid-cols-2 gap-3 my-3">
            <div>
              <div className="flex items-center gap-1 text-[11px] text-[#51665A]">
                <Thermometer className="w-3.5 h-3.5 text-[#D97706]" /> อุณหภูมิ
              </div>
              <div className="text-lg font-bold tabular-nums">{state.settings.airTempC.toFixed(1)} °C</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-[#51665A]">
                <Waves className="w-3.5 h-3.5 text-[#0284C7]" /> ความชื้นอากาศ
              </div>
              <div className="text-lg font-bold tabular-nums">{Math.round(state.settings.airHumidityPct)}%</div>
            </div>
          </div>
          <button
            onClick={onToggleRain}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <CloudRain className="w-3.5 h-3.5" />
            {state.settings.rainActive ? 'หยุดจำลองฝนตก' : 'เปิดจำลองฝนตก'}
          </button>
        </div>
      );
    }

    return (
      <div className="canvas-hud-panel rounded-xl p-4 w-72 text-[#112119]">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="text-[11px] font-medium text-[#51665A]">Microcontroller · MQTT Ready</p>
            <h4 className="text-base font-semibold">กล่องควบคุม ESP32</h4>
          </div>
          {closeBtn}
        </div>
        <div className="flex items-center gap-2 text-xs text-[#51665A] mb-2">
          <Cpu className="w-4 h-4 text-[#15803D]" />
          <span>โหมดจำลอง ({state.mode === 'auto' ? 'อัตโนมัติ' : 'ควบคุมเอง'})</span>
        </div>
        <p className="text-[11px] text-[#51665A] leading-relaxed">
          เชื่อมต่อแบบจำลองกับเซนเซอร์ความชื้น 4 ช่อง รีเลย์ปั๊มน้ำ และวาล์วโซลินอยด์ Zone A–D (ยังไม่ได้เชื่อมต่อฮาร์ดแวร์จริง)
        </p>
      </div>
    );
  };

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#DDEEE8]`}>
      {/* Dedicated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected 2D Plant Moisture Labels (no backdrop-filter over WebGL) */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map((lbl) => {
            if (!lbl.visible) return null;
            const meta = getMoistureMeta(lbl.moisture);
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => {
                  const target: InspectTarget = { type: 'plant', id: lbl.id, zoneId: lbl.zoneId };
                  setSelected(target);
                  controllerRef.current?.setSelectedTarget(target);
                }}
                style={{
                  transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -100%)`,
                }}
                className="pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/95 border border-[#CBD9D0] shadow-sm hover:scale-105 transition-transform cursor-pointer whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                <span className="text-[11px] font-medium text-[#112119]">{lbl.name}</span>
                <span className="text-[11px] font-bold tabular-nums" style={{ color: meta.color }}>
                  {lbl.moisture}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Top-left compact scene hint */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="canvas-hud-panel rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs text-[#112119] pointer-events-auto">
          <span className="font-semibold">สวนจำลอง 3 มิติ</span>
          <span className="text-[#8FA396]" aria-hidden="true">·</span>
          <span className="text-[#51665A]">คลิกต้นไม้หรืออุปกรณ์เพื่อตรวจสอบ</span>
        </div>
        {onOpenFull3D && (
          <button
            onClick={onOpenFull3D}
            className="canvas-hud-dark rounded-lg px-3 py-1.5 text-xs font-medium text-white hover:bg-[#173526] transition-colors pointer-events-auto cursor-pointer whitespace-nowrap"
          >
            ขยายเต็มหน้าจอ
          </button>
        )}
      </div>

      {/* Top-right compact moisture legend */}
      {!compact && (
        <div className="hidden md:flex absolute top-3 right-3 canvas-hud-panel rounded-lg px-3 py-1.5 items-center gap-3 text-[11px] text-[#51665A]">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC2626]" /> 0–30% แห้ง</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#D97706]" /> 31–50% ต่ำ</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#16A34A]" /> 51–80% เหมาะสม</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0284C7]" /> 81–100% สูง</span>
        </div>
      )}

      {/* Selected object inspector card */}
      {selected && (
        <div className="absolute top-14 left-3 z-20">{renderInspectorCard()}</div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="canvas-hud-panel rounded-t-lg rounded-b-none px-3 py-1 text-[11px] font-medium text-[#51665A] hover:text-[#112119] flex items-center gap-1 border-b-0 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> แสดงแถบควบคุมกล้อง
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> ซ่อนแถบควบคุม
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="canvas-hud-panel rounded-xl px-2.5 py-2 flex items-center gap-1.5 flex-wrap justify-center">
            <button
              onClick={() => handlePreset('isometric')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-[#15803D]" /> Isometric
            </button>
            <button
              onClick={() => handlePreset('top')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-[#15803D]" /> Top View
            </button>
            <button
              onClick={() => handlePreset('pump')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Gauge className="w-3.5 h-3.5 text-[#0284C7]" /> ปั๊มและถังน้ำ
            </button>

            <span className="h-5 w-px bg-[#DCE6DF] mx-0.5 hidden sm:inline-block" aria-hidden="true" />

            <button
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer"
              title="ซูมเข้า"
              aria-label="ซูมเข้า"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer"
              title="ซูมออก"
              aria-label="ซูมออก"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={() => handlePreset('reset')}
              className="p-1.5 rounded-lg text-[#112119] hover:bg-[#EAF1EC] transition-colors cursor-pointer"
              title="รีเซ็ตมุมกล้อง"
              aria-label="รีเซ็ตมุมกล้อง"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <span className="h-5 w-px bg-[#DCE6DF] mx-0.5 hidden sm:inline-block" aria-hidden="true" />

            <button
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showLabels ? 'bg-[#15803D] text-white' : 'text-[#112119] hover:bg-[#EAF1EC]'
              }`}
            >
              {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              ค่าความชื้น
            </button>
            <button
              onClick={() => setXrayPipes((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                xrayPipes ? 'bg-[#0284C7] text-white' : 'text-[#112119] hover:bg-[#EAF1EC]'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" /> ดูน้ำในท่อ
            </button>
            <button
              onClick={onToggleRain}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                state.settings.rainActive ? 'bg-[#0284C7] text-white' : 'text-[#112119] hover:bg-[#EAF1EC]'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" /> {state.settings.rainActive ? 'ฝนกำลังตก' : 'จำลองฝนตก'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
