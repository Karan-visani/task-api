'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type UnauthorizedEvent = CustomEvent<{
  reason: 'expired' | 'unauthenticated';
}>;

export function SessionExpiredRedirect() {
  const router = useRouter();

  useEffect(() => {
    function handleUnauthorized(event: Event) {
      const { reason } = (event as UnauthorizedEvent).detail;
      router.replace(
        reason === 'expired' ? '/login?session=expired' : '/login',
      );
    }

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () =>
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [router]);

  return null;
}
