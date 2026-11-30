import {useEffect, useState} from 'react';

type Result<T> = {kind: 'loading'} | {kind: 'success'; data: T} | {kind: 'error'; error: unknown};

export function useQueryResult<T>(load: (signal: AbortSignal) => Promise<T>): Result<T> {
  const [result, setResult] = useState<{load: typeof load; outcome: Result<T>}>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({load, outcome: {kind: 'success', data}}); },
      error => { if (!controller.signal.aborted) setResult({load, outcome: {kind: 'error', error}}); },
    );
    return () => controller.abort();
  }, [load]);
  return result?.load === load ? result.outcome : {kind: 'loading'};
}
