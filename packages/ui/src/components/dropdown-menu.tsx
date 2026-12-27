"use client";

import { cn } from "cn";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import * as React from "react";

const Opening = React.createContext<(open: boolean) => void>(() => {});

function DropdownMenu({
  open: asked,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Root>) {
  const [own, setOwn] = React.useState(false);
  const change = React.useCallback(
    (open: boolean) => {
      setOwn(open);
      onOpenChange?.(open);
    },
    [onOpenChange],
  );
  return (
    <Opening value={change}>
      <MenuPrimitive.Root open={asked ?? own} onOpenChange={change} {...props} />
    </Opening>
  );
}

// Radix opens on the finger landing, so scrolling from a menu button opened it.
// A finger opens it by a tap instead; a mouse is left as it is.
function DropdownMenuTrigger({
  onPointerDown,
  onClick,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Trigger>) {
  const change = React.useContext(Opening);
  const touched = React.useRef(false);
  return (
    <MenuPrimitive.Trigger
      onPointerDown={(event) => {
        onPointerDown?.(event);
        touched.current = event.pointerType !== "mouse";
        if (touched.current) event.preventDefault();
      }}
      onClick={(event) => {
        onClick?.(event);
        if (touched.current && !event.defaultPrevented) change(true);
        touched.current = false;
      }}
      {...props}
    />
  );
}

const DropdownMenuRadioGroup = MenuPrimitive.RadioGroup;

function DropdownMenuContent({
  className,
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        data-slot="menu"
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn("menu", className)}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
}

function DropdownMenuItem(props: React.ComponentProps<typeof MenuPrimitive.Item>) {
  return <MenuPrimitive.Item {...props} />;
}

function DropdownMenuRadioItem(props: React.ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return <MenuPrimitive.RadioItem {...props} />;
}

function DropdownMenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("label menu__label", className)} {...props} />;
}

function DropdownMenuSeparator() {
  return (
    <MenuPrimitive.Separator asChild>
      <hr />
    </MenuPrimitive.Separator>
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
