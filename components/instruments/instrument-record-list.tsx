import {
  saveInstrumentAssignmentsAction,
  updateInstrumentOccurrenceAction,
} from "@/app/actions";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CLEANING_STATUSES, labelForStatus } from "@/lib/status-options";
import { displayDate } from "@/lib/utils";

export type InstrumentRecord = {
  id: number;
  dutyDate: Date;
  status: string;
  notes: string | null;
  template: { maxAssignees: number };
  assignments: Array<{ personId: number; position: number; person: { name: string } }>;
};

type ActivePerson = { id: number; name: string };

export function InstrumentRecordList({
  entries,
  canEdit,
  canAssign,
  activePeople,
  allowOccurrenceAssignment,
  returnTo,
  viewDate,
  emptyText = "No check is scheduled for the selected date.",
}: {
  entries: InstrumentRecord[];
  canEdit: boolean;
  canAssign: boolean;
  activePeople: ActivePerson[];
  allowOccurrenceAssignment: boolean;
  returnTo: string;
  viewDate?: string;
  emptyText?: string;
}) {
  if (entries.length === 0) {
    return <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <div key={entry.id} className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{displayDate(entry.dutyDate)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Assigned: {entry.assignments.map((assignment) => assignment.person.name).join(", ") || "Not assigned"}
              </p>
            </div>
            <StatusBadge status={entry.status} />
          </div>

          {canEdit ? (
            <div className="mt-3 space-y-2 border-t pt-3">
              <form action={updateInstrumentOccurrenceAction}>
                <input type="hidden" name="occurrenceId" value={entry.id} />
                <input type="hidden" name="status" value={CLEANING_STATUSES.COMPLETED} />
                <input type="hidden" name="returnTo" value={returnTo} />
                {viewDate ? <input type="hidden" name="viewDate" value={viewDate} /> : null}
                <Button type="submit" className="w-full sm:w-auto">
                  Complete
                </Button>
              </form>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-primary">
                  Record problem, not applicable, or notes
                </summary>
                <form action={updateInstrumentOccurrenceAction} className="mt-3 grid gap-2 rounded-xl bg-muted/50 p-3 md:grid-cols-[220px_1fr_auto]">
                  <input type="hidden" name="occurrenceId" value={entry.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  {viewDate ? <input type="hidden" name="viewDate" value={viewDate} /> : null}
                  <Select name="status" defaultValue={entry.status}>
                    {Object.values(CLEANING_STATUSES).map((status) => (
                      <option key={status} value={status}>
                        {labelForStatus(status)}
                      </option>
                    ))}
                  </Select>
                  <Input name="notes" defaultValue={entry.notes ?? ""} placeholder="Problem or maintenance note" />
                  <Button type="submit" variant="outline" size="sm">
                    Save status
                  </Button>
                </form>
              </details>
            </div>
          ) : null}

          {canAssign && allowOccurrenceAssignment ? (
            <form action={saveInstrumentAssignmentsAction} className="mt-3 grid gap-2 rounded-xl bg-muted p-3 md:grid-cols-[1fr_1fr_auto]">
              <input type="hidden" name="occurrenceId" value={entry.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              {viewDate ? <input type="hidden" name="viewDate" value={viewDate} /> : null}
              {Array.from({ length: entry.template.maxAssignees }, (_, index) => (
                <Select
                  name={`person${index + 1}Id`}
                  defaultValue={entry.assignments.find((assignment) => assignment.position === index + 1)?.personId ?? ""}
                  key={index}
                >
                  <option value="">No person assigned</option>
                  {activePeople.map((person) => (
                    <option value={person.id} key={person.id}>
                      {person.name}
                    </option>
                  ))}
                </Select>
              ))}
              <Button type="submit" variant="outline" size="sm">
                Save people
              </Button>
            </form>
          ) : null}
        </div>
      ))}
    </div>
  );
}
