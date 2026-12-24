// Chrome sets up a worker's first canvas on the page's thread, so the worker waits there while the page builds. A worker
// that paints imports this first, because the page still waits for the city file then.

const g = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true });
g.fillRect(0, 0, 4, 4);
g.getImageData(0, 0, 1, 1);
