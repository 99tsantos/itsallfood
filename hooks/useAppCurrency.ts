import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getPreferredCurrency, setPreferredCurrency } from "../lib/currency";
import type { CurrencyCode } from "../lib/money";

// One shared cache entry, so every mounted tab sees a change made in Settings
// right away (tabs stay mounted; per-screen state would keep the old value).
// Reads are snapshot into price observations, so this setting only affects
// future captures.
const currencyKey = ["preferred-currency"] as const;

export function useAppCurrency() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: currencyKey,
    queryFn: getPreferredCurrency,
    staleTime: Infinity,
  });

  const changeCurrency = async (next: CurrencyCode) => {
    await setPreferredCurrency(next);
    queryClient.setQueryData(currencyKey, next);
  };

  return { currency: data ?? null, changeCurrency };
}
