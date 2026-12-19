export const colors = {
  brand: "#D9480F",
  brandDark: "#A8380B",
  brandSoft: "#FFF1E8",
  background: "#FAF7F2",
  card: "#FFFFFF",
  border: "#E7E1D8",
  text: "#1F1B16",
  textMuted: "#6B6358",
  white: "#FFFFFF",
  overlay: "rgba(31, 27, 22, 0.45)",
  green: "#15803D",
  greenSoft: "#DCFCE7",
  amber: "#B45309",
  amberSoft: "#FEF3C7",
  gray: "#6B7280",
  graySoft: "#F3F4F6",
  red: "#B91C1C",
  redSoft: "#FEE2E2",
} as const;

export type StatusTone = "green" | "amber" | "gray" | "red";

export const toneColors: Record<StatusTone, { fg: string; bg: string }> = {
  green: { fg: colors.green, bg: colors.greenSoft },
  amber: { fg: colors.amber, bg: colors.amberSoft },
  gray: { fg: colors.gray, bg: colors.graySoft },
  red: { fg: colors.red, bg: colors.redSoft },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
