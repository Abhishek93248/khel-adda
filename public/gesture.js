/** Fills an element with the animated phone for one movement. */
export function gesture(el, move, swipe = false) {
  if (el.dataset.move === move && el.classList.contains('swipe') === swipe && el.firstChild) return;
  el.className = 'ges' + (swipe ? ' swipe' : ''); el.dataset.move = move; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg class="arc" viewBox="0 0 220 190"><path class="d" d="M168 24c26 40 26 92-2 132m-16-10 15 12 8-18"/><path class="u" d="M166 158c28-40 28-92 2-132m-17 9 17-11 7 19"/><path class="s" d="M34 46c44-36 108-36 152 0m-18 5 20-3-3-20"/></svg><i class="ring"></i><i class="ring"></i><div class="ph"></div><i class="tip"></i>';
}
