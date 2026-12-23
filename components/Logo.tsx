import Link from "next/link";

interface LogoProps {
  className?: string;
  showText?: boolean;
  variant?: "default" | "dark";
}

export function Logo({ className = "", showText = true }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="A+Mentality"
      className={`flex min-h-11 items-center ${className}`}
    >
      <span className="whitespace-nowrap text-xl font-bold tracking-tight text-blue-500">
        {showText ? "A+Mentality" : "A+"}
      </span>
    </Link>
  );
}
