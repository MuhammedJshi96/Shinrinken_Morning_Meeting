import Link from "next/link";
import { createPersonAction, removePersonAction, togglePersonAction, updatePersonAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { PERSON_ROLE_TYPES, isStudentRoleType, labelForRoleType } from "@/lib/person-rules";
import { compareNatural } from "@/lib/utils";

export const dynamic = "force-dynamic";

const roleTypes = PERSON_ROLE_TYPES;

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ personId?: string; created?: string; saved?: string; statusUpdated?: string; removed?: string; protected?: string }>;
}) {
  const query = await searchParams;
  const [people, profile] = await Promise.all([
    prisma.person.findMany({
      include: { _count: { select: { localAccessProfiles: true } } },
      orderBy: [{ active: "desc" }, { roleType: "asc" }, { name: "asc" }],
    }),
    getCurrentProfile(),
  ]);
  const canEdit = profile?.appRole === "ADMIN";
  const selectedId = Number(query.personId);
  const selectedPerson = canEdit
    ? people.find((person) => person.id === selectedId)
    : undefined;
  const activeStudentNumbers = new Map(
    people
      .filter((person) => person.active && isStudentRoleType(person.roleType))
      .sort((left, right) => left.id - right.id)
      .map((person, index) => [person.id, index + 1]),
  );
  const displayPeople = [...people].sort((left, right) => {
    if (left.active !== right.active) return left.active ? -1 : 1;
    const leftIsStudent = isStudentRoleType(left.roleType);
    const rightIsStudent = isStudentRoleType(right.roleType);
    if (leftIsStudent !== rightIsStudent) return leftIsStudent ? -1 : 1;
    if (leftIsStudent && rightIsStudent) return left.id - right.id;
    return compareNatural(left.name, right.name);
  });
  return (
    <>
      <PageHeading
        title="People database"
        description="Admins can add and edit lab members here without changing any code. Deactivate people who leave the lab so old semester records stay preserved."
        action={<Badge variant="warning">Placeholder data</Badge>}
      />
      {canEdit && query.protected ? (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          This access profile is protected because it is used for local sign-in. Real member records without access profiles can be removed.
        </p>
      ) : canEdit && (query.created || query.saved || query.statusUpdated || query.removed) ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {query.created
            ? "Member added successfully."
            : query.saved
              ? "Member details saved."
              : query.statusUpdated
                ? "Member status updated."
                : query.removed === "deleted"
                  ? "Unused member deleted. Active student numbers have been recalculated."
                  : "This member has existing duties, assignments, or access records, so they were made inactive instead of erasing history. Active student numbers have been recalculated."}
        </p>
      ) : null}
      {canEdit && selectedPerson ? (
          <Card id="selected-member-settings" key={selectedPerson.id} className="mb-5 border-primary/20">
            <CardHeader>
              <CardTitle>Selected member settings</CardTitle>
              <CardDescription>
                Editing {selectedPerson.name}. All fields are shown here before you save changes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
                <form action={updatePersonAction} className="grid gap-4 md:grid-cols-2">
                  <input type="hidden" name="personId" value={selectedPerson.id} />
                  <label className="space-y-1.5 text-sm font-medium">
                    Full name
                    <Input name="name" defaultValue={selectedPerson.name} required />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    Member type
                    <Select name="roleType" defaultValue={selectedPerson.roleType} className="w-full">
                      {roleTypes.map((type) => <option key={type} value={type}>{labelForRoleType(type)}</option>)}
                    </Select>
                  </label>
                  <label className="space-y-1.5 text-sm font-medium md:col-span-2">
                    Email address
                    <Input name="email" type="email" defaultValue={selectedPerson.email ?? ""} placeholder="Email (optional)" />
                  </label>
                  <div className="md:col-span-2">
                    <Button type="submit">Save member details</Button>
                  </div>
                </form>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">Current status</span>
                    <Badge variant={selectedPerson.active ? "success" : "neutral"}>{selectedPerson.active ? "Active" : "Inactive"}</Badge>
                  </div>
                  {selectedPerson._count.localAccessProfiles === 0 ? (
                    <form action={togglePersonAction}>
                      <input type="hidden" name="personId" value={selectedPerson.id} />
                      <Button type="submit" variant="outline" size="sm">{selectedPerson.active ? "Deactivate" : "Activate"}</Button>
                    </form>
                  ) : (
                    <span className="text-xs text-muted-foreground">Access profile retained</span>
                  )}
                </div>
                {selectedPerson._count.localAccessProfiles === 0 ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                    <p className="text-sm font-medium text-red-900">Remove member from the list</p>
                    <p className="mt-1 text-sm text-red-800">
                      If this member already appears in duties or assignments, the app will safely make them inactive and keep the history.
                    </p>
                    <form action={removePersonAction} className="mt-3">
                      <input type="hidden" name="personId" value={selectedPerson.id} />
                      <Button type="submit" variant="outline" size="sm" className="border-red-300 text-red-800 hover:bg-red-100">
                        Delete / remove member
                      </Button>
                    </form>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    This member has a local sign-in profile, so it cannot be removed here.
                  </div>
                )}
            </CardContent>
          </Card>
        ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Manage members</CardTitle>
          <CardDescription>Add a member or select an existing person to edit their details. Active student numbers update automatically after removal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {canEdit ? (
            <section className="rounded-xl border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-semibold">Add a member</h3>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">New people can be assigned to duties and roles after they are added.</p>
              <form action={createPersonAction} className="grid gap-3 md:grid-cols-[1.1fr_1fr_1.2fr_auto]">
                <Input name="name" placeholder="Name" required />
                <Select name="roleType" defaultValue="master_student">
                  {roleTypes.map((type) => <option key={type} value={type}>{labelForRoleType(type)}</option>)}
                </Select>
                <Input name="email" type="email" placeholder="Email (optional)" />
                <Button type="submit">Add</Button>
              </form>
            </section>
          ) : null}
          <div className="space-y-3 lg:hidden">
            {displayPeople.map((person) => (
              <article
                key={person.id}
                className={selectedPerson?.id === person.id ? "rounded-xl border border-primary/20 bg-secondary/60 p-4" : "rounded-xl border border-border bg-white p-4"}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{person.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {isStudentRoleType(person.roleType) && person.active ? `Student no. ${activeStudentNumbers.get(person.id)} | ` : ""}
                      {labelForRoleType(person.roleType)}
                    </p>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{person.email ?? "No email entered"}</p>
                  </div>
                  <Badge variant={person.active ? "success" : "neutral"}>{person.active ? "Active" : "Inactive"}</Badge>
                </div>
                {canEdit ? (
                  <Link
                    href={`/people?personId=${person.id}#selected-member-settings`}
                    className="mt-4 block rounded-xl border border-border bg-white px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-muted"
                  >
                    Edit member
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr>
                <th className="pb-3 text-left">Student no.</th>
                <th className="pb-3 text-left">Name</th>
                <th className="pb-3 text-left">Type</th>
                <th className="pb-3 text-left">Email</th>
                <th className="pb-3 text-left">Status</th>
                {canEdit ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {displayPeople.map((person) => (
                <tr key={person.id} className={selectedPerson?.id === person.id ? "border-t bg-secondary/60" : "border-t"}>
                  <td className="py-3 text-muted-foreground">
                    {activeStudentNumbers.get(person.id) ?? "-"}
                  </td>
                  <td className="py-3 font-medium">{person.name}</td>
                  <td className="py-3">{labelForRoleType(person.roleType)}</td>
                  <td className="py-3 text-muted-foreground">{person.email ?? "-"}</td>
                  <td className="py-3"><Badge variant={person.active ? "success" : "neutral"}>{person.active ? "Active" : "Inactive"}</Badge></td>
                  {canEdit ? (
                    <td className="py-3 text-right">
                      <Link href={`/people?personId=${person.id}#selected-member-settings`} className="text-sm font-medium text-primary hover:underline">
                        Edit
                      </Link>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
