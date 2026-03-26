/**
 * GlacierIcon — Polar Air AI assistant icon (Glacier Circuit)
 * Replaces the generic Sparkles icon everywhere the AI is represented.
 *
 * Usage:
 *   <GlacierIcon size={28} className="..." />
 *   <GlacierIcon size="sm" />   // 20px
 *   <GlacierIcon size="md" />   // 28px
 *   <GlacierIcon size="lg" />   // 40px
 *   <GlacierIcon size="xl" />   // 56px
 */

const GLACIER_CDN =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/glacier_circuit_ec8b62b6.png";

type SizePreset = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_MAP: Record<SizePreset, number> = {
  xs: 14,
  sm: 20,
  md: 28,
  lg: 40,
  xl: 56,
};

interface GlacierIconProps {
  /** Pixel size or a named preset */
  size?: number | SizePreset;
  className?: string;
  /** Round the corners — "full" = circle, "xl" = rounded square (default for larger sizes) */
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  style?: React.CSSProperties;
}

export default function GlacierIcon({
  size = "md",
  className = "",
  rounded,
  style,
}: GlacierIconProps) {
  const px = typeof size === "number" ? size : SIZE_MAP[size];

  // Auto-pick rounding based on size if not specified
  const autoRounded =
    rounded ??
    (px <= 20 ? "full" : px <= 32 ? "xl" : "xl");

  const radiusClass = {
    none: "rounded-none",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    full: "rounded-full",
  }[autoRounded];

  return (
    <img
      src={GLACIER_CDN}
      alt="Polar Air AI"
      width={px}
      height={px}
      className={`object-cover shrink-0 ${radiusClass} ${className}`}
      style={{ width: px, height: px, minWidth: px, minHeight: px, ...style }}
      draggable={false}
    />
  );
}
