const largestSide = 4096;

/** Parts that the picture needs to look right. Everything else can hide a place, a name or a second picture. */
function isNeeded(marker: number, body: Uint8Array): boolean {
  const isAppPart = marker >= 0xe0 && marker <= 0xef;
  if (!isAppPart) return marker !== 0xfe; // 0xfe is a written comment
  const name = new TextDecoder('latin1').decode(body.subarray(0, 12));
  return (
    (marker === 0xe0 && name.startsWith('JFIF\0')) ||
    (marker === 0xe2 && name.startsWith('ICC_PROFILE\0')) ||
    (marker === 0xee && name.startsWith('Adobe'))
  );
}

const isFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** The same picture without hidden data such as the place of the photo. Null if it is not a usable JPEG. */
export function cleanJpeg(bytes: Uint8Array): Uint8Array | null {
  const at = (index: number) => bytes[index] ?? -1;
  if (at(0) !== 0xff || at(1) !== 0xd8) return null;

  const kept = [bytes.subarray(0, 2)];
  let hasSize = false;
  let position = 2;
  while (position + 1 < bytes.length) {
    if (at(position) !== 0xff) return null;
    const marker = at(position + 1);
    if (marker === 0xd9) {
      kept.push(bytes.subarray(position, position + 2));
      return hasSize ? joined(kept) : null;
    }

    const end = position + 2 + at(position + 2) * 256 + at(position + 3);
    if (end < position + 4 || end > bytes.length) return null;
    const body = bytes.subarray(position + 4, end);
    if (isFrame(marker)) {
      const [, high1 = 0, low1 = 0, high2 = 0, low2 = 0] = body;
      const sides = [high1 * 256 + low1, high2 * 256 + low2];
      if (sides.some((side) => side < 1 || side > largestSide)) return null;
      hasSize = true;
    }

    let next = end;
    if (marker === 0xda) {
      // The pixels follow. They end at the next marker that is not an escaped 0xff or a restart point.
      while (next < bytes.length) {
        const code = at(next + 1);
        if (at(next) === 0xff && code !== 0x00 && !(code >= 0xd0 && code <= 0xd7)) break;
        next += 1;
      }
    }
    if (isNeeded(marker, body)) kept.push(bytes.subarray(position, next));
    position = next;
  }
  return null;
}

function joined(parts: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let position = 0;
  for (const part of parts) {
    all.set(part, position);
    position += part.length;
  }
  return all;
}
