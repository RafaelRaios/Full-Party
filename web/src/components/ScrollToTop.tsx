import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/** Each new page starts at the top, so an expanded card is seen from its header. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return null;
}
