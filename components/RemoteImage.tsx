import type { ComponentProps } from "react";

/**
 * Thin wrapper around a plain <img> for user-supplied remote URLs (avatars,
 * uploaded reference images). Kept in its own module so the lint exception is
 * declared once.
 */
export function RemoteImage(props: ComponentProps<"img">) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" {...props} />;
}
