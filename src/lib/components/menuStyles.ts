import { cn } from '#lib/utils.js';

export const menuItemClass =
  "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground";

export const menuHeadingClass = 'px-2 py-1.5 text-xs font-medium text-muted-foreground';

export const menuSeparatorClass = '-mx-1 my-1 h-px bg-border';

export const menuSurfaceClass =
  'z-50 max-h-(--bits-floating-available-height) max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95';

export const menuPopoverClass =
  'grid max-h-(--bits-floating-available-height) w-56 max-w-[calc(100vw-1rem)] grid-cols-1 overflow-x-hidden overflow-y-auto p-1';

export const menuHighlightClass =
  "hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground hover:[&_svg:not([class*='text-'])]:text-accent-foreground focus-visible:[&_svg:not([class*='text-'])]:text-accent-foreground";

export const popoverItemClass = cn(
  menuItemClass,
  menuHighlightClass,
  'w-full disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50'
);
