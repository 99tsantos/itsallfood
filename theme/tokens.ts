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
 * with `accent` text, see components/TintPill.tsx) is decoration: counts,
 * category pills and markers, so calm screens still carry the brand. Tint is
 * never used for something you press.
 *
 * Every screen and component takes its values from here. The herb band at
 * the top of a screen is `components/ScreenHeader.tsx`.
 *
 * Contrast (WCAG) on white unless noted: ink and controlBorder 12.7:1,
 * inkMuted 5.3:1, inkPlaceholder 3.5:1, accent 6.7:1, onAccent on accent
 * 6.7:1, onInkMuted on ink 7.4:1.
 */

const herb = "#203828";
const beet = "#b3134f";
const white = "#ffffff";

export const palette = { herb, beet, white } as const;

export const color = {
  /** Screen and surface background. */
  ground: white,
  /** Text, icons, selected chips, checked boxes, the header band, the active tab. */
  ink: herb,
  /** Secondary text: meta lines, helper text, inactive tab icons. Herb 72%. */
  inkMuted: "#5e7064",
  /** Input placeholders. Herb 58%. */
  inkPlaceholder: "#7e8c82",
  /** Pressed state of ink-filled controls. */
  inkPressed: "#1a2d20",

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

  /** Solid beet: the one main action per screen, price drops and errors. */
  accent: beet,
  /** Text and icons on accent. */
  onAccent: white,
  /** Pressed state of the main action. */
  accentPressed: "#981043",
  /** Pale beet fill for decoration (pills, counts, markers), with accent text. Beet 8%. */
  accentTint: "#f9ecf1",

  /** Text on the herb header band. */
  onInk: white,
  /**
   * Secondary text on the herb band, and unselected chip borders there.
   * White 72% over herb.
   */
  onInkMuted: "#c1c7c3",
  /** Hairline on the herb band. */
  onInkLine: "#6e7e73",

  /** Modal and sheet backdrop. */
  scrim: "rgba(32, 56, 40, 0.45)",

  /** Errors use beet with an icon and words, never colour alone. */
  danger: beet,
  /** Success uses the herb ink itself. */
  success: herb,
} as const;

/**
 * Schibsted Grotesk, loaded with expo-font from
 * @expo-google-fonts/schibsted-grotesk (not installed yet). React Native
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
