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
    box.innerHTML = ios
      ? '<ol><li>Buka lacakduit.asia di <b>Safari</b>.</li><li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li><li>Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.</li></ol>'
      : '<ol><li>Buka lacakduit.asia di <b>Chrome</b> atau <b>Edge</b>.</li><li>Buka menu browser (⋮ di HP, atau ikon pasang <b>⊕</b> di kolom alamat pada komputer).</li><li>Pilih <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</li></ol><p>Jika opsi tidak muncul, aplikasi mungkin sudah terpasang.</p>';
  }
  const dlg = document.querySelector('#install-help-dialog');
  if (dlg && !dlg.open) dlg.showModal();
}
document.querySelectorAll('[data-install-btn]').forEach(b => b.addEventListener('click', handleInstallClick));
document.querySelector('#install-help-close')?.addEventListener('click', () => document.querySelector('#install-help-dialog').close());
updateInstallButtons();
