import { Skeleton } from "@/components/ui/skeleton";

export default function KitchenLoading() {
  return (
    <div className="min-h-screen bg-[#07120F] p-5">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <Skeleton className="h-16 w-full rounded-2xl bg-white/10" />
        <div className="grid gap-6 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="space-y-4 rounded-3xl border border-white/10 bg-[#0D1E19] p-4"
            >
              <Skeleton className="h-7 w-40 bg-white/10" />
              <Skeleton className="h-44 w-full rounded-2xl bg-white/10" />
              <Skeleton className="h-44 w-full rounded-2xl bg-white/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
