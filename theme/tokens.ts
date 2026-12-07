import type { TextStyle } from "react-native";

/**
 * Herb & beet design tokens, bold cut.
 *
 * Three colours: two bases (white ground, herb-green ink) and one striking
 * colour (beet). Every other colour here is a mix of the two bases, or of beet
 * for its pressed and tint states. The bold cut adds big tight titles, a
 * display size for money on the herb band, 2px ink borders on controls,
 * squarer corners and one tilted price-drop sticker per screen.
 *
 * Two strengths of beet. Solid beet (`accent`) is loud and rare: the one
 * main action per screen, price drops and errors. Pale beet (`accentTint` fill
 * with `accentText`, see components/TintPill.tsx) is decoration: counts,
 * category pills and markers, so calm screens still carry the brand. Tint is
 * never used for something you press.
 *
 * Colours come in a light and a dark scheme with the same role names. Pick a
 * role by what it does, not by its light value: `ink` is text and icons,
 * `fill` is a herb-filled control (selected chip, checked box, active tab,
 * small button) with `onFill` on it, `band` is the header band with `onBand*`
 * on it. In light mode ink, fill and band are all herb; in dark mode ink and
 * fill turn pale while the band stays herb.
 *
 * Components read colours through `makeStyles` / `useTheme` in
 * theme/ThemeProvider.tsx. The herb band at the top of a screen is
 * `components/ScreenHeader.tsx`.
 *
 * Contrast (WCAG), light scheme on white unless noted: ink and controlBorder
 * 12.7:1, inkMuted 5.3:1, inkPlaceholder 3.5:1, accent 6.7:1, onAccent on
 * accent 6.7:1, onBandMuted on band 7.4:1, accentText on accentTint 5.9:1.
 * Dark scheme on ground: ink 14.7:1, inkMuted 7.9:1, inkPlaceholder 5.0:1,
 * accentText 6.0:1, accentText on accentTint 5.2:1, onFill on fill 14.7:1.
 */

const herb = "#203828";
const beet = "#b3134f";
const white = "#ffffff";

export const palette = { herb, beet, white } as const;

export type ColorScheme = "light" | "dark";

const lightColor = {
  /** Screen background. */
  ground: white,
  /** Sheets and dialogs that sit above the ground. */
  raised: white,
  /** Text and icons. */
  ink: herb,
  /** Secondary text: meta lines, helper text, inactive tab icons. Herb 72%. */
  inkMuted: "#5e7064",
  /** Input placeholders. Herb 58%. */
  inkPlaceholder: "#7e8c82",

  /** Quiet fill, such as a disabled button. Herb 6%. */
  tint: "#f2f3f2",
  /** Pressed list row. Herb 11%. */
  tintPressed: "#e6e9e7",
  /** Dividers between list rows. Herb 14%. */
  line: "#e0e3e1",
  /**
   * Borders that identify a control, drawn at `size.border`: inputs,
   * checkboxes, chips, ingredient tiles, the secondary button.
   */
  controlBorder: herb,

  /** Herb-filled controls: selected chips, checked boxes, the active tab, small buttons. */
  fill: herb,
  /** Text and icons on `fill`. */
  onFill: white,
  /** Pressed state of `fill` controls. */
  fillPressed: "#1a2d20",

  /** The herb header band, the same in both schemes. */
  band: herb,
  /** Text on the band. */
  onBand: white,
  /** Secondary text on the band, and unselected chip borders there. White 72% over herb. */
  onBandMuted: "#c1c7c3",
  /** Hairline on the band. */
  onBandLine: "#6e7e73",

  /** Solid beet: the one main action per screen, price drops and errors. */
  accent: beet,
  /** Text and icons on accent. */
  onAccent: white,
  /** Pressed state of the main action. */
  accentPressed: "#981043",
  /** Pale beet fill for decoration (pills, counts, markers), with `accentText`. Beet 8%. */
  accentTint: "#f9ecf1",
  /** Beet as text or an icon, on the ground or on `accentTint`. */
  accentText: beet,

  /** Modal and sheet backdrop. */
  scrim: "rgba(32, 56, 40, 0.45)",

  /** Error text and borders: beet, always with an icon and words, never colour alone. */
  danger: beet,
  /** Success uses the ink itself. */
  success: herb,
};

