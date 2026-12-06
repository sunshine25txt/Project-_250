import { useEffect, useMemo, useRef, useState } from 'react';
import api from './index.js';

export const schoolDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: import.meta.env.VITE_SCHOOL_TIME_ZONE || 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(date);

export function operationMessage(error) {
  return error?.response?.data?.error || 'The request failed. Please try again.';
}

export async function saveOperation(method, path, data) {
  return (await api.request({ method, url: path, data })).data;
}

export function useOperationQuery(path, params = {}, revision = 0) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null)).toString();
  const url = path ? path + (search ? '?' + search : '') : '';
  const key = useMemo(() => ({ url, revision }), [url, revision]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!key.url) return;
    const controller = new AbortController();
    api.get(key.url, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ key, data, error: '' });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: operationMessage(error) });
      });
    return () => controller.abort();
  }, [key]);

  if (!url) return { data: null, error: '', loading: false };
  if (result?.key !== key) return { data: null, error: '', loading: true };
  return { data: result.data, error: result.error, loading: false };
}

export function useOperationAction(onSuccess) {
  const [state, setState] = useState({ busy: false, error: '', success: '' });
  const pending = useRef(false);
  async function submit(work, success) {
    if (pending.current) return;
    pending.current = true;
    setState({ busy: true, error: '', success: '' });
    try {
      await work();
      setState({ busy: false, error: '', success });
      onSuccess?.();
    } catch (error) {
      setState({ busy: false, error: operationMessage(error), success: '' });
    } finally {
      pending.current = false;
    }
  }
  return { ...state, submit };
}
