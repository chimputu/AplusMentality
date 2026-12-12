import { BrandLoadingAnimation } from "@/components/ui/brand-loading-animation";

/**
 * Suspense loader for /dashboard (role redirect). The circling stage loops
 * until the server component finishes and this segment unmounts.
 */
export default function DashboardLoading() {
  return <BrandLoadingAnimation loopCircling />;
}
