import React from 'react';
import {
  BarChart3,
  Box,
  CalendarClock,
  Cpu,
  LayoutDashboard,
  Map as MapIcon,
  Sliders,
  Sprout,
  X,
} from 'lucide-react';
import { NavPage } from '../types/farm';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pumpOn: boolean;
  emergencyLocked: boolean;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'แดชบอร์ดภาพรวม', icon: LayoutDashboard },
  { id: 'garden3d', label: 'สวนจำลอง 3 มิติ', icon: Box },
  { id: 'control', label: 'ควบคุมการรดน้ำ', icon: Sliders },
  { id: 'zones', label: 'จัดการโซนสวน', icon: MapIcon },
  { id: 'schedule', label: 'ตั้งเวลารดน้ำ', icon: CalendarClock },
  { id: 'reports', label: 'รายงานและสถิติ', icon: BarChart3 },
  { id: 'iot', label: 'คู่มือ IoT & ฮาร์ดแวร์', icon: Cpu },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  pumpOn,
  emergencyLocked,
}) => {
  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-[#DCE6DF]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#E7EFEA] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#112119] truncate leading-tight">
              AquaFlora 3D
            </div>
            <div className="text-[11px] text-[#51665A] truncate leading-tight">
              ฟาร์มอัจฉริยะจำลอง
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#51665A] hover:bg-[#EFF5F1] cursor-pointer"
          aria-label="ปิดเมนู"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#E9F5EE] text-[#15803D]'
                  : 'text-[#42574B] hover:bg-[#F3F7F4] hover:text-[#112119]'
              }`}
            >
              <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-[#15803D]' : 'text-[#667B6E]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Honest simulation mode notice at bottom */}
      <div className="p-4 border-t border-[#E7EFEA] shrink-0 space-y-2.5">
        <div className="rounded-xl bg-[#F4F8F5] border border-[#DCE6DF] p-3">
          <div className="text-[11px] font-semibold text-[#112119] mb-1">
            โหมดจำลอง (Simulation)
          </div>
          <p className="text-[11px] text-[#51665A] leading-relaxed">
            ยังไม่ได้เชื่อมต่อฮาร์ดแวร์ ESP32 จริง ข้อมูลบันทึกใน LocalStorage
          </p>
        </div>

        <div className="flex items-center justify-between text-xs px-1">
          <span className="text-[#51665A]">ปั๊มน้ำหลัก</span>
          <span
            className={`font-semibold ${
              emergencyLocked
                ? 'text-[#DC2626]'
                : pumpOn
                  ? 'text-[#15803D]'
                  : 'text-[#51665A]'
            }`}
          >
            {emergencyLocked ? 'ล็อกฉุกเฉิน' : pumpOn ? 'กำลังทำงาน' : 'ปิดอยู่'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block w-62 shrink-0 h-screen sticky top-0 z-30">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#112119]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
};
