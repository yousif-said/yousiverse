"use client";

import { cn } from "cn";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

// An iPhone lays its keyboard over the page and says so only through the visual viewport.
function useKeyboard() {
  const [covered, setCovered] = React.useState(0);
  React.useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const measure = () =>
      setCovered(seen.scale > 1.01 ? 0 : Math.max(0, window.innerHeight - seen.height));
    seen.addEventListener("resize", measure);
    return () => seen.removeEventListener("resize", measure);
  }, []);
  return covered;
}

function KeyboardAware({ style, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  const covered = useKeyboard();
  return (
    <DialogPrimitive.Overlay
      style={{ "--keyboard": `${covered}px`, ...style } as React.CSSProperties}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <KeyboardAware className="modal">
        <DialogPrimitive.Content
          data-slot="dialog"
          aria-describedby={undefined}
          className={cn("dialog", className)}
          {...props}
        >
          {children}
        </DialogPrimitive.Content>
      </KeyboardAware>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("d3", className)} {...props} />;
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("dim", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("dialog__foot", className)} {...props} />;
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
};
