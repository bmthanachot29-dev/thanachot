import React, { useState } from 'react';
import { CalendarClock, Play, Plus, Trash2 } from 'lucide-react';
import { DAY_NAMES_TH, ZONE_ORDER } from '../data/seedData';
import { FarmState, WateringSchedule, ZoneId } from '../types/farm';
import { formatSimTime } from '../utils/farmHelpers';

interface ScheduleViewProps {
  state: FarmState;
  onAddSchedule: (schedule: Omit<WateringSchedule, 'id'>) => void;
  onUpdateSchedule: (id: string, patch: Partial<WateringSchedule>) => void;
  onDeleteSchedule: (id: string) => void;
  onTriggerScheduleNow: (id: string) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  state,
  onAddSchedule,
  onUpdateSchedule,
  onDeleteSchedule,
  onTriggerScheduleNow,
}) => {
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('07:30');
  const [durationSec, setDurationSec] = useState(40);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [zoneIds, setZoneIds] = useState<ZoneId[]>(['A', 'C']);
  const [skipIfMoist, setSkipIfMoist] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)));
  };

  const toggleZone = (z: ZoneId) => {
    setZoneIds((prev) => (prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z]));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || days.length === 0 || zoneIds.length === 0) return;
    onAddSchedule({
      label: label.trim(),
      time,
      days,
      zoneIds,
      durationSec,
      enabled: true,
      skipIfMoist,
    });
    setLabel('');
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#51665A] mb-1">
            <CalendarClock className="w-4 h-4 text-[#15803D]" />
            <span>
              เวลาจำลองปัจจุบัน: <strong className="text-[#112119] tabular-nums">{DAY_NAMES_TH[state.simDayOfWeek]} {formatSimTime(state.simMinutesOfDay)} น.</strong>
            </span>
          </div>
          <h2 className="text-base font-semibold text-[#112119]">ตารางเวลารดน้ำอัตโนมัติ</h2>
          <p className="text-xs text-[#51665A]">
            กำหนดวัน เวลา โซน และระยะเวลาได้อย่างอิสระ พร้อมปุ่ม “ทดลองรันทันที” เพื่อสาธิตการทำงานในสวน 3D
          </p>
        </div>

        <button
          onClick={() => setFormOpen((v) => !v)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {formOpen ? 'ยกเลิก' : 'เพิ่มตารางรดน้ำ'}
        </button>
      </div>

      {/* Add schedule form */}
      {formOpen && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#15803D]/40 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#112119]">สร้างตารางรดน้ำใหม่</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#51665A] mb-1">ชื่อรอบรดน้ำ</label>
              <input
                type="text"
                required
                placeholder="เช่น รอบเย็นพิเศษวันหยุด"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD9D0] text-sm focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#51665A] mb-1">เวลา (น.)</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD9D0] text-sm tabular-nums focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#51665A] mb-1">ระยะเวลารด (วินาที)</label>
              <input
                type="number"
                min={10}
                max={300}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD9D0] text-sm tabular-nums focus:outline-none focus:border-[#15803D]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#51665A] mb-2">วันทำงาน</label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_NAMES_TH.map((dName, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => toggleDay(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      days.includes(idx)
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#F0F5F2] text-[#42574B] hover:bg-[#E1ECE5]'
                    }`}
                  >
                    {dName}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#51665A] mb-2">โซนเป้าหมาย</label>
              <div className="flex flex-wrap gap-1.5">
                {ZONE_ORDER.map((zid) => (
                  <button
                    type="button"
                    key={zid}
                    onClick={() => toggleZone(zid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      zoneIds.includes(zid)
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-[#F0F5F2] text-[#42574B] hover:bg-[#E1ECE5]'
                    }`}
                  >
                    {state.zones[zid].code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2 text-xs text-[#42574B] cursor-pointer">
              <input
                type="checkbox"
                checked={skipIfMoist}
                onChange={(e) => setSkipIfMoist(e.target.checked)}
                className="accent-[#15803D] w-4 h-4"
              />
              ข้ามโซนนั้นอัตโนมัติหากความชื้นในดินถึงเป้าหมายแล้ว (ช่วยประหยัดน้ำ)
            </label>

            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
            >
              บันทึกตารางเวลา
            </button>
          </div>
        </form>
      )}

      {/* Schedules list */}
      {state.schedules.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-10 text-center">
          <p className="text-sm text-[#51665A] mb-3">ยังไม่มีตารางรดน้ำที่กำหนดไว้</p>
          <button
            onClick={() => setFormOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
          >
            เพิ่มตารางแรก
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.schedules.map((sch) => (
            <div
              key={sch.id}
              className={`bg-white rounded-2xl border p-5 transition-opacity ${
                sch.enabled ? 'border-[#DCE6DF]' : 'border-[#E5ECE7] opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="text-2xl font-bold tabular-nums text-[#112119] leading-none">
                    {sch.time} <span className="text-sm font-normal text-[#51665A]">น.</span>
                  </div>
                  <div className="text-sm font-semibold text-[#112119] mt-1.5">{sch.label}</div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#51665A]">
                  <input
                    type="checkbox"
                    checked={sch.enabled}
                    onChange={(e) => onUpdateSchedule(sch.id, { enabled: e.target.checked })}
                    className="accent-[#15803D] w-4 h-4 cursor-pointer"
                  />
                  {sch.enabled ? 'เปิดใช้' : 'ปิด'}
                </label>
              </div>

              <div className="space-y-1.5 text-xs text-[#51665A] mb-4">
                <div>
                  โซน: <strong className="text-[#112119]">{sch.zoneIds.map((z) => state.zones[z].name).join(', ')}</strong>
                </div>
                <div>
                  วัน: {sch.days.length === 7 ? 'ทุกวัน' : sch.days.map((d) => DAY_NAMES_TH[d]).join(' ')} · ระยะเวลา:{' '}
                  <strong className="text-[#112119] tabular-nums">{sch.durationSec} วินาที</strong>
                </div>
                <div>
                  เงื่อนไขอัจฉริยะ: {sch.skipIfMoist ? 'ข้ามหากดินชุ่มชื้นเพียงพอ' : 'รดน้ำทุกครั้งตามเวลา'}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EDF2EF]">
                <button
                  onClick={() => onTriggerScheduleNow(sch.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F5EE] hover:bg-[#D5ECDF] text-[#15803D] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> ทดลองรันทันที
                </button>
                <button
                  onClick={() => onDeleteSchedule(sch.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-medium transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> ลบ
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
