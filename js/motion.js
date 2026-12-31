/*
 * Plays the drawings of the swipes on index.html when they come into view, and again when the mouse
 * enters one. The movement itself is in css/site.css. Without this script the drawings stand still.
 */
(() => {
  'use strict';

  function play(figure) {
    figure.classList.remove('play');
    figure.getBoundingClientRect();                // so that the movement begins anew
    figure.classList.add('play');
  }
  const moving = (figure) => figure.getAnimations({ subtree: true }).some((a) => a.playState === 'running');

  const views = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) play(target); else target.classList.remove('play');
  }), { threshold: 0.6 });

  for (const figure of document.querySelectorAll('.swipes figure')) {
    views.observe(figure);
    figure.addEventListener('pointerenter', () => { if (!moving(figure)) play(figure); });
  }
})();
