import React from 'react';
import { Clock, Menu, OctagonAlert, Pause, Play } from 'lucide-react';
import { DAY_NAMES_TH } from '../data/seedData';
import { FarmState, NavPage } from '../types/farm';
import { formatSimTime } from '../utils/farmHelpers';

interface TopBarProps {
  activePage: NavPage;
  state: FarmState;
  onOpenMobileMenu: () => void;
  onToggleSimulation: () => void;
  onEmergencyStop: () => void;
  onReleaseEmergency: () => void;
}

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'แดชบอร์ดภาพรวม',
  garden3d: 'สวนจำลอง 3 มิติ',
  control: 'ควบคุมการรดน้ำ',
  zones: 'จัดการโซนสวน',
  schedule: 'ตั้งเวลารดน้ำ',
  reports: 'รายงานและสถิติ',
  iot: 'คู่มือ IoT & ฮาร์ดแวร์',
};

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  state,
  onOpenMobileMenu,
  onToggleSimulation,
  onEmergencyStop,
  onReleaseEmergency,
}) => {
  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 border-b border-[#DCE6DF] px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Left: mobile menu + single-line page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#112119] hover:bg-[#EFF5F1] cursor-pointer shrink-0"
          aria-label="เปิดเมนูนำทาง"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold text-[#112119] truncate whitespace-nowrap">
          {PAGE_TITLES[activePage]}
        </h1>
      </div>

      {/* Right: compact simulated clock + play/pause + emergency stop */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#51665A] tabular-nums whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 text-[#15803D]" />
          <span>{DAY_NAMES_TH[state.simDayOfWeek]}</span>
          <span className="font-semibold text-[#112119]">{formatSimTime(state.simMinutesOfDay)} น.</span>
          <span aria-hidden="true">·</span>
          <span>โหมดจำลอง ({state.mode === 'auto' ? 'อัตโนมัติ' : 'ควบคุมเอง'})</span>
        </div>

        <button
          onClick={onToggleSimulation}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6DF] bg-[#F8FBF9] hover:bg-[#ECF3EE] text-xs font-medium text-[#112119] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title={state.settings.isRunning ? 'หยุดการจำลองชั่วคราว' : 'เริ่มการจำลองต่อ'}
        >
          {state.settings.isRunning ? (
            <>
              <Pause className="w-3.5 h-3.5 text-[#51665A]" />
              <span className="hidden md:inline">หยุดชั่วคราว</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-[#15803D]" />
              <span className="hidden md:inline">เริ่มจำลอง</span>
            </>
          )}
        </button>

        {state.emergencyLocked ? (
          <button
            onClick={onReleaseEmergency}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            ปลดล็อกระบบ
          </button>
        ) : (
          <button
            onClick={onEmergencyStop}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <OctagonAlert className="w-3.5 h-3.5 shrink-0" />
            <span>หยุดฉุกเฉิน</span>
          </button>
        )}
      </div>
    </header>
  );
};
