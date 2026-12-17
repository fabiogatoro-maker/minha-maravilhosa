'use strict';

const { HttpError } = require('./util');

/**
 * Parser de multipart/form-data sem dependências externas.
 * Retorna { fields, files } onde files = [{ field, filename, contentType, data }].
 */
function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) throw new HttpError(400, 'Envio inválido (multipart sem boundary).');
  const boundary = Buffer.from(`--${match[1] || match[2]}`);
  const fields = {};
  const files = [];

  let start = buffer.indexOf(boundary);
  while (start !== -1) {
    start += boundary.length;
    if (buffer[start] === 45 && buffer[start + 1] === 45) break; // "--" final
    if (buffer[start] === 13 && buffer[start + 1] === 10) start += 2;

    const end = buffer.indexOf(boundary, start);
    if (end === -1) break;

    let part = buffer.subarray(start, end);
    if (part.length >= 2 && part[part.length - 2] === 13 && part[part.length - 1] === 10) {
      part = part.subarray(0, part.length - 2);
    }

    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd !== -1) {
      const rawHeaders = part.subarray(0, headerEnd).toString('utf8');
      const data = part.subarray(headerEnd + 4);
      const headers = {};
      for (const line of rawHeaders.split('\r\n')) {
        const idx = line.indexOf(':');
        if (idx === -1) continue;
        headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
      }
      const disposition = headers['content-disposition'] || '';
      const nameMatch = /name="([^"]*)"/i.exec(disposition);
      const fileMatch = /filename="([^"]*)"/i.exec(disposition);
      const field = nameMatch ? nameMatch[1] : 'campo';
      if (fileMatch) {
        if (fileMatch[1]) {
          files.push({
            field,
            filename: fileMatch[1].replace(/[/\\]/g, '_').slice(0, 180),
            contentType: (headers['content-type'] || 'application/octet-stream').toLowerCase(),
            data,
          });
        }
      } else {
        fields[field] = data.toString('utf8');
      }
    }
    start = end;
  }

  return { fields, files };
}

/** Identifica o tipo real do arquivo pelos primeiros bytes. */
function sniffKind(buffer) {
  if (!buffer || buffer.length < 12) return null;
  const hex = buffer.subarray(0, 12).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex.startsWith('89504e47')) return 'image/png';
  if (hex.startsWith('47494638')) return 'image/gif';
  if (hex.startsWith('52494646') && buffer.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buffer.subarray(4, 8).toString() === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString();
    if (brand.startsWith('M4A') || brand.startsWith('mp42') && false) return 'audio/mp4';
    return 'video/mp4';
  }
  if (hex.startsWith('1a45dfa3')) return 'video/webm';
  if (hex.startsWith('494433') || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (hex.startsWith('52494646') && buffer.subarray(8, 12).toString() === 'WAVE') return 'audio/wav';
  if (hex.startsWith('4f676753')) return 'audio/ogg';
  return null;
}

module.exports = { parseMultipart, sniffKind };
