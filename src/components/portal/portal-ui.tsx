"use client";

import { createContext, useContext } from "react";

/**
 * Lets a page ask the shell to do something that belongs to the shell, such as
 * opening the bell panel from a "View all" button in a page card.
 *
 * The shell (`PortalShell`) provides the value; pages use the hooks below.
 */
export interface PortalUi {
  /** Opens the notifications panel (same as pressing the bell). */
  openNotifications: () => void;
}

export const PortalUiContext = createContext<PortalUi | null>(null);

export function useOpenNotifications(): () => void {
  const value = useContext(PortalUiContext);
  if (!value) throw new Error("useOpenNotifications must be used inside the PortalShell");
  return value.openNotifications;
}
