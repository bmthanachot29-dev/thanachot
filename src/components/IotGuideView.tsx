import React, { useState } from 'react';
import { Check, Copy, Cpu, Info, Radio } from 'lucide-react';
import { ZONE_ORDER } from '../data/seedData';
import { FarmState } from '../types/farm';
import { getZoneAverageMoisture } from '../utils/farmHelpers';

interface IotGuideViewProps {
  state: FarmState;
}

export const IotGuideView: React.FC<IotGuideViewProps> = ({ state }) => {
  const [copied, setCopied] = useState(false);

  const livePayload = JSON.stringify(
    {
      deviceId: 'esp32-smartfarm-01',
      mode: state.mode,
      pumpOn: state.pumpOn,
      tankWaterPct: Math.round((state.tankWaterL / state.settings.tankCapacityL) * 100),
      airTempC: Number(state.settings.airTempC.toFixed(1)),
      airHumidityPct: Math.round(state.settings.airHumidityPct),
      zones: ZONE_ORDER.reduce(
        (acc, zid) => ({
          ...acc,
          [zid]: {
            moisturePct: getZoneAverageMoisture(state.plants, zid),
            valveOpen: state.zones[zid].valveOpen,
            targetMin: state.zones[zid].targetMinMoisture,
            targetMax: state.zones[zid].targetMaxMoisture,
          },
        }),
        {}
      ),
    },
    null,
    2
  );

  const arduinoCode = `// ตัวอย่างโค้ด ESP32 Smart Farm เชื่อมต่อ MQTT
// ค่า Threshold ดึงตรงจากที่คุณตั้งไว้ในเว็บแอปนี้
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define PUMP_RELAY_PIN 26

const int SOIL_PINS[4] = {32, 33, 34, 35};   // Zone A–D
const int VALVE_PINS[4] = {25, 27, 14, 12};  // Relay Solenoid Valves
const int TARGET_MIN[4] = {${ZONE_ORDER.map((z) => state.zones[z].targetMinMoisture).join(', ')}};
const int TARGET_MAX[4] = {${ZONE_ORDER.map((z) => state.zones[z].targetMaxMoisture).join(', ')}};
const int TANK_MIN_PCT = ${state.settings.tankMinProtectPct};

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  pinMode(PUMP_RELAY_PIN, OUTPUT);
  for (int i = 0; i < 4; i++) pinMode(VALVE_PINS[i], OUTPUT);
  dht.begin();
}

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  bool needPump = false;

  for (int i = 0; i < 4; i++) {
    int raw = analogRead(SOIL_PINS[i]);
    int moisture = map(raw, 4095, 1200, 0, 100);
    moisture = constrain(moisture, 0, 100);

    if (moisture < TARGET_MIN[i]) {
      digitalWrite(VALVE_PINS[i], HIGH);
      needPump = true;
    } else if (moisture >= TARGET_MAX[i]) {
      digitalWrite(VALVE_PINS[i], LOW);
    }
  }
  digitalWrite(PUMP_RELAY_PIN, needPump ? HIGH : LOW);
  delay(2000);
}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(arduinoCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Separation Notice */}
      <div className="rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-5 flex items-start gap-3.5">
        <Info className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-semibold text-[#0C4A6E]">สถานะการเชื่อมต่อฮาร์ดแวร์: โหมดจำลอง (Simulation Mode)</h2>
          <p className="text-xs text-[#0369A1] mt-1 leading-relaxed">
            ขณะนี้ระบบยัง<strong>ไม่ได้เชื่อมต่อ</strong>กับบอร์ด ESP32, เซนเซอร์ หรือปั๊มน้ำจริง ทุกค่าที่แสดงเป็นข้อมูลจำลองเพื่อใช้เป็นสื่อการเรียนรู้
            โครงสร้างข้อมูลด้านล่างออกแบบให้สามารถนำไปต่อยอดเชื่อมต่อผ่าน MQTT Broker (WebSocket) หรือ REST API ในโครงงานจริงได้ทันที
          </p>
        </div>
      </div>

      {/* Hardware Block Architecture Diagram (Inline SVG) */}
      <div className="bg-white rounded-2xl border border-[#DCE6DF] p-6">
        <h3 className="text-base font-semibold text-[#112119] mb-1">แผนผังสถาปัตยกรรมระบบ Smart Farm IoT</h3>
        <p className="text-xs text-[#51665A] mb-5">การไหลของข้อมูลตั้งแต่เซนเซอร์ภาคสนามจนถึงหน้าแดชบอร์ด 3D</p>

        <div className="overflow-x-auto">
          <svg viewBox="0 0 880 260" className="w-full min-w-[680px] h-auto">
            {/* Input Sensors column */}
            <g>
              <rect x="20" y="20" width="210" height="58" rx="12" fill="#F0FDF4" stroke="#86EFAC" strokeWidth="1.5" />
              <text x="125" y="45" textAnchor="middle" fontSize="13" fontWeight="600" fill="#14532D">Soil Moisture Sensors</text>
              <text x="125" y="64" textAnchor="middle" fontSize="11" fill="#166534">Zone A–D (Analog GPIO 32–35)</text>

              <rect x="20" y="100" width="210" height="58" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1.5" />
              <text x="125" y="125" textAnchor="middle" fontSize="13" fontWeight="600" fill="#78350F">DHT22 Temp &amp; Humidity</text>
              <text x="125" y="144" textAnchor="middle" fontSize="11" fill="#92400E">อากาศในสวน (GPIO 4)</text>

              <rect x="20" y="180" width="210" height="58" rx="12" fill="#F0F9FF" stroke="#7DD3FC" strokeWidth="1.5" />
              <text x="125" y="205" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0C4A6E">HC-SR04 Ultrasonic</text>
              <text x="125" y="224" textAnchor="middle" fontSize="11" fill="#075985">วัดระดับน้ำในถัง (Trig/Echo)</text>
            </g>

            {/* Arrows to ESP32 */}
            <path d="M 230 49 L 315 110" stroke="#15803D" strokeWidth="2" fill="none" />
            <path d="M 230 129 L 315 129" stroke="#D97706" strokeWidth="2" fill="none" />
            <path d="M 230 209 L 315 148" stroke="#0284C7" strokeWidth="2" fill="none" />

            {/* ESP32 Hub */}
            <g>
              <rect x="315" y="74" width="200" height="110" rx="16" fill="#0F172A" />
              <text x="415" y="114" textAnchor="middle" fontSize="16" fontWeight="700" fill="#FFFFFF">ESP32 / ESP32-C3</text>
              <text x="415" y="136" textAnchor="middle" fontSize="11" fill="#94A3B8">Microcontroller + WiFi</text>
              <text x="415" y="158" textAnchor="middle" fontSize="11" fill="#38BDF8">MQTT Client · JSON Telemetry</text>
            </g>

            {/* Bidirectional arrow to Cloud/Web */}
            <path d="M 515 115 L 610 68" stroke="#0284C7" strokeWidth="2" strokeDasharray="5 4" fill="none" />
            <path d="M 515 146 L 610 192" stroke="#15803D" strokeWidth="2" fill="none" />

            {/* Right top: Web & MQTT */}
            <g>
              <rect x="610" y="28" width="245" height="82" rx="12" fill="#F0F9FF" stroke="#38BDF8" strokeWidth="1.5" />
              <text x="732" y="56" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0C4A6E">MQTT Broker &amp; Web App 3D</text>
              <text x="732" y="76" textAnchor="middle" fontSize="11" fill="#0369A1">smartfarm/zone-*/moisture</text>
              <text x="732" y="94" textAnchor="middle" fontSize="11" fill="#0369A1">smartfarm/pump/command</text>
            </g>

            {/* Right bottom: Relay & Actuators */}
            <g>
              <rect x="610" y="148" width="245" height="86" rx="12" fill="#ECFDF3" stroke="#4ADE80" strokeWidth="1.5" />
              <text x="732" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="#14532D">Relay Module &amp; Actuators</text>
              <text x="732" y="196" textAnchor="middle" fontSize="11" fill="#166534">ปั๊มน้ำหลัก (Water Pump 12V/220V)</text>
              <text x="732" y="216" textAnchor="middle" fontSize="11" fill="#166534">วาล์วโซลินอยด์ Zone A–D + หัวสปริงเกอร์</text>
            </g>
          </svg>
        </div>
      </div>

      {/* Live JSON Payload + ESP32 Arduino Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#112119] mb-1">
            <Radio className="w-4 h-4 text-[#0284C7]" /> ตัวอย่าง MQTT Payload (อัปเดตสด)
          </div>
          <p className="text-xs text-[#51665A] mb-3">
            Topic: <code className="font-mono text-[#0284C7]">smartfarm/telemetry</code>
          </p>
          <pre className="flex-1 rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-[11.5px] font-mono overflow-x-auto leading-relaxed">
            {livePayload}
          </pre>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE6DF] p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#112119]">
              <Cpu className="w-4 h-4 text-[#15803D]" /> ตัวอย่างโค้ด ESP32 (Arduino IDE)
            </div>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6DF] hover:bg-[#EFF5F1] text-xs font-medium text-[#112119] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
            </button>
          </div>
          <p className="text-xs text-[#51665A] mb-3">
            ค่า <code>TARGET_MIN</code> และ <code>TARGET_MAX</code> ในโค้ดจะซิงก์ตามค่าที่คุณตั้งไว้ในหน้าจัดการโซน
          </p>
          <pre className="flex-1 rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-[11.5px] font-mono overflow-x-auto leading-relaxed">
            {arduinoCode}
          </pre>
        </div>
      </div>
    </div>
  );
};
