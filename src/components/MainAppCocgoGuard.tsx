import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { leaveCocgoIfInstalledMainApp } from "@/lib/mainAppWindow";

/**
 * In-app (client-side) navigation does not reload index.html, so this watches route changes and
 * sends the installed main coc app back home if it lands on /go. Full page loads are handled by
 * the inline script in index.html before React mounts.
 */
const MainAppCocgoGuard = () => {
  const location = useLocation();
  useEffect(() => {
    leaveCocgoIfInstalledMainApp();
  }, [location.pathname]);
  return null;
};

export default MainAppCocgoGuard;
