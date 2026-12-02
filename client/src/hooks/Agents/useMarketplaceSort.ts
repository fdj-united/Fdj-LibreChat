import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

export type MarketplaceSort = 'updated' | 'usage';

/**
 * Reads and writes the marketplace `sort` search param.
 * Usage is the default. `updated` selects last-updated order; every other value, including a missing param, is usage.
 */
function useMarketplaceSort() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sort: MarketplaceSort = searchParams.get('sort') === 'updated' ? 'updated' : 'usage';

  const setSort = useCallback(
    (next: MarketplaceSort) => {
      const newParams = new URLSearchParams(searchParams);
      if (next === 'updated') {
        newParams.set('sort', 'updated');
      } else {
        newParams.delete('sort');
      }
      setSearchParams(newParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  return { sort, setSort };
}

export default useMarketplaceSort;
