import { useState } from 'react';
import { ControlCenterView } from './components/ControlCenterView';
import { DashboardView } from './components/DashboardView';
import { GardenViewport } from './components/GardenViewport';
import { IotGuideView } from './components/IotGuideView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ZonesView } from './components/ZonesView';
import { ZONE_ORDER } from './data/seedData';
import { useFarmSimulation } from './hooks/useFarmSimulation';
import { NavPage } from './types/farm';
import { getMoistureMeta, getZoneAverageMoisture } from './utils/farmHelpers';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sim = useFarmSimulation();
  const { state } = sim;

  return (
    <div className="min-h-screen flex bg-[#F3F7F4] text-[#112119]">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pumpOn={state.pumpOn}
        emergencyLocked={state.emergencyLocked}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          state={state}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleSimulation={() => sim.updateSettings({ isRunning: !state.settings.isRunning })}
          onEmergencyStop={sim.emergencyStop}
          onReleaseEmergency={sim.releaseEmergencyLock}
        />

        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={setActivePage}
              onWaterZone={sim.waterZoneNow}
              onToggleZoneValve={(z) => sim.toggleZoneValve(z)}
              onTogglePump={sim.togglePump}
              onRefillTank={() => sim.refillTank(100)}
              onSetPlantMoisture={sim.setPlantMoisture}
              onSetZoneMoisture={sim.setZoneMoisture}
              onToggleRain={() => sim.updateSettings({ rainActive: !state.settings.rainActive })}
            />
          )}

          {activePage === 'garden3d' && (
            <div className="space-y-4">
              <GardenViewport
                state={state}
                heightClass="h-[calc(100vh-200px)] min-h-[520px]"
                onWaterZone={sim.waterZoneNow}
                onToggleZoneValve={(z) => sim.toggleZoneValve(z)}
                onTogglePump={sim.togglePump}
                onRefillTank={() => sim.refillTank(100)}
                onSetPlantMoisture={sim.setPlantMoisture}
                onSetZoneMoisture={sim.setZoneMoisture}
                onToggleRain={() => sim.updateSettings({ rainActive: !state.settings.rainActive })}
              />

              {/* Quick zone strip below full 3D canvas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ZONE_ORDER.map((zid) => {
                  const z = state.zones[zid];
                  const avg = getZoneAverageMoisture(state.plants, zid);
                  const meta = getMoistureMeta(avg);
                  return (
                    <div
                      key={zid}
                      className="bg-white rounded-xl border border-[#DCE6DF] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#112119] truncate">{z.name}</div>
                        <div className="text-xs tabular-nums mt-0.5" style={{ color: meta.color }}>
                          ความชื้น {avg}% · {meta.shortLabel}
                        </div>
                      </div>
                      <button
                        onClick={() => sim.toggleZoneValve(zid)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer shrink-0 transition-colors ${
                          z.valveOpen ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#0284C7] hover:bg-[#0369A1]'
                        }`}
                      >
                        {z.valveOpen ? 'ปิดน้ำ' : 'เปิดน้ำ'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activePage === 'control' && (
            <ControlCenterView
              state={state}
              onSetMode={sim.setMode}
              onTogglePump={sim.togglePump}
              onToggleZoneValve={sim.toggleZoneValve}
              onEmergencyStop={sim.emergencyStop}
              onReleaseEmergency={sim.releaseEmergencyLock}
              onRefillTank={sim.refillTank}
              onSetTankWaterLevel={sim.setTankWaterLevel}
              onUpdateSettings={sim.updateSettings}
              onApplyScenario={sim.applyScenario}
              onResetDemo={sim.resetDemoData}
            />
          )}

          {activePage === 'zones' && (
            <ZonesView
              state={state}
              onUpdateZoneConfig={sim.updateZoneConfig}
              onWaterZoneNow={sim.waterZoneNow}
              onSetPlantMoisture={sim.setPlantMoisture}
            />
          )}

          {activePage === 'schedule' && (
            <ScheduleView
              state={state}
              onAddSchedule={sim.addSchedule}
              onUpdateSchedule={sim.updateSchedule}
              onDeleteSchedule={sim.deleteSchedule}
              onTriggerScheduleNow={sim.triggerScheduleNow}
            />
          )}

          {activePage === 'reports' && <ReportsView state={state} />}

          {activePage === 'iot' && <IotGuideView state={state} />}
        </main>
      </div>

      {/* Subtle Toast notification */}
      {sim.toastMessage && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium max-w-sm ${
            sim.toastMessage.tone === 'danger'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : sim.toastMessage.tone === 'warn'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : sim.toastMessage.tone === 'success'
                  ? 'bg-[#ECFDF3] border-[#BBF7D0] text-[#166534]'
                  : 'bg-white border-[#DCE6DF] text-[#112119]'
          }`}
        >
          {sim.toastMessage.text}
        </div>
      )}
    </div>
  );
}
