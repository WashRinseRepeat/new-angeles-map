// Trips off the map, such as New Angeles' ride up the Beanstalk. A pack names its module in SETTING.offworld,
// and the rail gets a tab that calls the module's open(). While a trip runs, the module sets these hooks:
//   tick(dt, t): runs after the map's own camera work, so the trip owns the camera for the frame.
//   frame(dt, t): runs before the map updates. When it returns true the trip has drawn the frame itself, and the
//     city rests: no movement, no render.
//   after(): runs right after the city's frame is drawn, while the canvas still holds it.
// active is true for the whole trip. The map ignores clicks on its places while it is.
// building is true while the module builds its stops behind the map. Outside a trip, auto quality rests then.
// covered is true while the module's panel covers the whole map. The map then draws nothing.

export const OFFWORLD = { active: false, building: false, covered: false, tick: null, frame: null, after: null };
