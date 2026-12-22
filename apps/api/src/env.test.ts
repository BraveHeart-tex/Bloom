import { expectTypeOf, test } from "vitest";

test("Env types the bindings wrangler.jsonc declares in every environment", () => {
  expectTypeOf<Cloudflare.Env["ASSETS"]>().toEqualTypeOf<Fetcher>();
  expectTypeOf<Cloudflare.Env["DB"]>().toEqualTypeOf<D1Database>();
});
