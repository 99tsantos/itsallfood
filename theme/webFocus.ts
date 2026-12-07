import { Platform } from "react-native";

import { colors, size, type ThemeColors } from "./tokens";

const color = colors.light;

function isWeb() {
  return Platform.OS === "web" && typeof document !== "undefined";
}

/**
 * Browsers draw their own focus ring (`outline: auto`, orange or blue
 * depending on the system). On web, replace it with a ring of our own: a
 * ground-coloured inner ring and a beet outer ring, so it shows on both the
 * ground and the herb band. Text fields already have a border, so a ring
 * around them reads as a double border: they turn the border beet instead.
 * The colours are CSS variables that `applyWebTheme` keeps in step with the
 * scheme. Native draws no focus ring, so this does nothing there.
 */
export function installWebFocusStyle() {
  if (!isWeb()) {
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
  box-shadow: 0 0 0 ${ring}px var(--app-ground, ${color.ground}), 0 0 0 ${ring * 2}px var(--app-focus, ${color.accentText});
}
input:focus, textarea:focus {
  box-shadow: none;
  border-color: var(--app-focus, ${color.accentText});
}`;
  document.head.appendChild(style);
}

/** On web, sets the page background and the focus ring colours for a scheme. */
export function applyWebTheme(colors: ThemeColors) {
  if (!isWeb()) {
    return;
  }
  const root = document.documentElement;
  root.style.setProperty("--app-ground", colors.ground);
  root.style.setProperty("--app-focus", colors.accentText);
  document.body.style.backgroundColor = colors.ground;
}
