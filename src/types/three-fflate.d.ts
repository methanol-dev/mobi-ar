declare module 'three/examples/jsm/libs/fflate.module.js' {
  export interface ZipFileOptions {
    level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    extra?: Record<number, Uint8Array>;
  }

  export type ZippableEntry = Uint8Array | readonly [Uint8Array, ZipFileOptions];
  export type Zippable = Record<string, ZippableEntry>;

  export function unzipSync(data: Uint8Array): Record<string, Uint8Array>;
  export function zipSync(data: Zippable, opts?: ZipFileOptions): Uint8Array;
  export function strToU8(str: string, latin1?: boolean): Uint8Array;
  export function strFromU8(arr: Uint8Array, latin1?: boolean): string;
}
