import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { Transition, Variants } from "framer-motion";
import { useLocation } from "react-router-dom";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import DashboardLayout from "./DashboardLayout";

const MotionDiv = lazyWithRetry(() =>
  import("framer-motion").then((mod) => ({ default: mod.motion.div })),
);

const MOTION_WAIT_MS = 1000;

// A route remount must not restart the wait or hide a page that already fell back.
let motionWaitPath = "";
let motionWaitStartedAt = 0;
let motionSkippedPath = "";

function motionWaitRemaining(pathname: string) {
  const now = Date.now();
  if (motionWaitPath !== pathname) {
    motionWaitPath = pathname;
    motionWaitStartedAt = now;
    if (motionSkippedPath !== pathname) motionSkippedPath = "";
  }
  return Math.max(0, MOTION_WAIT_MS - (now - motionWaitStartedAt));
}

interface PageTransitionProps {
  children: ReactNode;
}

// Routes rendered without the app shell (no sidebar / bottom nav)
const CHROMELESS_ROUTES = ["/auth", "/trust", "/install", "/unauthorized"];


const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  animate: {
    opacity: 1,
    y: 0,
  },
  exit: {
    opacity: 0,
    y: -8,
  },
};

const pageTransition: Transition = {
  type: "tween",
  ease: [0.4, 0, 0.2, 1],
  duration: 0.2,
};

function MarkMotionReady({ readyRef }: { readyRef: { current: boolean } }) {
  // Commit only. A render that suspends is discarded, but a ref write during
  // that render would stick and cancel the timeout while the chunk is still loading.
  useEffect(() => {
    readyRef.current = true;
  }, [readyRef]);
  return null;
}

const PageTransition = ({ children }: PageTransitionProps) => {
  const { pathname } = useLocation();
  const isChromeless =
    CHROMELESS_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    (typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("embed") === "1");

  const motionReadyRef = useRef(false);
  const [skipMotion, setSkipMotion] = useState(() => motionSkippedPath === pathname);

  useEffect(() => {
    if (skipMotion || motionSkippedPath === pathname) return;
    const timer = window.setTimeout(() => {
      if (!motionReadyRef.current) {
        motionSkippedPath = pathname;
        setSkipMotion(true);
      }
    }, motionWaitRemaining(pathname));
    return () => window.clearTimeout(timer);
  }, [pathname, skipMotion]);

  // Hung chunk: show the page with no animation, and do not switch back to
  // MotionDiv on this mount if the chunk arrives later. The hidden loader keeps
  // lazyWithRetry active so a missing chunk can still reload once.
  const content = skipMotion ? (
    <>
      {children}
      <Suspense fallback={null}>
        <MotionDiv aria-hidden="true" style={{ display: "none" }} />
      </Suspense>
    </>
  ) : (
    <Suspense
      fallback={
        <div style={{ opacity: 0 }} aria-hidden="true">
          {children}
        </div>
      }
    >
      <MarkMotionReady readyRef={motionReadyRef} />
      <MotionDiv
        initial="initial"
        animate="animate"
        exit="exit"
        variants={pageVariants}
        transition={pageTransition}
      >
        {children}
      </MotionDiv>
    </Suspense>
  );

  if (isChromeless) return content;

  return <DashboardLayout>{content}</DashboardLayout>;
};


export default PageTransition;
