// The Go view owns selection. This article only mirrors its sample index.
const frame = document.querySelector('#sample');
const next = document.querySelector('#next');
const chapters = [...document.querySelectorAll('.chapter')];
const story = document.querySelector('#story');
let current = 0;
function show(index) {
  current = index;
  story.dataset.moment = String(index);
  chapters.forEach((chapter, i) => { chapter.hidden = i !== index; });
  document.querySelector('#sequence-count').textContent = '0' + (index + 1) + ' / 03';
  next.querySelector('span').textContent = chapters[index].dataset.next;
  next.disabled = false;
  next.hidden = false;
}
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
  const { sample, moment, height } = event.data || {};
  if (sample !== 'alma-everos' || !Number.isInteger(moment) || moment < 0 || moment >= chapters.length) return;
  if (Number.isInteger(height) && height >= 320 && height <= 1400) {
    frame.style.height = (height + 2) + 'px';
    frame.contentDocument.documentElement.classList.add('fitted');
  }
  show(moment);
});
// The comparison and film still work if WebAssembly is unavailable.
setTimeout(() => { if (next.disabled) next.hidden = true; }, 20000);
next.addEventListener('click', () => {
  const select = frame.contentWindow.selectCheckIn;
  if (typeof select === 'function') select((current + 1) % chapters.length);
});
const film = document.querySelector('video');
document.querySelector('.watch').addEventListener('click', () => {
  film.play().catch(() => {});
});
if (document.documentElement.lang === 'en' && new URLSearchParams(location.search).get('lang') === 'zh') {
  location.replace('zh/' + location.hash);
}
