import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateKey, displayDate } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

export function DayNavigator({
  date,
  basePath,
  note = "Showing one day at a time.",
}: {
  date: Date;
  basePath: string;
  note?: string;
}) {
  const previous = new Date(date.getTime() - DAY_MS);
  const next = new Date(date.getTime() + DAY_MS);

  return (
    <section className="mb-5 rounded-2xl border border-border bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <CalendarDays className="h-4 w-4 text-primary" />
            Selected date
          </p>
          <p className="mt-2 text-xl font-semibold">{displayDate(date)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{note}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex gap-2">
            <Link href={`${basePath}?date=${dateKey(previous)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Link>
            <Link href={`${basePath}?date=${dateKey(next)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Next
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <form action={basePath} className="flex gap-2">
            <Input type="date" name="date" defaultValue={dateKey(date)} aria-label="Choose date" className="min-w-[158px]" />
            <Button type="submit" variant="secondary" size="sm">Go</Button>
          </form>
        </div>
      </div>
    </section>
  );
}
