// Primește bonul trimis cu „Distribuie” din alte aplicații (ex. Lidl Plus) și îl dă paginii /bon.
// Fișierul nu pleacă nicăieri: stă în cache-ul telefonului până îl citește pagina, apoi e șters.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.pathname !== '/share-receipt') return;
  event.respondWith((async () => {
    try {
      const form = await event.request.formData();
      const file = form.get('receipt') || [...form.values()].find((v) => typeof v === 'object');
      if (file) {
        const cache = await caches.open('shared-receipt');
        await cache.put('/shared-receipt-file', new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name || 'bon') } }));
      }
      return Response.redirect('/bon?shared=1', 303);
    } catch (e) {
      return Response.redirect('/bon?shared=0', 303);
    }
  })());
});
