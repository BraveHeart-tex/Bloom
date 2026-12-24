export interface System {
  now: () => Date;
  randomBytes: (length: number) => Uint8Array;
  fetch: typeof fetch;
}
