import Link from "next/link";

interface LogoProps {
  className?: string;
  showText?: boolean;
  variant?: "default" | "dark";
}

export function Logo({ className = "", showText = true, variant = "default" }: LogoProps) {
  const textColor =
    variant === "dark" ? "text-white" : "text-foreground";

  return (
    <Link href="/" className={`flex min-h-11 items-center gap-2.5 ${className}`}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
        A+
      </div>
      {showText && (
        <span className={`whitespace-nowrap text-xl font-bold tracking-tight ${textColor}`}>
          Mentality
        </span>
      )}
    </Link>
  );
}
