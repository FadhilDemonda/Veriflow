export function RuangDtoLogo({
  className,
  variant = "light",
}: {
  className: string;
  variant?: "light" | "brand";
}) {
  const mainFill = variant === "brand" ? "var(--text-main)" : "#f6fafd";
  const accentFill = variant === "brand" ? "var(--accent-bright)" : "#9bd4ff";

  return (
    <svg aria-hidden="true" viewBox="0 0 64 44" className={className}>
      <path
        fill={mainFill}
        d="M6 4h38L27 25l-6-6q-1-1-2 0l-5 5 11 11q2 2 4 0l22-25 12-1v6a7 7 0 0 0 0 14v7a5 5 0 0 1-5 5H6a5 5 0 0 1-5-5v-7a7 7 0 0 0 0-14V9a5 5 0 0 1 5-5Z"
      />
      <path fill={accentFill} d="M50 2h10a3 3 0 0 1 3 3v2L46 9q-2 0-1-2l3-4q1-1 2-1Z" />
    </svg>
  );
}
