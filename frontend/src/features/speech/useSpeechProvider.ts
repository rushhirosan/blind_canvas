import { useEffect, useState } from 'react';

export type SpeechProviderStatus = 'loading' | 'mock' | 'amivoice' | 'unavailable';

/** サーバの音声認識が有効か（/api/health）。マイクの利用可否の表示に使う。秘密情報は取得しない。 */
export function useSpeechProvider(): SpeechProviderStatus {
  const [status, setStatus] = useState<SpeechProviderStatus>('loading');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { speechProvider?: string }) =>
        setStatus(body.speechProvider === 'amivoice' ? 'amivoice' : 'mock'),
      )
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) setStatus('unavailable');
      });
    return () => controller.abort();
  }, []);
  return status;
}
