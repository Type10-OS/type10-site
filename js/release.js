/*
 * Shows the latest release and its size in #release on install.html, from the public interface of
 * GitHub, without a key. The answer is kept for an hour in this browser tab. Without an answer the
 * line stays empty; the button beside it leads to the releases in any case.
 */
(() => {
  'use strict';

  const URL = 'https://api.github.com/repos/Type10-OS/titan2elite/releases?per_page=1';
  const KEY = 'type10:release', HOUR = 3600 * 1000;

  function kept() {
    try {
      const { time, line } = JSON.parse(sessionStorage.getItem(KEY));
      return Date.now() - time < HOUR && typeof line === 'string' ? line : null;
    } catch { return null; }
  }

  async function load() {
    const answer = await fetch(URL, {
      headers: { Accept: 'application/vnd.github+json' },
      referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(15000),
    });
    if (!answer.ok) throw new Error(String(answer.status));
    const [release] = await answer.json();
    const image = release.assets.find((a) => /^Type10-OS-.*\.zip$/.test(a.name));
    const parts = [`Version ${release.tag_name}`];
    if (release.prerelease) parts.push('pre-release');
    if (image) parts.push(`${(image.size / 1e9).toFixed(1)} GB`);
    const line = parts.join(', ');
    try { sessionStorage.setItem(KEY, JSON.stringify({ time: Date.now(), line })); } catch { /* storage may be off */ }
    return line;
  }

  (async () => {
    try { document.getElementById('release').textContent = kept() ?? await load(); } catch { /* the line stays empty */ }
  })();
})();
