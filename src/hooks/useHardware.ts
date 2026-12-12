import { useCallback, useEffect, useState } from 'react';
import { analyzeHardware, evaluateModels, recommendModel, type HardwareInfo, type ModelFit } from '@/lib/hardware';
import { getSettings } from '@/lib/db';

export function useHardware() {
  const [hw, setHw] = useState<HardwareInfo | null>(null);
  const [fits, setFits] = useState<ModelFit[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const h = await analyzeHardware();
      setHw(h);
      setFits(evaluateModels(h, getSettings().contextLength));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { hw, fits, recommended: fits.length ? recommendModel(fits) : null, refresh, error };
}
