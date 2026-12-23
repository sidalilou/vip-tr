// Network only: never store trips, credentials or stale booking actions on the device.
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Auvrélis</title><body style="background:#091926;color:#faf7f0;padding:10vw;font:20px system-ui"><h1>Auvrélis</h1><p>You are offline. Reconnect and refresh to check your trip before resubmitting any request.</p></body></html>',
    {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});
