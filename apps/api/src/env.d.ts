declare namespace Cloudflare {
  interface Env extends Pick<DevEnv, keyof DevEnv & keyof ProdEnv> {}
}
