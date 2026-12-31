/*
 * Fills the two lists on community.html from the public interface of GitHub, without a key.
 *
 *   <div class="repos" data-forks="name name">   forks of these repositories of OWNER, by stars
 *   <div class="repos" data-topic="topic">       repositories with this topic, by stars
 *
 * Everything in the answers is written by strangers: it goes into the page as text only, and
 * links lead to https://github.com/ only. What came of it is also told to screen readers, in #lists. Answers are kept for an hour in this browser tab,
 * since GitHub allows a visitor 60 requests an hour.
 */
(() => {
  'use strict';

  const OWNER = 'Type10-OS';
  const API = 'https://api.github.com/';
  const HOUR = 3600 * 1000;
  const MOST = 30;                 // entries shown in a list

  const WHY = {
    offline: 'The list could not be loaded because GitHub is not responding. You may be offline.',
    limited: 'GitHub limits how often this list can be loaded. Try again in an hour.',
    missing: 'GitHub could not find this list.',
    other: 'The list could not be loaded.',
  };

  function kept(key) {
    try {
      const { time, items } = JSON.parse(sessionStorage.getItem(key));
      return Date.now() - time < HOUR && Array.isArray(items) ? items : null;
    } catch { return null; }
  }

  function keep(key, items) {
    try { sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), items })); } catch { /* storage may be off */ }
  }

  const text = (value) => (typeof value === 'string' ? value : '');

  // Only what the page shows, and only entries that lead to GitHub.
  function tidy(list, from) {
    return list.filter((r) => r && text(r.html_url).startsWith('https://github.com/')).map((r) => ({
      name: text(r.full_name), url: r.html_url, from,
      about: text(r.description).slice(0, 300),
      stars: Number.isSafeInteger(r.stargazers_count) ? r.stargazers_count : 0,
      changed: text(r.pushed_at),
      archived: r.archived === true,
    }));
  }

  async function load(path, from) {
    const key = 'type10:' + path;
    const old = kept(key);
    if (old) return old;
    let answer;
    try {
      answer = await fetch(API + path, {
        headers: { Accept: 'application/vnd.github+json' },
        referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(15000),
      });
    } catch { throw new Error('offline'); }
    if (answer.status === 403 || answer.status === 429) throw new Error('limited');
    if (answer.status === 404) throw new Error('missing');
    if (!answer.ok) throw new Error('other');
    let data;
    try { data = await answer.json(); } catch { throw new Error('other'); }
    const list = Array.isArray(data) ? data : data?.items;
    if (!Array.isArray(list)) throw new Error('other');
    const items = tidy(list, from);
    keep(key, items);
    return items;
  }

  function make(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  }

  function month(iso) {
    const date = new Date(iso);
    return isNaN(date) ? '' : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  function entry(repo) {
    const li = make('li');
    const link = make('a', '', repo.name);
    link.href = repo.url;
    link.rel = 'nofollow noopener';
    const first = make('div');
    first.append(link);
    const stars = repo.stars === 1 ? '1 star' : `${repo.stars} stars`;
    const when = month(repo.changed);
    const meta = make('p', 'meta', stars);
    if (when) meta.append(make('br'), `Last change ${when}`);
    if (repo.archived) meta.append(make('br'), 'Archived');
    li.append(first, make('p', 'what', repo.about || 'No description.'), meta);
    if (repo.from) first.append(make('span', 'meta from', ` fork of ${repo.from}`));
    return li;
  }

  const say = (box, message) => box.replaceChildren(make('p', 'status', message));
  const tell = (message) => document.getElementById('lists').append(make('span', '', message + ' '));

  function show(box, items, empty) {
    if (!items.length) { say(box, empty); tell(empty); return; }
    items.sort((a, b) => b.stars - a.stars || b.changed.localeCompare(a.changed));
    const list = make('ul');
    list.append(...items.slice(0, MOST).map(entry));
    box.replaceChildren(list);
    tell(`${box.dataset.forks ? 'Forks' : 'Projects'} loaded: ${list.children.length}.`);
    if (items.length > MOST) box.append(make('p', 'more quiet', 'There are more on GitHub.'));
  }

  async function forks(box) {
    const names = box.dataset.forks.split(' ');
    const all = await Promise.allSettled(names.map((name) =>
      load(`repos/${OWNER}/${name}/forks?sort=stargazers&per_page=100`, name)));
    const good = all.filter((r) => r.status === 'fulfilled');
    if (!good.length) throw all[0].reason;
    show(box, good.flatMap((r) => r.value), 'There are no forks yet.');
    if (good.length < all.length) box.append(make('p', 'more quiet', 'Part of the list could not be loaded.'));
  }

  async function topic(box) {
    const query = encodeURIComponent(`topic:${box.dataset.topic} fork:true`);
    const items = await load(`search/repositories?q=${query}&sort=stars&order=desc&per_page=100`, '');
    show(box, items.filter((r) => !r.name.startsWith(OWNER + '/')), 'No projects are listed yet.');
  }

  for (const box of document.querySelectorAll('[data-forks], [data-topic]')) {
    say(box, 'Loading the list from GitHub.');
    (box.dataset.forks ? forks(box) : topic(box)).catch((error) => {
      const why = WHY[error.message] || WHY.other;
      say(box, `${why} The links below open the lists on GitHub.`);
      tell(why);
    });
  }
})();
