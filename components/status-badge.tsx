import { Badge } from "@/components/ui/badge";
import { labelForStatus } from "@/lib/status-options";

export function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "COMPLETED"
      ? "success"
      : status.includes("PROBLEM") || status === "NOT_COMPLETED"
        ? "danger"
        : status.includes("PENDING") || status === "IN_PROGRESS"
          ? "warning"
          : "neutral";
  return <Badge variant={variant}>{labelForStatus(status)}</Badge>;
}
