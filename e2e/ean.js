// EAN-13 als Bitfolge und als Bild (für Tests des Barcode-Scanners)
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function check(d12) { let s = 0; for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1); return String((10 - s % 10) % 10); }
function bits(code) {
  const d = code.length === 12 ? code + check(code) : code;
  let b = '101';
  for (let i = 1; i <= 6; i++) b += (P[+d[0]][i - 1] === 'L' ? L : G)[+d[i]];
  b += '01010';
  for (let i = 7; i <= 12; i++) b += R[+d[i]];
  return b + '101';
}
// Skript für den Browser: zeichnet den Code auf ein Canvas und gibt eine data-URL zurück
const drawFn = `(bits, m) => { const c = document.createElement('canvas'); m = m || 4; c.width = (bits.length + 22) * m; c.height = 90 * m / 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let i = 0; i < bits.length; i++) if (bits[i] === '1') x.fillRect((i + 11) * m, 10, m, c.height - 20); return c; }`;
module.exports = { bits, check, drawFn };
