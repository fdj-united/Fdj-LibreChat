import { ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@librechat/client';
import type { MarketplaceSort as MarketplaceSortValue } from '~/hooks';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

interface MarketplaceSortProps {
  sort: MarketplaceSortValue;
  onSort: (sort: MarketplaceSortValue) => void;
  className?: string;
}

/**
 * Chooses the marketplace order: last updated, or usage over the rolling window.
 */
const MarketplaceSort = ({ sort, onSort, className }: MarketplaceSortProps) => {
  const localize = useLocalize();
  const sortLabel =
    sort === 'usage' ? localize('com_agents_sort_usage') : localize('com_agents_sort_updated');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-12 shrink-0 items-center gap-1 rounded-xl border border-border-medium bg-surface-secondary px-3 text-sm font-medium text-text-primary',
            className,
          )}
          aria-label={localize('com_agents_sort_label', { sort: sortLabel })}
        >
          {localize('com_agents_sort_by', { sort: sortLabel })}
          <ChevronDown className="h-4 w-4 text-text-secondary" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={sort}
          onValueChange={(value) => onSort(value === 'usage' ? 'usage' : 'updated')}
        >
          <DropdownMenuRadioItem value="updated">
            {localize('com_agents_sort_updated')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="usage">
            {localize('com_agents_sort_usage')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default MarketplaceSort;
