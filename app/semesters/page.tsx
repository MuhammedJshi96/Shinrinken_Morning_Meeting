import { createSemesterAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { displayDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SemestersPage() {
  const [semesters, profile] = await Promise.all([
    prisma.semester.findMany({
      include: {
        _count: { select: { taskOccurrences: true, equipmentOccurrences: true } },
      },
      orderBy: { startDate: "asc" },
    }),
    getCurrentProfile(),
  ]);
  const canEdit = profile?.appRole === "ADMIN";
  return (
    <>
      <PageHeading
        title="Semester management"
        description="A new active semester archives the previous one but never removes its records. Fresh duties and checks are generated from the new dates."
      />
      {canEdit ? (
        <Card className="mb-5">
          <CardHeader>
            <CardTitle>Create and activate a new semester</CardTitle>
            <CardDescription>Use this only after you are ready to test a new schedule.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createSemesterAction} className="grid gap-3 lg:grid-cols-[1.5fr_1fr_1fr_auto_auto] lg:items-end">
              <label className="text-sm">
                <span className="mb-1 block text-muted-foreground">Semester name</span>
                <Input name="name" placeholder="Spring 2027" required />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted-foreground">Start date</span>
                <Input type="date" name="startDate" required />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted-foreground">End date</span>
                <Input type="date" name="endDate" required />
              </label>
              <label className="flex h-10 items-center gap-2 whitespace-nowrap text-sm">
                <input type="checkbox" name="copyAssignments" defaultChecked /> Copy roles
              </label>
              <Button type="submit">Create semester</Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="mb-5 rounded-xl bg-secondary p-4 text-sm">Only the local admin role can create semesters.</p>
      )}
      <div className="space-y-3">
        {semesters.map((semester) => (
          <Card key={semester.id}>
            <CardContent className="flex flex-col justify-between gap-3 pt-5 sm:flex-row sm:items-center">
              <div>
                <p className="font-semibold">{semester.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {displayDate(semester.startDate)} - {displayDate(semester.endDate)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{semester._count.taskOccurrences} duties | {semester._count.equipmentOccurrences} equipment checks</span>
                <StatusBadge status={semester.status} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
