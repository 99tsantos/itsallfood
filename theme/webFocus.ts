import { Platform } from "react-native";

import { color, size } from "./tokens";

/**
 * Browsers draw their own focus ring (`outline: auto`, orange or blue
 * depending on the system). On web, replace it with a ring of our own: a
 * ground-coloured inner ring and a beet outer ring, so it shows on both the
 * white ground and the herb band. Text fields already have a herb border, so
 * a ring around them reads as a double border: they turn the border beet
 * instead. Native draws no focus ring, so this does nothing there.
 */
export function installWebFocusStyle() {
  if (Platform.OS !== "web" || typeof document === "undefined") {
    return;
  }
  if (document.getElementById("app-focus-style")) {
    return;
  }

  const ring = size.border;
  const style = document.createElement("style");
  style.id = "app-focus-style";
  style.textContent = `
:focus { outline: none; }
:focus-visible {
  outline: none;
  box-shadow: 0 0 0 ${ring}px ${color.ground}, 0 0 0 ${ring * 2}px ${color.accent};
}
input:focus, textarea:focus {
  box-shadow: none;
  border-color: ${color.accent};
}`;
  document.head.appendChild(style);
}
