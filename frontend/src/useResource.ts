import { useEffect, useState } from 'react';
import { errorMessage } from './api';

type Result<T> =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; value: T };

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<Result<T>>({ kind: 'loading' });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(value => {
      if (!controller.signal.aborted) setState({ kind: 'ready', value });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ kind: 'error', message: errorMessage(error) });
    });
    return () => controller.abort();
  }, [load, revision]);

  function reload() {
    setState({ kind: 'loading' });
    setRevision(value => value + 1);
  }

  return { state, reload };
}
