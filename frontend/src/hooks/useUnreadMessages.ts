import { useEffect, useState } from 'react';

export function useUnreadMessages(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const token = localStorage.getItem('careconnect_token');
      if (!token) {
        if (!cancelled) setCount(0);
        return;
      }
      try {
        const res = await fetch('/api/messages', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const total = (Array.isArray(data) ? data : []).reduce(
          (sum: number, thread: { unreadCount?: number }) => sum + (Number(thread.unreadCount) || 0),
          0
        );
        if (!cancelled) setCount(total);
      } catch {
        // Keep the last count if the request fails.
      }
    };

    load();
    const timer = window.setInterval(load, 5000);
    window.addEventListener('focus', load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, []);

  return count;
}
