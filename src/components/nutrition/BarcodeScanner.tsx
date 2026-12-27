import React, { useEffect, useRef, useState } from 'react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { lookupBarcode } from '@/services/foodService';
import type { FoodItem } from '@/types';

export interface BarcodeScannerProps {
  customFoods: Record<string, FoodItem>;
  strictNoMeatFishEggs: boolean;
  onFoodFound: (food: FoodItem) => void;
  onCreateCustomFoodWithBarcode?: (barcode: string) => void;
}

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
          'The camera did not open. Check the camera permission for this site, or type the number below.'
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
    <div className="space-y-7">
      <div
        id={regionId}
        className={`rounded-[20px] overflow-hidden bg-deep ${cameraActive ? 'min-h-[230px]' : 'hidden'}`}
      />
      <button
        type="button"
        onClick={cameraActive ? stopCamera : startCamera}
        className={`mf-press w-full min-h-[52px] ${cameraActive ? 'mf-chip' : 'mf-btn-white'}`}
      >
        {cameraActive ? 'Stop camera' : 'Open camera'}
      </button>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleLookup(manualCode);
        }}
      >
        <label htmlFor="barcode-manual" className="block mb-1.5 text-[0.875rem] text-ink-dim">
          Or type the number under the bars
        </label>
        <div className="flex gap-2">
          <input
            id="barcode-manual"
            type="text"
            inputMode="numeric"
            placeholder="0123456789012"
            value={manualCode}
            onChange={(e) => {
              setManualCode(e.target.value);
              if (notFoundBarcode) setNotFoundBarcode(null);
            }}
            className="mf-field flex-1 min-w-0 nums"
          />
          <button type="submit" disabled={loading} className="mf-press mf-chip min-h-12 disabled:opacity-50">
            {loading && <StackingMark className="w-4 mr-2 align-middle" />}
            {loading ? 'Looking' : 'Look up'}
          </button>
        </div>
      </form>

      {statusMsg && (
        <div role="status" className="space-y-3">
          <p className="text-[0.9375rem] text-ink leading-snug">{statusMsg}</p>
          {notFoundBarcode && onCreateCustomFoodWithBarcode && (
            <button
              type="button"
              onClick={() => onCreateCustomFoodWithBarcode(notFoundBarcode)}
              className="mf-press mf-chip w-full min-h-12"
            >
              Add this food yourself
            </button>
          )}
        </div>
      )}
    </div>
  );
};
