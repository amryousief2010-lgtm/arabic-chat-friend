import { Suspense, type ReactNode } from "react";
import type { Transition, Variants } from "framer-motion";
import { useLocation } from "react-router-dom";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import DashboardLayout from "./DashboardLayout";

const MotionDiv = lazyWithRetry(() =>
  import("framer-motion").then((mod) => ({ default: mod.motion.div })),
);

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

const PageTransition = ({ children }: PageTransitionProps) => {
  const { pathname } = useLocation();
  const isChromeless =
    CHROMELESS_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    (typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("embed") === "1");

  const content = (
    <Suspense
      fallback={
        <div style={{ opacity: 0 }} aria-hidden="true">
          {children}
        </div>
      }
    >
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
