interface MelaLogoProps {
  className?: string;
}

/**
 * Mela icon mark: bold geometric "M" integrating fork tines on the left and a chef's knife on the right.
 */
export function MelaLogo({ className = "w-8 h-8" }: MelaLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7 13.5C7 12.7 7.7 12 8.5 12C9.3 12 10 12.7 10 13.5V22H12V13.5C12 12.7 12.7 12 13.5 12C14.3 12 15 12.7 15 13.5V22H17V13.5C17 12.7 17.7 12 18.5 12C19.3 12 20 12.7 20 13.5V23.5L32 39L46 21V34.5L34.2 49.5C33.6 50.3 32.8 50.8 32 50.8C31.2 50.8 30.4 50.3 29.8 49.5L17 33V50.5H7V13.5Z"
        fill="currentColor"
      />
      <path
        d="M54 12C55.8 12 57 13.2 57 15V50.5H47V34H45.5C43.8 34 43 32.8 43 31V27.5C43 19.5 46.8 13.5 54 12Z"
        fill="#D94E1F"
      />
    </svg>
  );
}
