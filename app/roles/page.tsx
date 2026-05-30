import Link from "next/link";
import { createRoleAction, saveRoleAssignmentsAction, updateRoleAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { SEMESTER_STATUSES } from "@/lib/status-options";
import { sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

const assignmentLabels = ["Lead person", "Assistant / backup", "Second backup"];

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<{ roleId?: string; created?: string; titleSaved?: string }>;
}) {
  const query = await searchParams;
  const [profile, semester, people] = await Promise.all([
    getCurrentProfile(),
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    prisma.person.findMany({
      where: { active: true },
      orderBy: [{ roleType: "asc" }, { name: "asc" }],
    }),
  ]);
  const canEdit = profile?.appRole === "ADMIN";
  const orderedPeople = sortByNaturalName(people);
  if (!semester) {
    return <PageHeading title="Roles and assignments" description="Create an active semester before assigning roles." />;
  }
  const roles = await prisma.role.findMany({
    include: {
      assignments: {
        where: { semesterId: semester.id },
        include: { person: true },
        orderBy: { position: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });
  const selectedId = Number(query.roleId);
  const selectedRole = roles.find((role) => role.id === selectedId) ?? roles[0];
  const assignments = new Map(selectedRole?.assignments.map((assignment) => [assignment.position, assignment]) ?? []);
  const peopleForSelection = [
    ...orderedPeople,
    ...(selectedRole?.assignments
      .filter((assignment) => !orderedPeople.some((person) => person.id === assignment.personId))
      .map((assignment) => assignment.person) ?? []),
  ];

  return (
    <>
      <PageHeading
        title="Roles and assignments"
        description="Assign up to three active people to each role for the current semester. Lead person is the main contact; assistants are backups."
        action={<Badge variant="info">{semester.name}</Badge>}
      />
      {canEdit ? (
        <>
          <Card className="mb-5">
            <CardHeader>
              <CardTitle>Add a new role</CardTitle>
              <CardDescription>Use a clear bilingual label where useful, for example: Safety guide / 安全ガイド.</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={createRoleAction} className="flex flex-col gap-3 sm:flex-row">
                <Input name="name" placeholder="New role title" required />
                <Button type="submit">Add role</Button>
              </form>
            </CardContent>
          </Card>
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Correcting a role title changes its displayed label for all semesters. Assignment changes below affect only the active semester.
          </p>
          {query.created || query.titleSaved ? (
            <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              {query.created ? "Role added successfully." : "Role title saved."}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mb-5 rounded-xl bg-secondary p-4 text-sm">Only the local admin role can edit assignments.</p>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Role list</CardTitle>
            <CardDescription>Select a role to see or change its semester assignments.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 lg:hidden">
              {roles.map((role) => (
                <div key={role.id} className={selectedRole?.id === role.id ? "rounded-xl border border-primary/20 bg-secondary/60 p-4" : "rounded-xl border bg-white p-4"}>
                  <p className="font-medium">{role.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Lead: {role.assignments.find((assignment) => assignment.position === 1)?.person.name ?? "Not assigned"}
                  </p>
                  <Link
                    href={`/roles?roleId=${role.id}#selected-role-settings`}
                    className="mt-3 block rounded-xl border bg-white px-4 py-2 text-center text-sm font-medium text-primary"
                  >
                    Edit role assignments
                  </Link>
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[500px] text-sm">
              <thead><tr><th className="pb-3 text-left">Role</th><th className="pb-3 text-left">Lead person</th><th /></tr></thead>
              <tbody>
                {roles.map((role) => (
                  <tr key={role.id} className={selectedRole?.id === role.id ? "border-t bg-secondary/60" : "border-t"}>
                    <td className="py-3 pr-3 font-medium">{role.name}</td>
                    <td className="py-3 text-muted-foreground">{role.assignments.find((assignment) => assignment.position === 1)?.person.name ?? "Not assigned"}</td>
                    <td className="py-3 text-right">
                      <Link href={`/roles?roleId=${role.id}#selected-role-settings`} className="font-medium text-primary hover:underline">Select</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        {selectedRole ? (
          <Card id="selected-role-settings">
            <CardHeader>
              <CardTitle>Selected role</CardTitle>
              <CardDescription>{selectedRole.name}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl bg-secondary p-4 text-sm">
                <p className="mb-2 font-medium">Currently saved assignments</p>
                {assignmentLabels.map((label, index) => (
                  <p key={label} className="mt-1">
                    <span className="text-muted-foreground">{label}: </span>
                    {assignments.get(index + 1)?.person.name ?? "Not assigned"}
                  </p>
                ))}
              </div>
              {canEdit ? (
                <>
                  <form action={updateRoleAction} className="flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="roleId" value={selectedRole.id} />
                    <Input name="name" defaultValue={selectedRole.name} aria-label={`Role title for ${selectedRole.name}`} required />
                    <Button type="submit" variant="outline" size="sm">Save title</Button>
                  </form>
                  <form action={saveRoleAssignmentsAction} className="space-y-3 border-t pt-4">
                    <input type="hidden" name="semesterId" value={semester.id} />
                    <input type="hidden" name="roleId" value={selectedRole.id} />
                    {assignmentLabels.map((label, index) => (
                      <label key={label} className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">{label}</span>
                        <Select
                          name={`person${index + 1}Id`}
                          defaultValue={assignments.get(index + 1)?.personId ? String(assignments.get(index + 1)?.personId) : ""}
                          className="w-full"
                        >
                          <option value="">Not assigned</option>
                          {peopleForSelection.map((person) => (
                            <option key={person.id} value={String(person.id)}>
                              {person.name} - {person.roleType.replaceAll("_", " ")}{person.active ? "" : " (inactive - replace)"}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ))}
                    <Button type="submit">Save assignments</Button>
                  </form>
                </>
              ) : (
                <div className="space-y-2 text-sm">
                  {assignmentLabels.map((label, index) => (
                    <p key={label}>
                      <span className="text-muted-foreground">{label}: </span>
                      {assignments.get(index + 1)?.person.name ?? "Not assigned"}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}
