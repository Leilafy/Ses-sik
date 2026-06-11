self.addEventListener('push', function(event) {
  if (!event.data) return;

  let title = 'XOS';
  let body = '';
  let type = 'default';
  let url = '/';

  try {
    const payload = event.data.json();
    title = payload.title || title;
    body = payload.body || '';
    type = payload.type || 'default';
    url = payload.url || '/';
  } catch (e) {
    body = event.data.text();
  }

  // Pick vibration pattern based on premium sound timings
  let vibrationPattern = [
    150, 100, 150, 100, 150, 100, 150, 
    600, 
    150, 100, 150, 100, 150, 100, 150
  ]; // Default arpeggio vibe

  if (type === 'issue') {
    // Aggressive emergency siren
    vibrationPattern = [350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350];
  } else if (type === 'warning30') {
    // Cinematic chord progression
    vibrationPattern = [1000, 200, 1000, 200, 1100];
  } else if (type === 'warning10') {
    // Urgent rapid bleeps
    vibrationPattern = [
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80, 200,
      80, 40, 80
    ];
  }

  const options = {
    body: body,
    icon: '/favicon.png',
    badge: '/favicon.png',
    vibrate: vibrationPattern,
    tag: 'sl-ops-push-notify',
    data: {
      url: url
    }
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      // Check if there is any client window that is currently active/focused
      const isAppFocused = clientList.some(client => client.focused);
      
      // If the app is open and focused in the foreground, we skip showing the background notification
      // because the frontend's realtime WebSocket listener will already display it!
      if (isAppFocused) {
        console.log('[SW PUSH] App is focused in the foreground. Skipping background push.');
        return;
      }
      
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  
  const targetUrl = event.notification.data ? event.notification.data.url : '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      // Focus existing window if open, otherwise open new
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.indexOf(targetUrl) !== -1 && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
