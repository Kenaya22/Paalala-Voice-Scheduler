/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { clientsClaim } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

/**
 * Notification buttons (Done / Snooze). If the app is open we tell it what was
 * tapped; otherwise we open it with the action in the URL.
 */
self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  const data = (n.data ?? {}) as { itemId?: string; day?: string };
  const action = event.action || 'open';
  n.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const msg = { type: 'paalala-action', action, itemId: data.itemId, day: data.day };
      if (all.length) {
        const c = all[0] as WindowClient;
        c.postMessage(msg);
        if ('focus' in c) await c.focus();
        return;
      }
      const url = new URL(self.registration.scope);
      url.searchParams.set('action', action);
      if (data.itemId) url.searchParams.set('item', data.itemId);
      if (data.day) url.searchParams.set('day', data.day);
      await self.clients.openWindow(url.href);
    })()
  );
});
