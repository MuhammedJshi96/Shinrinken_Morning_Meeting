import Link from "next/link";
import { Database, FlaskConical, Layers3, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { compareNatural } from "@/lib/utils";

export const dynamic = "force-dynamic";

function smallList(items: string[]) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">No records yet.</p>;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item} className="rounded-xl border bg-white px-3 py-2 text-sm">
          {item}
        </div>
      ))}
    </div>
  );
}

export default async function MasterDataPage() {
  const [rooms, equipment, safetyTopics, nmrTypes, roles, taskTemplates] = await Promise.all([
    prisma.room.findMany({ orderBy: { code: "asc" } }),
    prisma.equipment.findMany({ include: { room: true } }),
    prisma.safetyTopic.findMany({ orderBy: { title: "asc" } }),
    prisma.nmrType.findMany({ orderBy: { name: "asc" } }),
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.taskTemplate.findMany({ orderBy: [{ category: "asc" }, { title: "asc" }] }),
  ]);

  const sortedEquipment = [...equipment].sort((left, right) => {
    const roomCompare = compareNatural(left.room?.code ?? "", right.room?.code ?? "");
    if (roomCompare !== 0) return roomCompare;
    return compareNatural(left.name, right.name);
  });

  const equipmentByRoom = rooms.map((room) => ({
    room,
    items: sortedEquipment.filter((item) => item.roomId === room.id),
  }));

  return (
    <>
      <PageHeading
        eyebrow="Stable databases"
        title="Master data overview"
        description="A clean reference view for rooms, equipment, safety topics, NMR types, roles and reusable duty templates. These records are reused across semesters."
        action={<Badge variant="info">Read-only overview</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-primary" />
              Rooms
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{rooms.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-4 w-4 text-primary" />
              Equipment
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{equipment.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Safety topics
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{safetyTopics.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers3 className="h-4 w-4 text-primary" />
              Reusable roles
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{roles.length}</CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Rooms and equipment</CardTitle>
            <CardDescription>Equipment is grouped by room and sorted in human number order.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {equipmentByRoom.map(({ room, items }) => (
              <section key={room.id} className="rounded-2xl border bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{room.code}</h2>
                    <p className="text-sm text-muted-foreground">{room.name}</p>
                  </div>
                  <Badge variant="neutral">{items.length} items</Badge>
                </div>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {items.map((item) => (
                    <Link
                      key={item.id}
                      href={`/equipment/${item.slug}`}
                      className="rounded-xl bg-muted px-3 py-2 text-sm transition hover:bg-secondary hover:text-primary"
                    >
                      {item.name}
                    </Link>
                  ))}
                  {items.length === 0 ? <p className="text-sm text-muted-foreground">No equipment linked to this room.</p> : null}
                </div>
              </section>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Safety and NMR reference lists</CardTitle>
              <CardDescription>Small stable lists used by safety planning and later specialist screens.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h2 className="mb-2 text-sm font-semibold">Safety topics</h2>
                {smallList(safetyTopics.map((topic) => topic.title))}
              </div>
              <div>
                <h2 className="mb-2 text-sm font-semibold">NMR types</h2>
                {smallList(nmrTypes.map((type) => type.name))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Roles and duty templates</CardTitle>
              <CardDescription>Reusable definitions. Semester-specific assignments still happen on the role and duty pages.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h2 className="mb-2 text-sm font-semibold">Roles</h2>
                {smallList(roles.map((role) => role.name))}
              </div>
              <div>
                <h2 className="mb-2 text-sm font-semibold">Task templates</h2>
                <div className="space-y-2">
                  {taskTemplates.map((template) => (
                    <div key={template.id} className="rounded-xl border bg-white p-3 text-sm">
                      <p className="font-medium">{template.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {template.category} - {template.frequency} - max {template.maxAssignees}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <Link href="/roles" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Open role assignments
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
