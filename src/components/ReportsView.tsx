import React, { useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  type ChartOptions,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { Download } from 'lucide-react';
import { ZONE_ORDER } from '../data/seedData';
import { FarmState, WateringEventType, ZoneId } from '../types/farm';
import {
  exportLogsToCsv,
  exportPlantsToCsv,
  formatDuration,
  getEventTypeLabel,
  getZoneAverageMoisture,
} from '../utils/farmHelpers';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend);

interface ReportsViewProps {
  state: FarmState;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ state }) => {
  const [zoneFilter, setZoneFilter] = useState<'ALL' | ZoneId>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | WateringEventType>('ALL');

  const filteredLogs = useMemo(() => {
    return state.logs.filter((l) => {
      if (zoneFilter !== 'ALL' && l.zoneId !== zoneFilter && l.zoneId !== 'ALL') return false;
      if (typeFilter !== 'ALL' && l.eventType !== typeFilter) return false;
      return true;
    });
  }, [state.logs, zoneFilter, typeFilter]);

  const dailyMoistureData = {
    labels: state.dailyStats.map((d) => d.dateLabel),
    datasets: [
      { label: 'Zone A (ไม้ดอก)', data: state.dailyStats.map((d) => d.avgMoistureA), borderColor: '#EC4899', tension: 0.3, borderWidth: 2 },
      { label: 'Zone B (ไม้ประดับ)', data: state.dailyStats.map((d) => d.avgMoistureB), borderColor: '#10B981', tension: 0.3, borderWidth: 2 },
      { label: 'Zone C (ผักสวนครัว)', data: state.dailyStats.map((d) => d.avgMoistureC), borderColor: '#F59E0B', tension: 0.3, borderWidth: 2 },
      { label: 'Zone D (ไม้ผล)', data: state.dailyStats.map((d) => d.avgMoistureD), borderColor: '#0EA5E9', tension: 0.3, borderWidth: 2 },
    ],
  };

  const dailyWaterBarData = {
    labels: state.dailyStats.map((d) => d.dateLabel),
    datasets: [
      { label: 'Zone A', data: state.dailyStats.map((d) => d.waterUsedA), backgroundColor: '#EC4899', borderRadius: 4 },
      { label: 'Zone B', data: state.dailyStats.map((d) => d.waterUsedB), backgroundColor: '#10B981', borderRadius: 4 },
      { label: 'Zone C', data: state.dailyStats.map((d) => d.waterUsedC), backgroundColor: '#F59E0B', borderRadius: 4 },
      { label: 'Zone D', data: state.dailyStats.map((d) => d.waterUsedD), backgroundColor: '#0EA5E9', borderRadius: 4 },
    ],
  };

  const shareDoughnutData = {
    labels: ZONE_ORDER.map((z) => state.zones[z].name),
    datasets: [
      {
        data: ZONE_ORDER.map((z) => Number(state.zones[z].totalWaterUsedTodayL.toFixed(1))),
        backgroundColor: ['#EC4899', '#10B981', '#F59E0B', '#0EA5E9'],
        borderWidth: 0,
      },
    ],
  };

  const lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 10, font: { size: 11 } } } },
    scales: {
      y: { min: 20, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: '#EDF2EF' } },
      x: { grid: { display: false } },
    },
  };

  const stackedOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, ticks: { callback: (v) => `${v} ล.` }, grid: { color: '#EDF2EF' } },
    },
  };

  const totalWeeklyL = state.dailyStats.reduce(
    (sum, d) => sum + d.waterUsedA + d.waterUsedB + d.waterUsedC + d.waterUsedD,
    0
  );

  return (
    <div className="space-y-6">
      {/* Header + Export buttons */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#112119]">รายงานและสถิติประสิทธิภาพการใช้น้ำ</h2>
          <p className="text-xs text-[#51665A]">
            สรุปข้อมูลย้อนหลัง 7 วัน · เวลาทำงานปั๊มวันนี้ {formatDuration(state.pumpRuntimeTodaySec)} · ปริมาณน้ำรายสัปดาห์ {totalWeeklyL.toFixed(0)} ลิตร
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportPlantsToCsv(state.plants)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE6DF] bg-[#F8FBF9] hover:bg-[#ECF3EE] text-xs font-medium text-[#112119] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#15803D]" /> ส่งออกความชื้นต้นไม้ CSV
          </button>
          <button
            onClick={() => exportLogsToCsv(state.logs)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> ส่งออกประวัติการรดน้ำ CSV
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <h3 className="text-sm font-semibold text-[#112119] mb-3">กราฟความชื้นในดินเฉลี่ยรายวัน (7 วัน)</h3>
          <div className="h-64">
            <Line data={dailyMoistureData} options={lineOptions} />
          </div>
        </div>
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <h3 className="text-sm font-semibold text-[#112119] mb-3">กราฟปริมาณการใช้น้ำสะสมรายวัน (ลิตร)</h3>
          <div className="h-64">
            <Bar data={dailyWaterBarData} options={stackedOptions} />
          </div>
        </div>
      </div>

      {/* Zone Efficiency Summary + Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-[#112119] mb-3">สัดส่วนการใช้น้ำวันนี้</h3>
          <div className="h-56 flex items-center justify-center">
            <Doughnut
              data={shareDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <h3 className="text-sm font-semibold text-[#112119] mb-3">รายงานประสิทธิภาพการใช้น้ำแยกตามโซน</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[520px]">
              <thead>
                <tr className="border-b border-[#E7EFEA] text-xs text-[#51665A]">
                  <th className="py-2 pr-3 font-medium">โซน</th>
                  <th className="py-2 pr-3 font-medium text-right">ความชื้นปัจจุบัน</th>
                  <th className="py-2 pr-3 font-medium text-right">เป้าหมาย</th>
                  <th className="py-2 pr-3 font-medium text-right">น้ำที่ใช้ (ลิตร)</th>
                  <th className="py-2 pr-3 font-medium text-right">รอบอัตโนมัติ</th>
                  <th className="py-2 font-medium text-right">อัตราไหล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5F2] tabular-nums">
                {ZONE_ORDER.map((zid) => {
                  const z = state.zones[zid];
                  const avg = getZoneAverageMoisture(state.plants, zid);
                  return (
                    <tr key={zid}>
                      <td className="py-3 pr-3 font-medium text-[#112119]">{z.name}</td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#15803D]">{avg}%</td>
                      <td className="py-3 pr-3 text-right text-[#51665A]">{z.targetMinMoisture}–{z.targetMaxMoisture}%</td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#0284C7]">{z.totalWaterUsedTodayL.toFixed(1)} ล.</td>
                      <td className="py-3 pr-3 text-right text-[#42574B]">{z.autoWaterCyclesToday} รอบ</td>
                      <td className="py-3 text-right text-[#51665A]">{z.flowRateLpm} ล./นาที</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Filterable Pump & Watering History */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-semibold text-[#112119]">ประวัติการเปิดปั๊มน้ำและการทำงานทั้งหมด</h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as 'ALL' | ZoneId)}
              className="px-3 py-1.5 rounded-lg border border-[#CBD9D0] text-xs bg-white text-[#112119]"
            >
              <option value="ALL">ทุกโซน</option>
              {ZONE_ORDER.map((z) => (
                <option key={z} value={z}>{state.zones[z].code}</option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | WateringEventType)}
              className="px-3 py-1.5 rounded-lg border border-[#CBD9D0] text-xs bg-white text-[#112119]"
            >
              <option value="ALL">ทุกประเภทเหตุการณ์</option>
              <option value="auto">อัตโนมัติ</option>
              <option value="manual">ควบคุมเอง</option>
              <option value="schedule">ตารางเวลา</option>
              <option value="dry_run_block">ป้องกันน้ำแห้ง</option>
              <option value="emergency_stop">หยุดฉุกเฉิน</option>
              <option value="refill">เติมน้ำถัง</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E7EFEA] text-xs text-[#51665A]">
                <th className="py-2.5 pr-4 font-medium">เวลาจำลอง</th>
                <th className="py-2.5 pr-4 font-medium">โซน</th>
                <th className="py-2.5 pr-4 font-medium">ประเภท</th>
                <th className="py-2.5 pr-4 font-medium">รายละเอียด</th>
                <th className="py-2.5 pr-4 font-medium text-right">ระยะเวลา</th>
                <th className="py-2.5 pr-4 font-medium text-right">ปริมาณน้ำ</th>
                <th className="py-2.5 font-medium text-right">ความชื้นก่อน → หลัง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F5F2] tabular-nums">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#51665A]">
                    ไม่พบรายการที่ตรงกับตัวกรองที่เลือก
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const tm = getEventTypeLabel(log.eventType);
                  return (
                    <tr key={log.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-2.5 pr-4 text-[#51665A] whitespace-nowrap">{log.simTimeLabel}</td>
                      <td className="py-2.5 pr-4 font-medium text-[#112119] whitespace-nowrap">{log.zoneName}</td>
                      <td className="py-2.5 pr-4 text-xs font-semibold whitespace-nowrap" style={{ color: tm.color }}>
                        {tm.label}
                      </td>
                      <td className="py-2.5 pr-4 text-[#42574B]">{log.action}</td>
                      <td className="py-2.5 pr-4 text-right text-[#51665A]">
                        {log.durationSec > 0 ? `${log.durationSec} วิ.` : '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-right text-[#112119]">
                        {log.waterUsedL > 0 ? `${log.waterUsedL.toFixed(1)} ล.` : '—'}
                      </td>
                      <td className="py-2.5 text-right text-[#51665A]">
                        {log.moistureAfter > 0 ? `${log.moistureBefore}% → ${log.moistureAfter}%` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
