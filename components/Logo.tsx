import Link from "next/link";

interface LogoProps {
  className?: string;
  showText?: boolean;
  variant?: "default" | "dark";
}

export function Logo({ className = "", showText = true, variant = "default" }: LogoProps) {
  const textColor = variant === "dark" ? "text-white" : "text-blue-500";
  return (
    <Link
      href="/"
      aria-label="A+Mentality"
      className={`flex min-h-10 min-w-0 items-center sm:min-h-11 ${className}`}
    >
      <span className={`truncate whitespace-nowrap text-[15px] font-bold tracking-tight min-[380px]:text-base sm:text-xl ${textColor}`}>
        {showText ? "A+Mentality" : "A+"}
      </span>
    </Link>
  );
}
