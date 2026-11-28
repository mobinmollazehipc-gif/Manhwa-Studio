/* Public GitHub Releases update check for the shared web app (Windows + Android). */
(function initUpdates() {
  'use strict';
  const OWNER = 'hidooch980', REPO = 'mobin-studio';
  const API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/releases/latest';
  const META = document.querySelector('meta[name="ms-version"]');
  const VERSION = (META && META.content) || '0.0.0';
  const byId = id => document.getElementById(id);
  let latest = null, busy = false;

  const parse = s => String(s || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
  function newer(a, b) {
    const x = parse(a), y = parse(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++)
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  const platform = () => window.MOBIN_ANDROID ? 'android' : window.MOBIN_DESKTOP ? 'windows' : 'web';
  const ASAR = /^MobinStudio-\d+\.\d+\.\d+-app\.asar$/i;
  const MANIFEST = /^MobinStudio-\d+\.\d+\.\d+-update\.json$/i;
  const OK_URL = /^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//;
  function assetFor(release, target) {
    const assets = release && Array.isArray(release.assets) ? release.assets : [];
    const want = target === 'android' ? /^MobinStudio-.*\.apk$/i : /^MobinStudio-Setup-.*\.exe$/i;
    return assets.find(a => a && typeof a.name === 'string' && want.test(a.name) && typeof a.browser_download_url === 'string') || null;
  }
  /* the release publishes "<same>.apk.sha256" next to the APK */
  function apkShaFor(release, apk) {
    if (!apk || typeof apk.name !== 'string') return null;
    const assets = release && Array.isArray(release.assets) ? release.assets : [];
    const want = apk.name + '.sha256';
    return assets.find(a => a && a.name === want && typeof a.browser_download_url === 'string') || null;
  }
  function findAsset(release, re) {
    const assets = release && Array.isArray(release.assets) ? release.assets : [];
    return assets.find(a => a && typeof a.name === 'string' && re.test(a.name) && typeof a.browser_download_url === 'string') || null;
  }
  /* a 2 MB app.asar replacement only exists for the Windows build */
  const fastOk = () => !!(window.MOBIN_DESKTOP && !window.MOBIN_ANDROID);
  /* the menu row keeps its icon, so only the label is swapped */
  function label(text) {
    const b = byId('bCheckUpdate'); if (!b) return;
    const s = b.querySelector('span');
    if (s) s.textContent = text; else b.textContent = text;
  }
  function say(text, canInstall) {
    const note = byId('updateNote'), t = byId('updateText'), go = byId('bInstallUpdate');
    if (t && text) t.textContent = text;
    if (go) go.disabled = !canInstall;
    if (note && text) note.hidden = false;
  }
  async function check(manual) {
    if (busy) return;
    busy = true;
    label('در حال بررسی…');
    try {
      const r = await fetch(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const release = await r.json();
      if (!release || release.draft || release.prerelease) throw new Error('no stable release');
      const v = String(release.tag_name || '').replace(/^v/i, '');
      if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('invalid version');
      if (!newer(v, VERSION)) {
        latest = null;
        if (manual) alert('نسخهٔ شما به‌روز است (' + VERSION + ')');
        return;
      }
      const fastener = fastOk() ? findAsset(release, ASAR) : null;
      const manifest = fastener ? findAsset(release, MANIFEST) : null;
      const fast = !!(fastener && manifest);
      const apk = assetFor(release, platform());
      latest = { version: v, asset: apk, sha: apkShaFor(release, apk), asar: fast ? fastener : null, manifest: fast ? manifest : null };
      /* Android installs only an APK matching the published hash: without a
         usable apk.sha256 the button stays disabled instead of failing after
         the click (and after the download). */
      if (window.MOBIN_ANDROID && apk && !(latest.sha && OK_URL.test(latest.sha.browser_download_url))) {
        say('فایل هش به‌روزرسانی (apk.sha256) در این انتشار نیست؛ تا وقتی انتشار آن را نداشته باشد «دانلود و نصب» غیرفعال است.', false);
        return;
      }
      say('نسخهٔ ' + v + ' آماده است.' + (fast
        ? ' به‌روزرسانی سریع: فقط بخش برنامه (حدود ۲ مگابایت) دانلود و جایگزین می‌شود و برنامه خودش دوباره باز می‌شود.'
        : latest.asset
          ? (window.MOBIN_ANDROID
            ? ' با زدن «دانلود و نصب» فایل روی همین دستگاه دریافت می‌شود، هش آن با فایل apk.sha256 انتشار بررسی می‌شود و بعد خودِ سیستم‌عامل تأیید نصب را می‌پرسد.'
            : ' با زدن «دانلود و نصب» فایل روی همین دستگاه دریافت می‌شود؛ خودِ سیستم‌عامل هم تأیید نصب را می‌پرسد.')
          : ' فایل نصب این دستگاه در انتشار عمومی نیست.'), !!(latest.asset || fast));
    } catch (e) {
      if (manual) alert('بررسی به‌روزرسانی انجام نشد؛ اتصال اینترنت و انتشار عمومی را بررسی کنید.');
      console.warn('Update check failed', e);
    } finally {
      busy = false;
      label('بررسی به‌روزرسانی');
    }
  }
  async function install() {
    if (!latest) return;
    const setupUrl = latest.asset && OK_URL.test(latest.asset.browser_download_url) ? latest.asset.browser_download_url : '';
    const asarUrl = latest.asar && OK_URL.test(latest.asar.browser_download_url) ? latest.asar.browser_download_url : '';
    const manUrl = latest.manifest && OK_URL.test(latest.manifest.browser_download_url) ? latest.manifest.browser_download_url : '';
    const fast = !!(asarUrl && manUrl && window.msDesktop);
    const shaUrl = latest.sha && OK_URL.test(latest.sha.browser_download_url) ? latest.sha.browser_download_url : '';
    if (!fast && !setupUrl) return;
    /* Android installs only what matches the published hash */
    if (window.MOBIN_ANDROID && !shaUrl) {
      say('فایل هش به‌روزرسانی (apk.sha256) در این انتشار نیست؛ نصب انجام نشد.', false);
      return;
    }
    const go = byId('bInstallUpdate');
    if (go) { go.disabled = true; go.textContent = fast ? 'در حال دانلود (۲ مگابایت)…' : 'در حال دانلود…'; }
    try {
      if (window.msDesktop) {
        const res = await window.msDesktop.cmd('installUpdate',
          window.MOBIN_ANDROID ? { apk: setupUrl, sha: shaUrl }
            : fast ? { asar: asarUrl, manifest: manUrl, setup: setupUrl || null }
              : setupUrl);
        if (!res || !res.ok) {
          const why = (res && res.error) || 'خطای نامشخص';
          say('دانلود یا اجرای نصب انجام نشد: ' + why, true);
          alert('دانلود یا اجرای نصب انجام نشد: ' + why);
          return;
        }
        if (res.fast) {
          say('نسخهٔ ' + (res.version || latest.version) + ' دانلود و بررسی شد؛ برنامه بسته و با نسخهٔ تازه باز می‌شود.', false);
          return;
        }
        if (window.MOBIN_ANDROID) {
          say('فایل نصب (APK) دریافت شد. برای تکمیل، نصب را در پنجرهٔ اندروید تأیید کنید.', false);
          alert('فایل APK آماده شد. در پنجره‌ای که باز می‌شود نصب را تأیید کنید. اگر پرسید، اجازهٔ «نصب برنامه‌های ناشناس» را برای این برنامه بدهید.');
        } else {
          say('فایل نصب ویندوز دریافت شد و برنامه بسته می‌شود تا نصب انجام شود. پروژه‌ها و تنظیمات شما دست‌نخورده می‌مانند.', false);
        }
        return;
      }
      window.open(setupUrl || asarUrl, '_blank', 'noopener');
    } catch (e) {
      say('دانلود یا اجرای نصب انجام نشد: ' + String((e && e.message) || e), true);
    } finally {
      if (go) { go.disabled = !latest || (!latest.asset && !latest.asar); go.textContent = 'دانلود و نصب'; }
    }
  }
  /* The automatic startup check talks to api.github.com, so it is a setting
     (تنظیمات ← عمومی ← «اینترنت و حریم خصوصی»). The button "بررسی به‌روزرسانی"
     in the app menu always works, whatever this says. */
  function autoCheckOn() {
    try {
      const s = JSON.parse(localStorage.getItem('ms6.settings') || '{}');
      return !s || s.autoUpdate !== false;
    } catch (e) { return true; }
  }
  function wire() {
    const checkBtn = byId('bCheckUpdate'), installBtn = byId('bInstallUpdate'), dismiss = byId('bDismissUpdate');
    if (checkBtn) checkBtn.addEventListener('click', () => check(true));
    if (installBtn) installBtn.addEventListener('click', install);
    if (dismiss) dismiss.addEventListener('click', () => { const n = byId('updateNote'); if (n) n.hidden = true; });
    setTimeout(() => { if (autoCheckOn()) check(false); }, 4500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true }); else wire();
})();
