import { useEffect, useState } from "react";
import { getPreferredCurrency, setPreferredCurrency } from "../lib/currency";
import type { CurrencyCode } from "../lib/money";

// Loads the persisted currency once and persists changes. Reads are snapshot
// into price observations, so this setting only affects future captures.
export function useAppCurrency() {
  const [currency, setCurrency] = useState<CurrencyCode | null>(null);

  useEffect(() => {
    let mounted = true;
    getPreferredCurrency().then((loaded) => {
      if (mounted) setCurrency(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const changeCurrency = async (next: CurrencyCode) => {
    await setPreferredCurrency(next);
    setCurrency(next);
  };

  return { currency, changeCurrency };
}
