// The screen boxes of a stop's open panels and round buttons, which its labels stay out of. The returned function reads
// the layout only after a panel opened, shut or changed size.

const IDS = ['nav', 'bsCard', 'music', 'gfx', 'help', 'musicPanel', 'gfxPanel', 'helpPanel'];

export function panels() {
  let boxes = [], stale = true;
  const mark = () => { stale = true; }, seen = new ResizeObserver(mark);
  const els = IDS.map(id => document.getElementById(id)).filter(Boolean);
  els.forEach(el => seen.observe(el));
  addEventListener('resize', mark);
  return () => {
    if (!stale) return boxes;
    stale = false;
    return (boxes = els.map(el => el.getBoundingClientRect()).filter(r => r.width).map(r => [r.left, r.top, r.right, r.bottom]));
  };
}
