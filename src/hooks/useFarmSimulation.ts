import { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialFarmState, ZONE_ORDER } from '../data/seedData';
import {
  ControlMode,
  FarmState,
  SimulationSettings,
  WateringEventType,
  WateringLogEntry,
  WateringSchedule,
  ZoneConfig,
  ZoneId,
} from '../types/farm';
import {
  formatSimTime,
  getZoneAverageMoisture,
  loadFarmState,
  saveFarmState,
} from '../utils/farmHelpers';

interface ActiveZoneSession {
  eventType: WateringEventType;
  startedAtMs: number;
  simSeconds: number;
  waterUsedL: number;
  moistureBefore: number;
  label: string;
}

const makeLogId = () => `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export function useFarmSimulation() {
  const [state, setState] = useState<FarmState>(() => loadFarmState() ?? createInitialFarmState());
  const [toastMessage, setToastMessage] = useState<{ text: string; tone: 'info' | 'success' | 'warn' | 'danger' } | null>(null);

  const sessionsRef = useRef<Partial<Record<ZoneId, ActiveZoneSession>>>({});
  const dryRunLoggedRef = useRef(false);
  const snapshotCounterRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'warn' | 'danger' = 'info') => {
    setToastMessage({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 4200);
  }, []);

  // Save to localStorage periodically when state changes
  useEffect(() => {
    const id = window.setTimeout(() => saveFarmState(state), 250);
    return () => window.clearTimeout(id);
  }, [state]);

  // Main real-time simulation loop (1s interval)
  useEffect(() => {
    if (!state.settings.isRunning) return;

    const timer = window.setInterval(() => {
      setState((prev) => {
        if (!prev.settings.isRunning) return prev;

        const dtScale = prev.settings.speedMultiplier;
        const tankCapacity = prev.settings.tankCapacityL;
        const minReserveL = (prev.settings.tankMinProtectPct / 100) * tankCapacity;

        // Advance simulated clock gently
        const nextSimMinutesRaw = prev.simMinutesOfDay + 0.12 * dtScale;
        const wrappedDay = nextSimMinutesRaw >= 1440;
        const nextSimMinutes = wrappedDay ? nextSimMinutesRaw % 1440 : nextSimMinutesRaw;
        const nextSimDay = wrappedDay ? (prev.simDayOfWeek + 1) % 7 : prev.simDayOfWeek;
        const simTimeStr = formatSimTime(nextSimMinutes);

        // Clone zones and plants
        const nextZones: Record<ZoneId, ZoneConfig> = {
          A: { ...prev.zones.A },
          B: { ...prev.zones.B },
          C: { ...prev.zones.C },
          D: { ...prev.zones.D },
        };
        const nextPlants = prev.plants.map((p) => ({ ...p }));
        const nextLogs: WateringLogEntry[] = [...prev.logs];
        const nextSchedules = prev.schedules.map((s) => ({ ...s }));

        let nextTankL = prev.tankWaterL;
        let nextDailyWaterL = prev.dailyWaterUsedL;
        let nextPumpRuntime = prev.pumpRuntimeTodaySec;
        let nextPumpOn = prev.pumpOn;
        let nextDryRunAlert = prev.dryRunAlert;

        // Gently fluctuate air temperature & humidity around current value based on simulated time of day
        const hour = nextSimMinutes / 60;
        const diurnalOffset = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 0.04;
        const targetHumidityBias = prev.settings.rainActive ? 0.35 : -diurnalOffset * 1.4;
        const nextAirTemp = Number(
          Math.max(18, Math.min(43, prev.settings.airTempC + diurnalOffset * (prev.settings.rainActive ? -0.6 : 1))).toFixed(1)
        );
        const nextAirHumidity = Number(
          Math.max(25, Math.min(96, prev.settings.airHumidityPct + targetHumidityBias)).toFixed(0)
        );

        const pushLog = (entry: Omit<WateringLogEntry, 'id' | 'timestamp'>) => {
          nextLogs.unshift({
            ...entry,
            id: makeLogId(),
            timestamp: new Date().toISOString(),
          });
          if (nextLogs.length > 80) nextLogs.length = 80;
        };

        const closeSession = (zoneId: ZoneId, customAction?: string) => {
          const session = sessionsRef.current[zoneId];
          if (!session) return;
          const after = getZoneAverageMoisture(nextPlants, zoneId);
          pushLog({
            simTimeLabel: `${simTimeStr} น.`,
            zoneId,
            zoneName: nextZones[zoneId].name,
            eventType: session.eventType,
            action: customAction ?? session.label,
            durationSec: Math.max(1, Math.round(session.simSeconds)),
            waterUsedL: Number(session.waterUsedL.toFixed(1)),
            moistureBefore: session.moistureBefore,
            moistureAfter: after,
          });
          delete sessionsRef.current[zoneId];
        };

        // 1. Check schedules if not emergency locked
        if (!prev.emergencyLocked) {
          for (const sch of nextSchedules) {
            if (!sch.enabled) continue;
            if (!sch.days.includes(nextSimDay)) continue;
            if (sch.time !== simTimeStr) continue;
            const triggerKey = `${nextSimDay}-${sch.time}`;
            if (sch.lastTriggeredKey === triggerKey) continue;

            sch.lastTriggeredKey = triggerKey;
            const lowTank = nextTankL <= minReserveL;
            if (lowTank) {
              nextDryRunAlert = `ระบบป้องกันน้ำแห้งทำงาน: น้ำในถังเหลือ ${Math.round((nextTankL / tankCapacity) * 100)}% ข้ามตาราง "${sch.label}"`;
              pushLog({
                simTimeLabel: `${simTimeStr} น.`,
                zoneId: 'ALL',
                zoneName: 'ทุกโซน',
                eventType: 'dry_run_block',
                action: `ข้ามตาราง "${sch.label}" เนื่องจากระดับน้ำต่ำ`,
                durationSec: 0,
                waterUsedL: 0,
                moistureBefore: 0,
                moistureAfter: 0,
              });
              continue;
            }

            let startedAny = false;
            for (const zid of sch.zoneIds) {
              const avg = getZoneAverageMoisture(nextPlants, zid);
              if (sch.skipIfMoist && avg >= nextZones[zid].targetMaxMoisture) continue;
              nextZones[zid].valveOpen = true;
              nextZones[zid].remainingManualSec = sch.durationSec;
              if (!sessionsRef.current[zid]) {
                sessionsRef.current[zid] = {
                  eventType: 'schedule',
                  startedAtMs: Date.now(),
                  simSeconds: 0,
                  waterUsedL: 0,
                  moistureBefore: avg,
                  label: `รดน้ำตามตาราง "${sch.label}"`,
                };
              }
              startedAny = true;
            }
            if (startedAny) nextPumpOn = true;
          }
        }

        // 2. Natural evaporation / rain gain for each plant
        const tempFactor = Math.max(0.45, (nextAirTemp - 16) / 14);
        const humidityFactor = Math.max(0.35, (100 - nextAirHumidity) / 48);
        const evapBase = 0.085 * tempFactor * humidityFactor * prev.settings.evaporationRate * dtScale;

        for (const plant of nextPlants) {
          if (prev.settings.rainActive) {
            plant.moisture = Math.min(98, plant.moisture + 0.55 * dtScale);
          } else {
            const kindJitter = 0.85 + ((plant.id.charCodeAt(plant.id.length - 1) % 5) * 0.08);
            plant.moisture = Math.max(5, plant.moisture - evapBase * kindJitter);
          }
        }

        // 3. Dry-run tank protection check
        const tankLow = nextTankL <= minReserveL;
        if (tankLow) {
          const hadOpen = ZONE_ORDER.some((z) => nextZones[z].valveOpen) || nextPumpOn;
          if (hadOpen) {
            for (const z of ZONE_ORDER) {
              if (nextZones[z].valveOpen) {
                closeSession(z, `หยุดอัตโนมัติ (ป้องกันน้ำในถังแห้ง)`);
                nextZones[z].valveOpen = false;
                nextZones[z].remainingManualSec = 0;
              }
            }
            nextPumpOn = false;
            nextDryRunAlert = `ระบบป้องกันปั๊มน้ำแห้งทำงาน: ปริมาณน้ำเหลือ ${Math.round(nextTankL)} ลิตร (${Math.round((nextTankL / tankCapacity) * 100)}%) กรุณาเติมน้ำ`;
            if (!dryRunLoggedRef.current) {
              dryRunLoggedRef.current = true;
              pushLog({
                simTimeLabel: `${simTimeStr} น.`,
                zoneId: 'ALL',
                zoneName: 'ถังเก็บน้ำและปั๊ม',
                eventType: 'dry_run_block',
                action: 'ตัดการทำงานปั๊มน้ำอัตโนมัติ ป้องกันปั๊มไหม้จากน้ำแห้ง',
                durationSec: 0,
                waterUsedL: 0,
                moistureBefore: 0,
                moistureAfter: 0,
              });
            }
          }
        } else {
          dryRunLoggedRef.current = false;
          if (nextDryRunAlert && nextTankL > minReserveL + 30) {
            nextDryRunAlert = null;
          }
        }

        // 4. Automatic mode hysteresis controller
        if (prev.mode === 'auto' && !prev.emergencyLocked && !tankLow) {
          let anyZoneWantsWater = false;
          for (const zid of ZONE_ORDER) {
            const z = nextZones[zid];
            const avg = getZoneAverageMoisture(nextPlants, zid);

            // If zone has an active timed schedule run, respect its timer too
            if (z.remainingManualSec > 0) {
              anyZoneWantsWater = true;
              continue;
            }

            if (!z.valveOpen && avg < z.targetMinMoisture) {
              z.valveOpen = true;
              z.autoWaterCyclesToday += 1;
              sessionsRef.current[zid] = {
                eventType: 'auto',
                startedAtMs: Date.now(),
                simSeconds: 0,
                waterUsedL: 0,
                moistureBefore: avg,
                label: `รดน้ำอัตโนมัติ (ความชื้นต่ำกว่า ${z.targetMinMoisture}%)`,
              };
              anyZoneWantsWater = true;
            } else if (z.valveOpen && avg >= z.targetMaxMoisture) {
              z.valveOpen = false;
              closeSession(zid, `รดน้ำอัตโนมัติสำเร็จ (ถึงเป้าหมาย ${z.targetMaxMoisture}%)`);
            } else if (z.valveOpen) {
              anyZoneWantsWater = true;
            }
          }
          nextPumpOn = anyZoneWantsWater;
        }

        // 5. Decrement active timed zones (Manual timer or Scheduled run)
        if (!prev.emergencyLocked) {
          for (const zid of ZONE_ORDER) {
            const z = nextZones[zid];
            if (z.remainingManualSec > 0 && z.valveOpen && nextPumpOn) {
              z.remainingManualSec = Math.max(0, z.remainingManualSec - 1 * dtScale);
              if (z.remainingManualSec === 0) {
                z.valveOpen = false;
                closeSession(zid);
              }
            }
          }
        }

        // 6. Apply actual watering flow when pump & zone valve are open
        const activeValves = ZONE_ORDER.filter((z) => nextZones[z].valveOpen);
        if (nextPumpOn && activeValves.length === 0 && prev.mode === 'auto') {
          nextPumpOn = false;
        }

        if (nextPumpOn && !tankLow && !prev.emergencyLocked && activeValves.length > 0) {
          nextPumpRuntime += dtScale;
          for (const zid of activeValves) {
            const z = nextZones[zid];
            // Liters used per second of simulation time
            const flowLps = (z.flowRateLpm / 60) * dtScale;
            const actualUsed = Math.min(nextTankL, flowLps);
            nextTankL = Math.max(0, nextTankL - actualUsed);
            nextDailyWaterL += actualUsed;
            z.totalWaterUsedTodayL += actualUsed;

            // Increase soil moisture for plants in this zone
            const gain = 1.65 * dtScale;
            for (const p of nextPlants) {
              if (p.zoneId === zid) {
                p.moisture = Math.min(96, p.moisture + gain);
              }
            }

            if (sessionsRef.current[zid]) {
              sessionsRef.current[zid]!.simSeconds += dtScale;
              sessionsRef.current[zid]!.waterUsedL += actualUsed;
            }
          }
        }

        // 7. Rain slightly refills tank via rainwater harvesting
        if (prev.settings.rainActive && nextTankL < tankCapacity) {
          nextTankL = Math.min(tankCapacity, nextTankL + 0.9 * dtScale);
        }

        // 8. Push rolling history snapshots periodically
        let nextHistory = prev.historySnapshots;
        snapshotCounterRef.current += 1;
        if (snapshotCounterRef.current >= 5) {
          snapshotCounterRef.current = 0;
          const snap = {
            timeLabel: simTimeStr,
            zoneA: getZoneAverageMoisture(nextPlants, 'A'),
            zoneB: getZoneAverageMoisture(nextPlants, 'B'),
            zoneC: getZoneAverageMoisture(nextPlants, 'C'),
            zoneD: getZoneAverageMoisture(nextPlants, 'D'),
            airTemp: nextAirTemp,
            airHumidity: nextAirHumidity,
          };
          nextHistory = [...prev.historySnapshots.slice(-11), snap];
        }

        // Update today's summary in dailyStats (last entry)
        const nextDailyStats = prev.dailyStats.map((d, idx) =>
          idx === prev.dailyStats.length - 1
            ? {
                ...d,
                avgMoistureA: getZoneAverageMoisture(nextPlants, 'A'),
                avgMoistureB: getZoneAverageMoisture(nextPlants, 'B'),
                avgMoistureC: getZoneAverageMoisture(nextPlants, 'C'),
                avgMoistureD: getZoneAverageMoisture(nextPlants, 'D'),
                waterUsedA: Math.round(nextZones.A.totalWaterUsedTodayL),
                waterUsedB: Math.round(nextZones.B.totalWaterUsedTodayL),
                waterUsedC: Math.round(nextZones.C.totalWaterUsedTodayL),
                waterUsedD: Math.round(nextZones.D.totalWaterUsedTodayL),
              }
            : d
        );

        return {
          ...prev,
          pumpOn: nextPumpOn,
          dryRunAlert: nextDryRunAlert,
          tankWaterL: Number(nextTankL.toFixed(1)),
          dailyWaterUsedL: Number(nextDailyWaterL.toFixed(1)),
          pumpRuntimeTodaySec: nextPumpRuntime,
          simMinutesOfDay: nextSimMinutes,
          simDayOfWeek: nextSimDay,
          plants: nextPlants,
          zones: nextZones,
          schedules: nextSchedules,
          logs: nextLogs,
          historySnapshots: nextHistory,
          dailyStats: nextDailyStats,
          settings: {
            ...prev.settings,
            airTempC: nextAirTemp,
            airHumidityPct: nextAirHumidity,
          },
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [state.settings.isRunning]);

  // --- Controls ---

  const setMode = useCallback((mode: ControlMode) => {
    setState((prev) => ({
      ...prev,
      mode,
    }));
    showToast(mode === 'auto' ? 'เปลี่ยนเป็นโหมดอัตโนมัติ (Automatic Mode)' : 'เปลี่ยนเป็นโหมดควบคุมเอง (Manual Mode)', 'info');
  }, [showToast]);

  const togglePump = useCallback(() => {
    setState((prev) => {
      if (prev.emergencyLocked) {
        showToast('ระบบถูกล็อกฉุกเฉินอยู่ กรุณากดปลดล็อกก่อนเปิดปั๊มน้ำ', 'danger');
        return prev;
      }
      const minReserveL = (prev.settings.tankMinProtectPct / 100) * prev.settings.tankCapacityL;
      const turningOn = !prev.pumpOn;
      if (turningOn && prev.tankWaterL <= minReserveL) {
        showToast('ไม่สามารถเปิดปั๊มน้ำได้: ระดับน้ำในถังต่ำกว่าเกณฑ์ป้องกัน', 'warn');
        return {
          ...prev,
          dryRunAlert: `ระบบป้องกันปั๊มน้ำแห้งทำงาน: กรุณาเติมน้ำในถังก่อนเปิดปั๊ม`,
        };
      }
      const nextLogs = [
        {
          id: makeLogId(),
          timestamp: new Date().toISOString(),
          simTimeLabel: `${formatSimTime(prev.simMinutesOfDay)} น.`,
          zoneId: 'ALL' as const,
          zoneName: 'ปั๊มน้ำหลัก',
          eventType: 'manual' as const,
          action: turningOn ? 'เปิดปั๊มน้ำหลักด้วยตนเอง' : 'ปิดปั๊มน้ำหลักด้วยตนเอง',
          durationSec: 0,
          waterUsedL: 0,
          moistureBefore: 0,
          moistureAfter: 0,
        },
        ...prev.logs,
      ].slice(0, 80);

      showToast(turningOn ? 'เปิดปั๊มน้ำหลักแล้ว' : 'ปิดปั๊มน้ำหลักแล้ว', turningOn ? 'success' : 'info');
      return {
        ...prev,
        mode: turningOn && prev.mode === 'auto' ? 'manual' : prev.mode,
        pumpOn: turningOn,
        logs: nextLogs,
      };
    });
  }, [showToast]);

  const toggleZoneValve = useCallback((zoneId: ZoneId, durationSec?: number) => {
    setState((prev) => {
      if (prev.emergencyLocked) {
        showToast('ระบบถูกล็อกฉุกเฉินอยู่ กรุณาปลดล็อกระบบก่อนสั่งงาน', 'danger');
        return prev;
      }
      const minReserveL = (prev.settings.tankMinProtectPct / 100) * prev.settings.tankCapacityL;
      const z = prev.zones[zoneId];
      const turningOn = !z.valveOpen;

      if (turningOn && prev.tankWaterL <= minReserveL) {
        showToast('ระดับน้ำในถังต่ำเกินไป ไม่สามารถเปิดสปริงเกอร์ได้', 'warn');
        return {
          ...prev,
          dryRunAlert: `ระดับน้ำในถังต่ำกว่า ${prev.settings.tankMinProtectPct}% ระบบป้องกันปั๊มแห้งไม่อนุญาตให้เปิดวาล์ว`,
        };
      }

      const nextZones = {
        ...prev.zones,
        [zoneId]: {
          ...z,
          valveOpen: turningOn,
          remainingManualSec: turningOn ? (durationSec ?? 0) : 0,
        },
      };

      const nextLogs = [...prev.logs];
      if (turningOn) {
        sessionsRef.current[zoneId] = {
          eventType: 'manual',
          startedAtMs: Date.now(),
          simSeconds: 0,
          waterUsedL: 0,
          moistureBefore: getZoneAverageMoisture(prev.plants, zoneId),
          label: durationSec ? `เปิดสปริงเกอร์ ${z.name} (${durationSec} วิ.)` : `เปิดสปริงเกอร์ ${z.name} ด้วยตนเอง`,
        };
        showToast(`เปิดสปริงเกอร์ ${z.name}${durationSec ? ` ตั้งเวลา ${durationSec} วินาที` : ''}`, 'success');
      } else {
        const session = sessionsRef.current[zoneId];
        if (session) {
          nextLogs.unshift({
            id: makeLogId(),
            timestamp: new Date().toISOString(),
            simTimeLabel: `${formatSimTime(prev.simMinutesOfDay)} น.`,
            zoneId,
            zoneName: z.name,
            eventType: session.eventType,
            action: `ปิดสปริงเกอร์ ${z.name}`,
            durationSec: Math.max(1, Math.round(session.simSeconds)),
            waterUsedL: Number(session.waterUsedL.toFixed(1)),
            moistureBefore: session.moistureBefore,
            moistureAfter: getZoneAverageMoisture(prev.plants, zoneId),
          });
          delete sessionsRef.current[zoneId];
        }
        showToast(`ปิดสปริงเกอร์ ${z.name} แล้ว`, 'info');
      }

      const anyOpen = ZONE_ORDER.some((id) => nextZones[id].valveOpen);
      return {
        ...prev,
        mode: turningOn ? 'manual' : prev.mode,
        pumpOn: turningOn ? true : anyOpen ? prev.pumpOn : false,
        zones: nextZones,
        logs: nextLogs.slice(0, 80),
      };
    });
  }, [showToast]);

  const emergencyStop = useCallback(() => {
    setState((prev) => {
      const nextZones: Record<ZoneId, ZoneConfig> = {
        A: { ...prev.zones.A, valveOpen: false, remainingManualSec: 0 },
        B: { ...prev.zones.B, valveOpen: false, remainingManualSec: 0 },
        C: { ...prev.zones.C, valveOpen: false, remainingManualSec: 0 },
        D: { ...prev.zones.D, valveOpen: false, remainingManualSec: 0 },
      };
      sessionsRef.current = {};
      return {
        ...prev,
        pumpOn: false,
        emergencyLocked: true,
        zones: nextZones,
        logs: [
          {
            id: makeLogId(),
            timestamp: new Date().toISOString(),
            simTimeLabel: `${formatSimTime(prev.simMinutesOfDay)} น.`,
            zoneId: 'ALL' as const,
            zoneName: 'ทุกระบบ',
            eventType: 'emergency_stop' as const,
            action: 'กดปุ่มหยุดฉุกเฉิน ตัดไฟปั๊มและปิดวาล์วทุกโซน',
            durationSec: 0,
            waterUsedL: 0,
            moistureBefore: 0,
            moistureAfter: 0,
          },
          ...prev.logs,
        ].slice(0, 80),
      };
    });
    showToast('หยุดฉุกเฉิน! ตัดการทำงานปั๊มน้ำและปิดวาล์วทุกโซนเรียบร้อย', 'danger');
  }, [showToast]);

  const releaseEmergencyLock = useCallback(() => {
    setState((prev) => ({ ...prev, emergencyLocked: false }));
    showToast('ปลดล็อกระบบฉุกเฉินแล้ว พร้อมกลับมาทำงานตามปกติ', 'success');
  }, [showToast]);

  const waterZoneNow = useCallback((zoneId: ZoneId, durationSec = 25) => {
    setState((prev) => {
      if (prev.emergencyLocked) {
        showToast('ระบบถูกล็อกฉุกเฉินอยู่ กรุณาปลดล็อกก่อน', 'danger');
        return prev;
      }
      const minReserveL = (prev.settings.tankMinProtectPct / 100) * prev.settings.tankCapacityL;
      if (prev.tankWaterL <= minReserveL) {
        showToast('ระดับน้ำในถังต่ำเกินไป กรุณาเติมน้ำก่อน', 'warn');
        return prev;
      }
      const z = prev.zones[zoneId];
      sessionsRef.current[zoneId] = {
        eventType: 'manual',
        startedAtMs: Date.now(),
        simSeconds: 0,
        waterUsedL: 0,
        moistureBefore: getZoneAverageMoisture(prev.plants, zoneId),
        label: `สั่งรดน้ำด่วน ${z.name} (${durationSec} วิ.)`,
      };
      showToast(`เริ่มรดน้ำ ${z.name} เป็นเวลา ${durationSec} วินาที`, 'success');
      return {
        ...prev,
        pumpOn: true,
        zones: {
          ...prev.zones,
          [zoneId]: {
            ...z,
            valveOpen: true,
            remainingManualSec: durationSec,
          },
        },
      };
    });
  }, [showToast]);

  const updateZoneConfig = useCallback((zoneId: ZoneId, patch: Partial<Pick<ZoneConfig, 'targetMinMoisture' | 'targetMaxMoisture' | 'defaultDurationSec' | 'flowRateLpm' | 'name'>>) => {
    setState((prev) => ({
      ...prev,
      zones: {
        ...prev.zones,
        [zoneId]: { ...prev.zones[zoneId], ...patch },
      },
    }));
  }, []);

  const setPlantMoisture = useCallback((plantId: string, moisture: number) => {
    setState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === plantId ? { ...p, moisture: Math.max(0, Math.min(100, moisture)) } : p)),
    }));
  }, []);

  const setZoneMoisture = useCallback((zoneId: ZoneId, moisture: number) => {
    const clamped = Math.max(0, Math.min(100, moisture));
    setState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.zoneId === zoneId ? { ...p, moisture: clamped } : p)),
    }));
  }, []);

  const refillTank = useCallback((targetPct = 100) => {
    setState((prev) => {
      const targetL = Math.round((targetPct / 100) * prev.settings.tankCapacityL);
      const added = Math.max(0, targetL - prev.tankWaterL);
      dryRunLoggedRef.current = false;
      showToast(`เติมน้ำเข้าถังแล้ว (${Math.round(targetL)} / ${prev.settings.tankCapacityL} ลิตร)`, 'success');
      return {
        ...prev,
        tankWaterL: targetL,
        dryRunAlert: targetPct > prev.settings.tankMinProtectPct ? null : prev.dryRunAlert,
        logs: [
          {
            id: makeLogId(),
            timestamp: new Date().toISOString(),
            simTimeLabel: `${formatSimTime(prev.simMinutesOfDay)} น.`,
            zoneId: 'ALL' as const,
            zoneName: 'ถังเก็บน้ำ',
            eventType: 'refill' as const,
            action: `เติมน้ำเข้าถังเก็บน้ำ (+${added.toFixed(0)} ลิตร)`,
            durationSec: 0,
            waterUsedL: 0,
            moistureBefore: 0,
            moistureAfter: 0,
          },
          ...prev.logs,
        ].slice(0, 80),
      };
    });
  }, [showToast]);

  const setTankWaterLevel = useCallback((liters: number) => {
    setState((prev) => ({
      ...prev,
      tankWaterL: Math.max(0, Math.min(prev.settings.tankCapacityL, liters)),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<SimulationSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const applyScenario = useCallback((scenario: 'hot_dry' | 'rainy' | 'low_tank' | 'balanced') => {
    setState((prev) => {
      if (scenario === 'hot_dry') {
        showToast('จำลองสถานการณ์: อากาศร้อนจัด ดินแห้งทุกโซน', 'warn');
        return {
          ...prev,
          plants: prev.plants.map((p) => ({ ...p, moisture: 18 + Math.round(Math.random() * 11) })),
          settings: { ...prev.settings, airTempC: 37.8, airHumidityPct: 36, evaporationRate: 2.0, rainActive: false },
        };
      }
      if (scenario === 'rainy') {
        showToast('จำลองสถานการณ์: ฝนตกชุ่มฉ่ำ กำลังเก็บน้ำฝนเข้าถัง', 'info');
        return {
          ...prev,
          settings: { ...prev.settings, airTempC: 24.5, airHumidityPct: 86, evaporationRate: 0.6, rainActive: true },
        };
      }
      if (scenario === 'low_tank') {
        showToast('จำลองสถานการณ์: น้ำในถังใกล้หมด (11%) เพื่อทดสอบระบบป้องกันปั๊มแห้ง', 'warn');
        return {
          ...prev,
          tankWaterL: Math.round(prev.settings.tankCapacityL * 0.11),
          plants: prev.plants.map((p) => (p.zoneId === 'A' ? { ...p, moisture: 24 } : p)),
          settings: { ...prev.settings, rainActive: false },
        };
      }
      showToast('คืนค่าสภาพอากาศปกติและความชื้นสมดุล', 'success');
      return {
        ...prev,
        tankWaterL: Math.round(prev.settings.tankCapacityL * 0.8),
        dryRunAlert: null,
        plants: prev.plants.map((p) => ({ ...p, moisture: 58 + Math.round(Math.random() * 12) })),
        settings: { ...prev.settings, airTempC: 30.0, airHumidityPct: 58, evaporationRate: 1.0, rainActive: false },
      };
    });
  }, [showToast]);

  // --- Schedule CRUD ---
  const addSchedule = useCallback((schedule: Omit<WateringSchedule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      schedules: [...prev.schedules, { ...schedule, id: `sch-${Date.now()}` }],
    }));
    showToast(`เพิ่มตารางรดน้ำ "${schedule.label}" แล้ว`, 'success');
  }, [showToast]);

  const updateSchedule = useCallback((id: string, patch: Partial<WateringSchedule>) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSchedule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
    showToast('ลบตารางรดน้ำเรียบร้อยแล้ว', 'info');
  }, [showToast]);

  const triggerScheduleNow = useCallback((id: string) => {
    setState((prev) => {
      const sch = prev.schedules.find((s) => s.id === id);
      if (!sch) return prev;
      if (prev.emergencyLocked) {
        showToast('ระบบถูกล็อกฉุกเฉินอยู่ กรุณาปลดล็อกก่อน', 'danger');
        return prev;
      }
      const minReserveL = (prev.settings.tankMinProtectPct / 100) * prev.settings.tankCapacityL;
      if (prev.tankWaterL <= minReserveL) {
        showToast('น้ำในถังต่ำกว่าเกณฑ์ ไม่สามารถทดลองตารางได้', 'warn');
        return prev;
      }
      const nextZones = { ...prev.zones };
      for (const zid of sch.zoneIds) {
        nextZones[zid] = {
          ...nextZones[zid],
          valveOpen: true,
          remainingManualSec: sch.durationSec,
        };
        sessionsRef.current[zid] = {
          eventType: 'schedule',
          startedAtMs: Date.now(),
          simSeconds: 0,
          waterUsedL: 0,
          moistureBefore: getZoneAverageMoisture(prev.plants, zid),
          label: `ทดลองรันตาราง "${sch.label}"`,
        };
      }
      showToast(`เริ่มทดลองรันตาราง "${sch.label}" (${sch.zoneIds.map((z) => `Zone ${z}`).join(', ')})`, 'success');
      return {
        ...prev,
        pumpOn: true,
        zones: nextZones,
      };
    });
  }, [showToast]);

  const resetDemoData = useCallback(() => {
    sessionsRef.current = {};
    dryRunLoggedRef.current = false;
    const fresh = createInitialFarmState();
    setState(fresh);
    saveFarmState(fresh);
    showToast('รีเซ็ตข้อมูลตัวอย่างเริ่มต้นเรียบร้อยแล้ว', 'info');
  }, [showToast]);

  return {
    state,
    toastMessage,
    setToastMessage,
    setMode,
    togglePump,
    toggleZoneValve,
    emergencyStop,
    releaseEmergencyLock,
    waterZoneNow,
    updateZoneConfig,
    setPlantMoisture,
    setZoneMoisture,
    refillTank,
    setTankWaterLevel,
    updateSettings,
    applyScenario,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    triggerScheduleNow,
    resetDemoData,
  };
}
