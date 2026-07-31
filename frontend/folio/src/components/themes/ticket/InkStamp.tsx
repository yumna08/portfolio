"use client";

type InkStampProps = {
  label: string;
  variant?: "red" | "navy";
  className?: string;
};

export default function InkStamp({
  label,
  variant = "red",
  className = "",
}: InkStampProps) {
  return (
    <span
      aria-hidden="true"
      className={`ink-stamp ink-stamp--${variant} ${className}`.trim()}
    >
      {label}
    </span>
  );
}
