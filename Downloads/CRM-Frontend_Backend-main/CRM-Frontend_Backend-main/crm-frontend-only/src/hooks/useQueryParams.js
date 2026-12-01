import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { mergeSearchParams } from '../utils/searchParams';

export function useQueryParams(defaults = {}) {
  const [p, setP] = useSearchParams();

  const values = useMemo(() => {
    const o = {
      page: 0,
      size: 25,
      ...defaults
    };

    p.forEach((v, k) => {
      o[k] = ['page', 'size'].includes(k)
        ? Number(v)
        : v;
    });

    return o;
  }, [p]);

  const update = (
    patch,
    { resetPage = true } = {}
  ) =>
    setP(
      (prev) => mergeSearchParams(prev, patch, { resetPage }),
      { replace: true }
    );

  const reset = () =>
    setP(
      {},
      { replace: true }
    );

  return [
    values,
    update,
    reset
  ];
}
