import type { ReactNode } from "react";

/**
 * Pure-CSS dual-layer slot-machine text roll used inside `.roll-trigger` buttons and links.
 * Hovering or focusing the ancestor `.roll-trigger` smoothly rolls the primary layer up
 * while revealing the identical clone layer from below.
 */
export function RollText({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={className ? `roll-label ${className}` : "roll-label"}>
      <span className="roll-layer is-primary">{children}</span>
      <span className="roll-layer is-clone" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}
