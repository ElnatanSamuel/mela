const CACHE_NAME = "tona-v1";
const STATIC_CACHE = "tona-static-v1";
const MENU_CACHE = "tona-menu-v1";

const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== MENU_CACHE && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and admin/dashboard API calls
  if (request.method !== "GET") return;
  if (url.pathname.startsWith("/api/admin")) return;
  if (url.pathname.startsWith("/api/auth")) return;
  if (url.pathname.startsWith("/dashboard")) return;
  if (url.pathname.startsWith("/admin")) return;

  // Menu API: network-first, fallback to cache
  if (url.pathname.startsWith("/api/menu") || url.pathname.startsWith("/api/categories")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(MENU_CACHE).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Guest pages: network-first with offline fallback
  if (url.pathname.startsWith("/guest/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Static assets: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".ico")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          const clone = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          return response;
        });
      })
    );
    return;
  }

  // Everything else: network-first
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

// Handle offline order queue from clients
self.addEventListener("message", (event) => {
  if (event.data?.type === "QUEUE_ORDER") {
    // Store order in IndexedDB for later sync
    const dbRequest = indexedDB.open("tona-offline", 1);
    dbRequest.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("pendingOrders")) {
        db.createObjectStore("pendingOrders", { keyPath: "id", autoIncrement: true });
      }
    };
    dbRequest.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction("pendingOrders", "readwrite");
      tx.objectStore("pendingOrders").add(event.data.order);
    };
  }

  if (event.data?.type === "SYNC_ORDERS") {
    // Trigger background sync
    self.registration.sync?.register("sync-orders");
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "sync-orders") {
    event.waitUntil(syncPendingOrders());
  }
});

async function syncPendingOrders() {
  const db = await new Promise((resolve) => {
    const request = indexedDB.open("tona-offline", 1);
    request.onsuccess = (e) => resolve(e.target.result);
  });

  const tx = db.transaction("pendingOrders", "readonly");
  const store = tx.objectStore("pendingOrders");
  const orders = await new Promise((resolve) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
  });

  for (const order of orders) {
    try {
      const res = await fetch("/api/guest/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      });

      if (res.ok) {
        // Remove from queue
        const deleteTx = db.transaction("pendingOrders", "readwrite");
        deleteTx.objectStore("pendingOrders").delete(order.id);
      }
    } catch {
      // Will retry on next sync
    }
  }
}
