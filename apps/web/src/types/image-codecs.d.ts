declare module 'pngjs' {
  export class PNG {
    static sync: {
      read(buffer: Buffer): { width: number; height: number; data: Buffer };
    };
  }
}

declare module 'jpeg-js' {
  export function encode(
    rawImageData: { data: Uint8Array | Buffer; width: number; height: number },
    quality?: number
  ): { data: Buffer; width: number; height: number };
}
