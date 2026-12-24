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
      className={`flex min-h-11 items-center ${className}`}
    >
      <span className={`whitespace-nowrap text-xl font-bold tracking-tight ${textColor}`}>
        {showText ? "A+Mentality" : "A+"}
      </span>
    </Link>
  );
}
