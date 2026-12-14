// Cloudflare Worker: serves the SPA from static assets and proxies /api/*.
// wrangler.jsonc runs this code only for /api/*; everything else is served
// straight from the assets (index.html for unknown paths).
import { isApiPath, proxyToApi } from "./proxy";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  API_ORIGIN?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (isApiPath(new URL(request.url).pathname)) {
      return proxyToApi(request, env.API_ORIGIN);
    }
    return env.ASSETS.fetch(request);
  },
};
