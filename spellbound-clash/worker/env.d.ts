declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    PIN_PEPPER: string;
  }
}

interface Env extends Cloudflare.Env {}
