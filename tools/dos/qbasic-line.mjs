// Reference model of QBasic 1.1's LINE (x0,y0)-(x1,y1) pixel set, found from the raster probe and
// checked by tools/dos/raster-rules.mjs: 576/576 grid lines and the sun-ray / fan image at 0 px.
// Endpoints are ordered left to right (vertical: top to bottom); minor offset = floor(d * t / D + 3/4).

export function lineQBasic(x0, y0, x1, y1) {
  const pts = [];
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  if (x0 > x1 || (x0 === x1 && y0 > y1)) [x0, y0, y1] = [x1, y1, y0]; // x1 is not read after the swap
  if (dx >= dy) {
    const sy = y1 >= y0 ? 1 : -1;
    for (let t = 0; t <= dx; t++) pts.push([x0 + t, y0 + sy * (dx === 0 ? 0 : Math.floor((dy * t * 4 + 3 * dx) / (dx * 4)))]);
  } else {
    const sy = y1 >= y0 ? 1 : -1;
    for (let t = 0; t <= dy; t++) pts.push([x0 + Math.floor((dx * t * 4 + 3 * dy) / (dy * 4)), y0 + sy * t]);
  }
  return pts;
}
