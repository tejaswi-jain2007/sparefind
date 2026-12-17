"use client";

interface VerifiedBadgeProps {
  verified: boolean;
  className?: string;
  size?: "sm" | "md";
}

export function VerifiedBadge({ verified, className, size = "md" }: VerifiedBadgeProps) {
  if (!verified) return null;

  const sizes = {
    sm: "text-xs px-2 py-1",
    md: "text-sm px-2.5 py-1.5",
  };

  return (
    <span
      className={`flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full ${sizes[size]} ${className ?? ""}`}
    >
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
      Verified Supplier
    </span>
  );
}
