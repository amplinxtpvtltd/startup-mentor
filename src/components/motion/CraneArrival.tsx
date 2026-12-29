"use client";

import { useLayoutEffect } from "react";
import { lowerCards } from "./crane";

/** Put once on a dashboard: right after a login the crane lowers its cards in. Any other visit: nothing. */
export function CraneArrival() {
  useLayoutEffect(() => {
    const main = document.getElementById("main");
    return main ? lowerCards(main) : undefined;
  }, []);
  return null;
}
