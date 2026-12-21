import React, { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, CameraOff, Search } from 'lucide-react';
import { lookupBarcode } from '@/services/foodService';
import type { FoodItem } from '@/types';

export interface BarcodeScannerProps {
  customFoods: Record<string, FoodItem>;
  strictNoMeatFishEggs: boolean;
  onFoodFound: (food: FoodItem) => void;
  onCreateCustomFoodWithBarcode?: (barcode: string) => void;
}

const QUICK_LOOKUP_UPCS = [
  { code: '0894700010045', label: '0% Greek Yogurt' },
  { code: '0030000010204', label: 'Rolled Oats' },
  { code: '0025484000107', label: 'Extra-Firm Tofu' },
  { code: '0811620020145', label: 'Ultra-Filtered Milk' },
];

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({
  customFoods,
  strictNoMeatFishEggs,
  onFoodFound,
  onCreateCustomFoodWithBarcode,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);
  const mountedRef = useRef(true);
  const regionId = 'obsidian-barcode-reader';

  const handleLookup = async (code: string) => {
    const clean = code.trim();
    setLoading(true);
    setStatusMsg(null);
    setNotFoundBarcode(null);
    const { food, notice } = await lookupBarcode(clean, customFoods, strictNoMeatFishEggs);
    if (!mountedRef.current) return;
    setLoading(false);
    if (food) {
      stopCamera();
      setNotFoundBarcode(null);
      onFoodFound(food);
    } else {
      setStatusMsg(notice || 'Barcode not recognized.');
      if (clean) setNotFoundBarcode(clean);
    }
  };

  const stopCamera = () => {
    const active = scannerRef.current;
    scannerRef.current = null;
    if (active) {
      active.stop().catch(() => {});
    }
    if (mountedRef.current) {
      setCameraActive(false);
    }
  };

  const startCamera = async () => {
    setStatusMsg(null);
    let startedInstance: { stop: () => Promise<void> } | null = null;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (!mountedRef.current) return;
      setCameraActive(true);
      await new Promise((r) => setTimeout(r, 80));
      if (!mountedRef.current) return;
      const instance = new Html5Qrcode(regionId);
      startedInstance = instance;
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 120 } },
        (decodedText) => {
          void handleLookup(decodedText);
        },
        () => {}
      );
      if (!mountedRef.current) {
        scannerRef.current = null;
        await instance.stop().catch(() => {});
      }
    } catch {
      const toStop = startedInstance ?? scannerRef.current;
      scannerRef.current = null;
      if (toStop) {
        await toStop.stop().catch(() => {});
      }
      if (mountedRef.current) {
        setCameraActive(false);
        setStatusMsg(
          'Camera unavailable in this browser context — enter a UPC manually or pick a pantry staple below.'
        );
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Barcode className="w-4 h-4 text-[#50B87F]" />
            <span className="text-[13px] font-semibold text-white">
              Live Camera Barcode Scanner
            </span>
          </div>
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] text-white cursor-pointer"
          >
            {cameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5 text-white" />}
            <span>{cameraActive ? 'Stop Camera' : 'Start Camera'}</span>
          </button>
        </div>

        <div
          id={regionId}
          className={`w-full rounded-xl overflow-hidden bg-[#121212] border border-[#2A2A2A] ${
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
            aria-label="UPC or EAN barcode"
            placeholder="Enter UPC / EAN (e.g. 0894700010045)"
            value={manualCode}
            onChange={(e) => {
              setManualCode(e.target.value);
              if (notFoundBarcode) setNotFoundBarcode(null);
            }}
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#1B1B1B] border border-[#343434] tabular-telemetry text-[13px] text-white placeholder:text-[#9E9E9E]"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-4 mf-btn-white text-[13px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? '...' : 'Lookup'}</span>
          </button>
        </form>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-[#163360] text-[12.5px] text-white space-y-2.5">
            <div>{statusMsg}</div>
            {notFoundBarcode && onCreateCustomFoodWithBarcode && (
              <button
                type="button"
                onClick={() => onCreateCustomFoodWithBarcode(notFoundBarcode)}
                className="w-full h-10 mf-btn-white text-[13px] cursor-pointer"
              >
                Create Custom Food with this barcode
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick Pantry Staples */}
      <div>
        <div className="type-micro-label mb-2">QUICK PANTRY BARCODE LOOKUPS</div>
        <div className="grid grid-cols-2 gap-2">
          {QUICK_LOOKUP_UPCS.map((btn) => (
            <button
              key={btn.code}
              type="button"
              onClick={() => void handleLookup(btn.code)}
              className="p-2.5 rounded-xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2A2A2A] text-left cursor-pointer transition-colors"
            >
              <div className="text-[12px] font-medium text-white">{btn.label}</div>
              <div className="text-[12px] tabular-telemetry text-[#8E8E8E]">{btn.code}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
