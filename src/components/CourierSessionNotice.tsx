import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { isInstalledMainAppWindow } from "@/lib/mainAppWindow";

export const COURIER_SESSION_MESSAGE = "الحساب ده حساب مندوب — افتح cocgo أو سجّل خروج";

/**
 * Shown in the main coc app when the signed-in session is a cocgo courier account.
 * Instead of silently redirecting to /go (which looked like "coc opens cocgo"), say what is going on.
 * Signing out here only clears the MAIN app session; the cocgo session (its own storage key) is untouched.
 */
const CourierSessionNotice = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  // Inside the installed coc window /go is bounced back here by the window guard, so only offer
  // the link in a normal browser tab; in the installed window the courier opens the cocgo icon instead.
  const installedMain = isInstalledMainAppWindow();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <div
      dir="rtl"
      data-testid="courier-session-notice"
      className="min-h-screen flex items-center justify-center bg-background p-6"
    >
      <div className="max-w-sm w-full rounded-2xl border bg-card p-6 text-center space-y-4 shadow-sm">
        <p className="text-lg font-bold leading-relaxed">{COURIER_SESSION_MESSAGE}</p>
        {installedMain && (
          <p className="text-sm text-muted-foreground">افتح تطبيق cocgo من أيقونته على الشاشة الرئيسية.</p>
        )}
        <div className="flex flex-col gap-2">
          {!installedMain && (
            <Button asChild>
              <a href="/go">افتح cocgo</a>
            </Button>
          )}
          <Button variant="outline" onClick={() => void handleSignOut()}>
            تسجيل خروج
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CourierSessionNotice;
