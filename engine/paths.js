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
