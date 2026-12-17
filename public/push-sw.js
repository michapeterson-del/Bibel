// Wird per workbox "importScripts" in den generierten Service Worker
// eingebunden. Zustaendig nur fuer Web-Push: Benachrichtigung anzeigen und
// beim Antippen das passende Fenster fokussieren/oeffnen.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Bibel";
  const options = {
    body: data.body || "",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus().then((c) => (url !== "/" && c && "navigate" in c ? c.navigate(url) : c));
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
