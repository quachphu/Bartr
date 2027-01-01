// A tiny JPEG made by hand, with the secrets that a phone camera can hide in one.
const segment = (marker: number, body: number[]) => [
  0xff,
  marker,
  (body.length + 2) >> 8,
  (body.length + 2) & 0xff,
  ...body,
];
const letters = (text: string) => [...new TextEncoder().encode(text)];

export const secret = 'GPS 33.78 -118.11';
export const pixels = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];

type Options = { width?: number; height?: number; hidden?: boolean };
export function jpeg({ width = 800, height = 1000, hidden = false }: Options = {}): Uint8Array {
  const size = [height >> 8, height & 0xff, width >> 8, width & 0xff];
  return new Uint8Array([
    ...[0xff, 0xd8],
    ...segment(0xe0, letters('JFIF\0')),
    ...(hidden ? segment(0xe1, letters(`Exif\0\0${secret}`)) : []),
    ...segment(0xe2, letters('ICC_PROFILE\0color')),
    ...(hidden ? segment(0xfe, letters(`note ${secret}`)) : []),
    ...segment(0xc0, [8, ...size, 1, 1, 0x11, 0]),
    ...segment(0xda, [1, 1, 0, 0, 63, 0]),
    ...pixels,
    ...[0xff, 0xd9],
    ...(hidden ? letters(`a short video after the end ${secret}`) : []),
  ]);
}

export const asText = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);
