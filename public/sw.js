// Unspool's service worker: shows push notifications and opens the right page when one is tapped.
// No caching here on purpose: the site is always loaded fresh from the network.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Unspool", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Unspool";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/android-chrome-192.png",
      badge: "/android-chrome-192.png",
      tag: data.tag || undefined,
      data: { url: data.url || "/" },
    }),
  );
});

// The page to open, always on this worker's own origin (the Home Screen app's scope). Notifications sent before this
// change carry an absolute link on the bare domain (unspool.cc), which is outside the installed app: on iPhone that
// opened a browser where the person isn't signed in. Only the path is kept, so no link can leave the site.
function pageUrl(raw) {
  const out = new URL("/", self.location.origin);
  try {
    const u = new URL(typeof raw === "string" && raw ? raw : "/", self.location.origin);
    // Set part by part: a path like "//elsewhere.example" stays a path on this origin.
    out.pathname = u.pathname;
    out.search = u.search;
    out.hash = u.hash;
  } catch {
    // not a URL at all: the home page
  }
  return out.href;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = pageUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Reuse an open Unspool tab if there is one.
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          await w.focus();
          if ("navigate" in w) return w.navigate(url);
          return;
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
