import { clsx, type ClassValue } from "clsx";
import { createTailwindMerge, getDefaultConfig } from "tailwind-merge";

// Standard tailwind-merge doesn't know the app's custom @theme tokens
// (app/globals.css): `text-h3` would be classified as a text color and
// dropped next to `text-foreground`, and `rounded-card` / `shadow-card` /
// `max-w-page` wouldn't conflict-resolve against their default-scale
// counterparts. Register the token names in their class groups so `cn()`
// merges them correctly.
const twMerge = createTailwindMerge(() => {
  const config = getDefaultConfig();

  const addToGroup = (groupId: string, prefix: string, values: string[]) => {
    const groups = config.classGroups as unknown as Record<string, unknown[]>;
    const validator = groups[groupId]?.find(
      (entry): entry is Record<string, string[]> =>
        typeof entry === "object" && entry !== null && prefix in entry
    );
    validator?.[prefix].push(...values);
  };

  addToGroup("font-size", "text", ["display", "h1", "h2", "h3", "body", "caption"]);
  addToGroup("rounded", "rounded", ["control", "card", "modal", "panel"]);
  addToGroup("shadow", "shadow", ["card", "popover"]);
  addToGroup("max-w", "max-w", ["page", "wide", "narrow", "prose"]);

  return config;
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
