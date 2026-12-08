import Link from "next/link";

interface LogoProps {
  className?: string;
  showText?: boolean;
  variant?: "default" | "dark";
}

export function Logo({ className = "", showText = true, variant = "default" }: LogoProps) {
  const textColor =
    variant === "dark" ? "text-white" : "text-gray-900 dark:text-white";

  return (
    <Link href="/" className={`flex items-center gap-2.5 ${className}`}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white">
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
