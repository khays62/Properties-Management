import { brandLogo } from "../constants/theme";

export type AppLogoVariant = "expanded" | "collapsed" | "navbar" | "sidebar";

export interface AppLogoProps {
  variant?: AppLogoVariant;
  className?: string;
}

export function AppLogo({
  className,
  variant = "expanded",
}: AppLogoProps) {
  if (variant === "collapsed") {
    return (
      <span
        className={[
          "relative block h-10 w-10 shrink-0 overflow-hidden",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <img
          src={brandLogo}
          alt="OmniProperties by OmniTeckno logo mark"
          className="absolute left-0 top-[-0.125rem] h-14 w-auto max-w-none"
        />
      </span>
    );
  }

  const sizeClass =
    variant === "navbar"
      ? "h-[5.25rem] w-40 max-[640px]:h-[4.25rem] max-[640px]:w-32 max-[360px]:h-[3.75rem] max-[360px]:w-28"
      : variant === "sidebar"
        ? "h-[4.5rem] w-36 lg:h-24 lg:w-48"
        : "h-20 w-40 lg:h-28 lg:w-56";

  return (
    <span
      className={[
        "block shrink-0",
        sizeClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <img
        src={brandLogo}
        alt="OmniProperties by OmniTeckno"
        className="h-full w-full object-contain object-center"
      />
    </span>
  );
}
