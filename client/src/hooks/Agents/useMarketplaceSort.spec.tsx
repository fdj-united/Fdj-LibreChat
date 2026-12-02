import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { renderHook, act } from '@testing-library/react';
import useMarketplaceSort from './useMarketplaceSort';

function route(path: string) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  };
}

describe('useMarketplaceSort', () => {
  it('defaults to usage and stores last updated in the url', () => {
    const { result } = renderHook(() => useMarketplaceSort(), {
      wrapper: route('/agents?verified=1'),
    });

    expect(result.current.sort).toBe('usage');

    act(() => {
      result.current.setSort('updated');
    });

    expect(result.current.sort).toBe('updated');
  });

  it('reads an existing last-updated sort and clears it for usage', () => {
    const { result } = renderHook(() => useMarketplaceSort(), {
      wrapper: route('/agents/general?sort=updated&q=ops'),
    });

    expect(result.current.sort).toBe('updated');

    act(() => {
      result.current.setSort('usage');
    });

    expect(result.current.sort).toBe('usage');
  });
});
