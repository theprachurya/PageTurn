import { Card } from "@/components/ui/card";
import {
  SkeletonBlock,
  SkeletonCover,
  SkeletonLine,
} from "@/components/ui/skeleton";

export default function AuthenticatedLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading workspace"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 lg:py-10 space-y-8"
    >
      <span className="sr-only">Loading page content...</span>

      <div className="space-y-2.5 border-b border-[var(--border-subtle)] pb-5">
        <SkeletonLine width="1/4" height="sm" />
        <SkeletonLine width="1/3" height="lg" />
        <SkeletonLine width="1/2" height="sm" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card variant="surface" padding="lg" className="lg:col-span-8">
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
            <SkeletonCover size="lg" className="shrink-0" />
            <div className="w-full flex-1 space-y-4">
              <SkeletonLine width="1/4" height="sm" />
              <SkeletonLine width="2/3" height="lg" />
              <SkeletonBlock lines={3} />
              <div className="flex flex-wrap gap-3">
                <SkeletonBlock className="h-10 w-36" />
                <SkeletonBlock className="h-10 w-28" />
              </div>
            </div>
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-4">
          <SkeletonBlock lines={4} />
          <SkeletonBlock lines={3} />
        </div>
      </div>

      <div className="space-y-4">
        <SkeletonLine width="1/4" height="md" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="space-y-2.5">
              <SkeletonCover size="full" />
              <SkeletonLine width="3/4" height="sm" />
              <SkeletonLine width="1/2" height="sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
