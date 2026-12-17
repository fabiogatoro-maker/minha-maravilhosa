'use strict';

const QRCode = require('../vendor/QRCode');
const QRErrorCorrectLevel = require('../vendor/QRCode/QRErrorCorrectLevel');

/** Matriz booleana do QR Code (true = módulo escuro). */
function qrMatrix(text, level = 'M') {
  const qr = new QRCode(-1, QRErrorCorrectLevel[level] || QRErrorCorrectLevel.M);
  qr.addData(String(text));
  qr.make();
  const size = qr.getModuleCount();
  const rows = [];
  for (let r = 0; r < size; r += 1) {
    const row = [];
    for (let c = 0; c < size; c += 1) row.push(qr.isDark(r, c));
    rows.push(row);
  }
  return rows;
}

function qrSvg(text, options = {}) {
  const {
    margin = 4,
    scale = 8,
    dark = '#2b1218',
    light = '#ffffff',
    title = 'QR Code',
  } = options;
  const rows = qrMatrix(text, options.level || 'M');
  const count = rows.length;
  const total = (count + margin * 2) * scale;
  let path = '';
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (rows[r][c]) path += `M${(c + margin) * scale} ${(r + margin) * scale}h${scale}v${scale}h-${scale}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}" role="img" aria-label="${title}">
<rect width="100%" height="100%" fill="${light}"/>
<path d="${path}" fill="${dark}"/>
</svg>`;
}

module.exports = { qrMatrix, qrSvg };
