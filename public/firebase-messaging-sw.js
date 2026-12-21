/* Firebase Cloud Messaging background handler.
   The backend sends data-only messages so this worker controls the notification UI. */
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    return;
  }

  const data = payload.data || payload;
  const title = data.title || 'SynCorrazon';
  const options = {
    body: data.body || 'Someone joined your watch room.',
    icon: '/assets/synco-icon.svg',
    badge: '/assets/synco-icon.svg',
    tag: data.roomId ? `room-join-${data.roomId}` : 'synco-room-join',
    renotify: true,
    data: {
      url: data.url || '/',
      roomId: data.roomId || '',
      roomCode: data.roomCode || '',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        if ('navigate' in existing) existing.navigate(target.href);
        return existing.focus();
      }
      return clients.openWindow(target.href);
    })
  );
});