export type ThemeColors = { readonly [K in keyof typeof lightColor]: string };

const darkColor: ThemeColors = {
  ground: "#111a14",
  raised: "#18241c",
  ink: "#e4ebe6",
  inkMuted: "#a2b0a6",
  inkPlaceholder: "#7d8b81",

  tint: "#1c2a21",
  tintPressed: "#24352a",
  line: "#2a3a2f",
  controlBorder: "#a2b0a6",

  fill: "#e4ebe6",
  onFill: "#111a14",
  fillPressed: "#c9d3cc",

  band: herb,
  onBand: white,
  onBandMuted: "#c1c7c3",
  onBandLine: "#6e7e73",

  accent: beet,
  onAccent: white,
  accentPressed: "#981043",
  accentTint: "#3b1a28",
  // Solid beet as text is only 2.6:1 on the dark ground; lifted beet is 6.0:1.
  accentText: "#f2668f",

  scrim: "rgba(0, 0, 0, 0.6)",

  danger: "#f2668f",
  success: "#e4ebe6",
};

export const colors: Record<ColorScheme, ThemeColors> = {
  light: lightColor,
  dark: darkColor,
};

/**
 * Light colours as a static object, for files not yet moved to `makeStyles`.
 * Goes away once every file reads colours from the theme.
 */
export const color: ThemeColors = lightColor;

/**
 * Schibsted Grotesk, loaded with expo-font from
 * @expo-google-fonts/schibsted-grotesk in app/_layout.tsx. React Native
 * needs one family name per weight; until the fonts load, the system font
 * is used.
 */
export const fontFamily = {
  regular: "SchibstedGrotesk_400Regular",
  medium: "SchibstedGrotesk_500Medium",
  semibold: "SchibstedGrotesk_600SemiBold",
  bold: "SchibstedGrotesk_700Bold",
  extrabold: "SchibstedGrotesk_800ExtraBold",
} as const;

/**
 * Eight text styles on seven sizes.
 * Nothing is smaller than 13px.
 */
export const text = {
  /** Money on the herb band: the trip estimate, totals. One per screen. */
  display: {
    fontFamily: fontFamily.extrabold,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -0.8,
  },
  /** Screen titles, on the herb band. */
  title: {
    fontFamily: fontFamily.extrabold,
    fontSize: 34,
    lineHeight: 36,
    letterSpacing: -0.7,
  },
  /** Section headings, sheet and dialog titles. */
  heading: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  /** Body copy and input text. */
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 22 },
  /** Row names, emphasised body. */
  bodyStrong: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22 },
  /** Field labels, chips, prices in rows. */
  label: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 18 },
  /** Meta lines, helper and error text. */
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  /** Button labels. */
  button: { fontFamily: fontFamily.bold, fontSize: 15, lineHeight: 20 },
} as const satisfies Record<string, TextStyle>;

/** Spacing steps. Screen gutter is `lg`; gaps between rows and chips are `sm`. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/**
 * Corner radii. Inputs, buttons and tiles use `md`; chips and the active tab
 * `sm`; sheets and dialogs `lg`; the sticker `xs`. List rows are square.
 */
export const radius = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

/** Fixed sizes. Every touch target is at least `touch`. */
export const size = {
  touch: 44,
  icon: 20,
  checkbox: 22,
  hairline: 1,
  /** Control border width; dividers stay `hairline`. */
  border: 2,
} as const;

/**
 * The price-drop tag: beet fill, white `label` text, turned slightly.
 * At most one per screen.
 */
export const sticker = {
  rotate: "-3deg",
  radius: radius.xs,
} as const;

/** Short, one-shot motion only: a row being ticked, a sheet rising. No looping animation anywhere. */
export const motion = {
  fast: 150,
  sheet: 250,
} as const;
