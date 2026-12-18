interface TonaLogoProps {
  className?: string;
  variant?: "default" | "black" | "white";
}

/**
 * Tona (ቶና) icon mark: minimalist Amharic ቶ combining an ember ring and welcoming arch.
 */
export function TonaLogo({ className = "w-6 h-6", variant = "default" }: TonaLogoProps) {
  const strokeColor =
    variant === "black" ? "#141413" : variant === "white" ? "#FFFFFF" : "currentColor";
  const ringColor =
    variant === "black" ? "#141413" : variant === "white" ? "#FFFFFF" : "#D94E1F";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M32 6.5C26.201 6.5 21.5 11.201 21.5 17C21.5 22.799 26.201 27.5 32 27.5C37.799 27.5 42.5 22.799 42.5 17C42.5 11.201 37.799 6.5 32 6.5ZM32 13C29.7909 13 28 14.7909 28 17C28 19.2091 29.7909 21 32 21C34.2091 21 36 19.2091 36 17C36 14.7909 34.2091 13 32 13Z"
        fill={ringColor}
      />
      <path
        d="M13 40C13 33 17 29 24 29H40C47 29 51 33 51 40"
        stroke={strokeColor}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M32 29V54"
        stroke={strokeColor}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Amharic wordmark (ቶና) rendered with standard Ethiopic typography (Nyala / Kefa / Noto Sans Ethiopic).
 */
export function TonaAmharic({ className = "text-sm font-bold leading-none" }: { className?: string }) {
  return (
    <span
      className={className}
      style={{
        fontFamily:
          '"Nyala", "Kefa", var(--font-ethiopic), "Noto Sans Ethiopic", sans-serif',
      }}
      lang="am"
    >
      ቶና
    </span>
  );
}
