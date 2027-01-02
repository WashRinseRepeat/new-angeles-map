// Scripted paths that review mode (review.js) can pause and scrub: maglev rides (ride.js), audio tours
// (audiotour.js), the Beanstalk trip (the pack's offworld module) and the Moon's tube-lev rides. Each source sets its
// entry once, and live() says whether it runs now. Positions are in seconds along the path.
//
//   live()       true while the path owns the camera
//   kind         'ride', 'tour', 'trip' or 'tubelev', the key of its entry
//   name()       the path's name, such as 'Loop Line'
//   sub()        a short line under the name, or ''
//   len()        the path's length in seconds
//   at()         the position now
//   paused(), pause(on)
//   seek(s)      moves to s and pauses there
//   ticks()      [{ t, name }] stops along the path
//   link()       URL parameters that bring the spot back, such as { ride: 'Loop Line', at: 192.4 }
//   start(q)     starts the path from such parameters (URLSearchParams) and resolves once it runs
//   stop()       ends it, as its own close button does

// REVIEW.on turns on review mode's clocks, such as the Beanstalk trip's. ?review=1 or the tuning panel's Feedback
// button sets it.

export const REVIEW = { on: new URLSearchParams(location.search).get('review') === '1' };
export const PATHS = {};
export const activePath = () => Object.values(PATHS).find(p => p.live()) ?? null;

// A link's parameters name its path: ?ride=Grand%20Loop, ?trip=root>midway or ?listen=s07, with &at= for the second along
// it. A ride link with beanstalk=moon is a tube-lev ride. Its path exists once the Moon has built, which can take minutes,
// and it runs at the Moon's stop, so the Beanstalk trip that brought the visitor there keeps going. In review mode a path
// holds at its second, and otherwise it runs on.

export const kindOf = q => q.has('ride') ? (q.get('beanstalk') === 'moon' || q.get('stop') === 'moon' ? 'tubelev' : 'ride') : q.has('listen') ? 'tour' : q.has('trip') ? 'trip' : null;
export async function startPath(q) {
  const kind = kindOf(q);
  if (!kind) return;
  if (kind === 'trip' && !PATHS.trip) {
    document.querySelector('#nav [data-tab=offworld]')?.click();
    for (let i = 0; i < 300 && !PATHS.trip; i++) await new Promise(done => setTimeout(done, 100));
  }
  for (let i = 0; i < 3000 && kind === 'tubelev' && !PATHS.tubelev; i++) await new Promise(done => setTimeout(done, 100));
  if (!PATHS[kind]) throw new Error('this path is not available on this page');
  for (const p of Object.values(PATHS)) if (p !== PATHS[kind] && p.live() && !(kind === 'tubelev' && p === PATHS.trip)) p.stop();
  await PATHS[kind].start(q);
}
