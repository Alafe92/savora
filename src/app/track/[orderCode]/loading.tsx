import { Skeleton } from "@/components/ui/skeleton";

export default function TrackOrderLoading() {
  return (
    <div className="min-h-screen bg-brand-cream px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-36 w-full rounded-3xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-3xl lg:col-span-7" />
          <Skeleton className="h-64 rounded-3xl lg:col-span-5" />
        </div>
      </div>
    </div>
  );
}
