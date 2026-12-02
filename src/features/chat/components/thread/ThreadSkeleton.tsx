import { Skeleton } from "@/components/shared/Skeleton";

/** Loading shape of the thread pane: header, three bubbles, the composer card. */
export function ThreadSkeleton() {
  return (
    <div className="flex h-full w-full flex-col" aria-hidden>
      <div className="border-border-default space-y-2 border-b px-7 py-4">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-3.5 w-40" />
      </div>
      <div className="flex-1 space-y-4 px-7 py-6">
        <Skeleton className="h-14 w-2/3 rounded-(--card-radius)" />
        <Skeleton className="ml-auto h-12 w-1/2 rounded-(--card-radius)" />
        <Skeleton className="h-10 w-3/5 rounded-(--card-radius)" />
      </div>
      <div className="px-7 pb-4">
        <Skeleton className="h-32 w-full rounded-(--card-radius)" />
      </div>
    </div>
  );
}
