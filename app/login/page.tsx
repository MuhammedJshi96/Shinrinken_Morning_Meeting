import { chooseAdminProfileAction, chooseHostProfileAction, chooseMemberProfileAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { ADMIN_ACCESS_ROLE_TYPES, HOST_ACCESS_ROLE_TYPES, STUDENT_ROLE_TYPES, labelForRoleType } from "@/lib/person-rules";
import { sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  const [adminRecords, hostRecords, studentRecords] = await Promise.all([
    prisma.person.findMany({
      where: { active: true, roleType: { in: [...ADMIN_ACCESS_ROLE_TYPES] } },
    }),
    prisma.person.findMany({
      where: { active: true, roleType: { in: [...HOST_ACCESS_ROLE_TYPES] } },
    }),
    prisma.person.findMany({
      where: {
        active: true,
        roleType: { in: [...STUDENT_ROLE_TYPES] },
      },
    }),
  ]);
  const adminPeople = sortByNaturalName(adminRecords);
  const hostPeople = sortByNaturalName(hostRecords);
  const students = sortByNaturalName(studentRecords);

  return (
    <>
      <PageHeading
        eyebrow="Local access"
        title="Sign in for your morning meeting role"
        description="Choose the access level that matches what you need to do. This login is designed for local testing; online deployment will need secure authentication."
        action={<Badge variant="warning">Local version</Badge>}
      />
      {query.error === "admin-password" ? (
        <p className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          The administrator password was not correct. Enter the password configured in the local app settings.
        </p>
      ) : null}
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="border-primary/20">
          <CardHeader>
            <Badge variant="info">Administrator</Badge>
            <CardTitle className="mt-2">Admin access</CardTitle>
            <CardDescription>Manage members, semester setup, master records, backups, and every operational duty.</CardDescription>
          </CardHeader>
          <CardContent>
            {adminPeople.length ? (
              <form action={chooseAdminProfileAction} className="space-y-3">
                <label className="block text-sm font-medium">
                  <span className="mb-1 block text-muted-foreground">Admin identity</span>
                  <Select name="personId" required>
                    <option value="">Choose supervisor or staff</option>
                    {adminPeople.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} - {labelForRoleType(person.roleType)}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="block text-sm font-medium">
                  <span className="mb-1 block text-muted-foreground">Administrator password</span>
                  <Input name="adminPassword" type="password" autoComplete="current-password" required />
                </label>
                <Button type="submit" className="w-full">Sign in as admin</Button>
              </form>
            ) : <p className="text-sm text-muted-foreground">No supervisor or staff admin identities are active.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Badge variant="success">Morning workflow</Badge>
            <CardTitle className="mt-2">Host access</CardTitle>
            <CardDescription>Assign operational duties, guide the morning meeting, and record completion checks.</CardDescription>
          </CardHeader>
          <CardContent>
            {hostPeople.length ? (
              <form action={chooseHostProfileAction} className="space-y-3">
                <label className="block text-sm font-medium">
                  <span className="mb-1 block text-muted-foreground">Host identity</span>
                  <Select name="personId" required>
                    <option value="">Choose host</option>
                    {hostPeople.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} - {labelForRoleType(person.roleType)}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button type="submit" variant="secondary" className="w-full">Continue as host</Button>
              </form>
            ) : <p className="text-sm text-muted-foreground">No host-eligible members are active.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Badge variant="neutral">Lab member</Badge>
            <CardTitle className="mt-2">Student access</CardTitle>
            <CardDescription>View your duties and report a problem when a task cannot be completed. Students cannot mark completion.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={chooseMemberProfileAction} className="space-y-3">
              <label className="block text-sm font-medium">
                <span className="mb-1 block text-muted-foreground">Choose your name</span>
                <Select name="personId" required>
                  <option value="">Select student</option>
                  {students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}
                </Select>
              </label>
              <Button type="submit" variant="outline" className="w-full">View my duties</Button>
            </form>
          </CardContent>
        </Card>
      </div>
      <p className="mt-5 rounded-xl border bg-white p-4 text-sm text-muted-foreground">
        Administrator password setup: open the project&apos;s local `.env` file and change `LOCAL_ADMIN_PASSWORD` before entering real laboratory information.
      </p>
    </>
  );
}
