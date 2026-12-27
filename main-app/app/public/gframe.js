// Runs inside the Google Maps frame. The app outside only tells it where to look.
let map = null, want = null; const say = (t, v) => parent.postMessage({ fm: t, v }, location.origin);
window.fmMove = (lat, lng, zoom) => { want = { center: { lat, lng }, zoom }; if (map) map.moveCamera(want); };
window.gm_authFailure = () => say('refused');
window.fmReady = async () => {
  try {
    const { Map } = await google.maps.importLibrary('maps');
    map = new Map(document.getElementById('g'), { ...(want ?? { center: { lat: 1.834, lng: 73.503 }, zoom: 16 }), mapTypeId: 'satellite', disableDefaultUI: true, clickableIcons: false, keyboardShortcuts: false, gestureHandling: 'none', isFractionalZoomEnabled: true, tilt: 0, rotateControl: false, backgroundColor: '#e4e8ea' });
    say('ready'); if (want) map.moveCamera(want);
    try { const { MaxZoomService } = google.maps; const r = await new MaxZoomService().getMaxZoomAtLatLng(want?.center ?? map.getCenter()); if (r?.zoom) say('max', r.zoom); } catch {}
  } catch (e) { say('failed', String(e?.message ?? e)); }
};
