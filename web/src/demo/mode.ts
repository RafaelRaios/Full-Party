/** Path prefix of the demo: the same app, served with mocked data. */
export const demoBase = "/demo";

export function isDemoPath(pathname: string): boolean {
  return pathname === demoBase || pathname.startsWith(`${demoBase}/`);
}

/**
 * Decided once, when the page loads. The router uses demoBase as its basename
 * in demo mode, so in-app navigation never leaves the demo.
 */
export const isDemo = typeof window !== "undefined" && isDemoPath(window.location.pathname);
