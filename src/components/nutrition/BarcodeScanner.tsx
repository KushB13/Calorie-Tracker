import React, { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, CameraOff, Search } from 'lucide-react';
import { lookupBarcode } from '@/services/foodService';
import type { FoodItem } from '@/types';

export interface BarcodeScannerProps {
  customFoods: Record<string, FoodItem>;
  strictNoMeatFishEggs: boolean;
  onFoodFound: (food: FoodItem) => void;
}

const DEMO_UPC_BUTTONS = [
  { code: '0894700010045', label: '0% Greek Yogurt' },
  { code: '0030000010204', label: 'Rolled Oats' },
  { code: '0025484000107', label: 'Extra-Firm Tofu' },
  { code: '0811620020145', label: 'Ultra-Filtered Milk' },
];

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({
  customFoods,
  strictNoMeatFishEggs,
  onFoodFound,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);
  const regionId = 'obsidian-barcode-reader';

  const handleLookup = async (code: string) => {
    setLoading(true);
    setStatusMsg(null);
    const { food, notice } = await lookupBarcode(code, customFoods, strictNoMeatFishEggs);
    setLoading(false);
    if (food) {
      stopCamera();
      onFoodFound(food);
    } else {
      setStatusMsg(notice || 'Barcode not recognized.');
    }
  };

  const stopCamera = () => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setStatusMsg(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      setCameraActive(true);
      await new Promise((r) => setTimeout(r, 80));
      const qr = new Html5Qrcode(regionId);
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 120 } },
        (decodedText) => {
          void handleLookup(decodedText);
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      setStatusMsg(
        'Camera unavailable in this browser context — enter a UPC manually or tap a sample barcode below.'
      );
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Barcode className="w-4 h-4 text-[#10B981]" />
            <span className="text-[13px] font-semibold text-[#F3F4F6]">
              Live Camera Barcode Scanner
            </span>
          </div>
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F232D] hover:bg-[#2A303E] text-[12px] text-[#F3F4F6] cursor-pointer"
          >
            {cameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5 text-[#00D2FF]" />}
            <span>{cameraActive ? 'Stop Camera' : 'Start Camera'}</span>
          </button>
        </div>

        <div
          id={regionId}
          className={`w-full rounded-xl overflow-hidden bg-[#050507] border border-white/[0.06] ${
            cameraActive ? 'min-h-[210px]' : 'h-0 border-0'
          }`}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleLookup(manualCode);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            placeholder="Enter UPC / EAN barcode (e.g. 0894700010045)"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB] placeholder:text-[#6B7280]"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-4 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[13px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? '...' : 'Lookup'}</span>
          </button>
        </form>

        {statusMsg && (
          <div className="p-2.5 rounded-xl bg-[#0E1014] border border-[#475569]/50 text-[12px] text-[#94A3B8]">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Quick Test UPCs */}
      <div>
        <div className="type-micro-label mb-2">QUICK SAMPLE BARCODES (OPEN FOOD FACTS / LOCAL LAB)</div>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_UPC_BUTTONS.map((btn) => (
            <button
              key={btn.code}
              type="button"
              onClick={() => void handleLookup(btn.code)}
              className="p-2.5 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] text-left cursor-pointer"
            >
              <div className="text-[12px] font-medium text-[#E5E7EB]">{btn.label}</div>
              <div className="text-[11px] font-mono-telemetry text-[#6B7280]">{btn.code}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
