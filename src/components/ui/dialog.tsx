import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // Default: never taller than the viewport, scroll inside instead of clipping (top = title, bottom = save button).
        // Any dialog passing its own max-h-* / overflow-* overrides these via tailwind-merge.
        "fixed left-[50%] top-[50%] z-50 grid max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 overflow-y-auto overscroll-contain border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
        // Keep the close (X) anchor + the first child in the same grid row so the anchor adds no extra row/gap.
        "[&>.dialog-close-anchor]:row-start-1 [&>.dialog-close-anchor+*]:row-start-1",
        className,
      )}
      {...props}
    >
      {/* Zero-height sticky anchor: keeps the X pinned to the dialog corner while the content scrolls. */}
      <div className={dialogCloseAnchorClass}>
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity data-[state=open]:bg-accent data-[state=open]:text-muted-foreground hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </div>
      {children}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

/**
 * Anchor for the dialog close (X) button.
 * - grid dialogs (default): sticky, shares row 1 with the first child (no added row/gap) and is pulled out
 *   into the padding box so the X stays 16px from the dialog corner for any padding (sm:p-6 is handled
 *   by a plain CSS rule in src/index.css, because Tailwind mis-escapes the nested \.).
 * - flex dialogs ("flex flex-col ..."): absolutely positioned like the original button, so flex gap/margins
 *   are untouched.
 */
const dialogCloseAnchorClass = cn(
  "dialog-close-anchor pointer-events-none sticky z-10 col-span-full h-0",
  "top-[-1.5rem] -mx-6 -mt-6",
  "[.p-0>&]:top-0 [.p-0>&]:mx-0 [.p-0>&]:mt-0",
  "[.p-2>&]:top-[-0.5rem] [.p-2>&]:-mx-2 [.p-2>&]:-mt-2",
  "[.p-3>&]:top-[-0.75rem] [.p-3>&]:-mx-3 [.p-3>&]:-mt-3",
  "[.p-4>&]:top-[-1rem] [.p-4>&]:-mx-4 [.p-4>&]:-mt-4",
  "[.flex>&]:absolute [.flex>&]:inset-x-0 [.flex>&]:top-0 [.flex>&]:m-0",
  "[&>button]:pointer-events-auto",
);

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
