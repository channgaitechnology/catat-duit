/* Tombol Pasang/Install aplikasi (PWA) di halaman login & bagian atas app */
var deferredInstallPrompt = null;
function isStandaloneApp() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function updateInstallButtons() {
  const hide = isStandaloneApp();
  document.querySelectorAll('[data-install-btn]').forEach(b => { b.hidden = hide; });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; updateInstallButtons(); });
window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; try { showToast('Aplikasi berhasil dipasang', 'success'); } catch (_) {} updateInstallButtons(); });
async function handleInstallClick() {
  if (deferredInstallPrompt) {
    const p = deferredInstallPrompt;
    deferredInstallPrompt = null;
    p.prompt();
    try { await p.userChoice; } catch (_) {}
    return;
  }
  const ua = navigator.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const box = document.querySelector('#install-help-text');
  if (box) {
    const edge = /edg\//i.test(ua), android = /android/i.test(ua), mobile = ios || android || /mobile/i.test(ua);
    let html;
    if (ios) html = '<ol><li>Buka lacakduit.asia di <b>Safari</b>.</li><li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li><li>Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.</li></ol>';
    else if (android) html = edge
      ? '<ol><li>Ketuk menu <b>☰</b> di bagian bawah Edge.</li><li>Pilih <b>Tambahkan ke ponsel</b> (Add to phone).</li><li>Ketuk <b>Instal</b>.</li></ol>'
      : '<ol><li>Ketuk menu <b>⋮</b> di Chrome.</li><li>Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</li><li>Ketuk <b>Instal</b>.</li></ol>';
    else if (edge) html = '<ol><li>Klik menu <b>⋯</b> di pojok kanan atas Edge.</li><li>Pilih <b>More tools</b> (Alat lainnya) → <b>Apps</b> (Aplikasi).</li><li>Klik <b>Install this site as an app</b> (Instal situs ini sebagai aplikasi), lalu <b>Install</b>.</li></ol><p>Atau klik ikon <b>⊕</b> di kolom alamat jika ada.</p>';
    else html = '<ol><li>Klik ikon pasang <b>⊕</b> di kolom alamat, atau menu <b>⋮</b> di pojok kanan atas Chrome.</li><li>Pilih <b>Cast, save, and share</b> → <b>Install page as app</b> (Instal halaman sebagai aplikasi).</li><li>Klik <b>Install</b>.</li></ol>';
    box.innerHTML = html + '<p>Jika opsi tidak muncul, aplikasi mungkin sudah terpasang.</p>';
  }
  const dlg = document.querySelector('#install-help-dialog');
  if (dlg && !dlg.open) dlg.showModal();
}
document.querySelectorAll('[data-install-btn]').forEach(b => b.addEventListener('click', handleInstallClick));
document.querySelector('#install-help-close')?.addEventListener('click', () => document.querySelector('#install-help-dialog').close());
updateInstallButtons();
