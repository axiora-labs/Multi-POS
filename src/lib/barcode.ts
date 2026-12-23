// Minimal Code 128 encoder (code sets B and C). Readable by every common
// handheld and camera scanner, including the ZXing scanner used on the Sell screen.

const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const START_C = 105;
const STOP = 106;

/** Characters Code 128 set B can carry (printable ASCII). */
export function isEncodable(value: string) {
  return value.length > 0 && value.length <= 48 && /^[\x20-\x7E]+$/.test(value);
}

/** Symbol values (start, data, checksum, stop) for a string. */
export function code128Values(value: string): number[] {
  if (!isEncodable(value)) throw new Error('Barcode text must be 1-48 printable characters.');
  const numeric = /^\d+$/.test(value) && value.length % 2 === 0 && value.length >= 4;
  const data: number[] = [];
  if (numeric) {
    for (let i = 0; i < value.length; i += 2) data.push(Number(value.slice(i, i + 2)));
  } else {
    for (const ch of value) data.push(ch.charCodeAt(0) - 32);
  }
  const start = numeric ? START_C : START_B;
  let sum = start;
  data.forEach((v, i) => { sum += v * (i + 1); });
  return [start, ...data, sum % 103, STOP];
}

/** Bars as a run of module widths, alternating bar/space, starting with a bar. */
export function code128Modules(value: string): boolean[] {
  const out: boolean[] = [];
  for (const v of code128Values(value)) {
    PATTERNS[v].split('').forEach((w, i) => { for (let k = 0; k < Number(w); k++) out.push(i % 2 === 0); });
  }
  return out;
}

/** Inline SVG markup for a barcode, with a 10-module quiet zone on each side. */
export function code128Svg(value: string, { height = 40 }: { height?: number } = {}) {
  const modules = code128Modules(value);
  const quiet = 10;
  const width = modules.length + quiet * 2;
  let rects = '';
  let i = 0;
  while (i < modules.length) {
    if (!modules[i]) { i++; continue; }
    let j = i;
    while (j < modules.length && modules[j]) j++;
    rects += `<rect x="${i + quiet}" y="0" width="${j - i}" height="${height}"/>`;
    i = j;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000">${rects}</svg>`;
}

/** In-store EAN-13 style number (prefix 20-29 is reserved for internal use). */
export function internalBarcode(seed = Math.random()) {
  const body = '20' + String(Math.floor(seed * 1e10)).padStart(10, '0');
  const sum = body.split('').reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return body + ((10 - (sum % 10)) % 10);
}
