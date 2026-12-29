// Shared mutable engine state. Modules read and assign these through S, because imported bindings are read-only.
// covers(position, direction) tells whether a camera there sees the centre landmark's interior or a tunnel and not the city.

export const H = {};
export const S = { FRAME: null, DECOR: null, flicker: [], BASE: new Map(), trafficT: 0, covers: undefined };
