export type ComplianceDetails = {
  notes: string;
  evidenceNote: string;
  submissionDate: string;
  returnDate: string;
};

const emptyDetails: ComplianceDetails = {
  notes: "",
  evidenceNote: "",
  submissionDate: "",
  returnDate: "",
};

export function parseComplianceDetails(value: string | null): ComplianceDetails {
  if (!value) return emptyDetails;
  try {
    const parsed = JSON.parse(value) as Partial<ComplianceDetails>;
    return {
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      evidenceNote: typeof parsed.evidenceNote === "string" ? parsed.evidenceNote : "",
      submissionDate: typeof parsed.submissionDate === "string" ? parsed.submissionDate : "",
      returnDate: typeof parsed.returnDate === "string" ? parsed.returnDate : "",
    };
  } catch {
    return { ...emptyDetails, notes: value };
  }
}

export function serializeComplianceDetails(details: ComplianceDetails) {
  return JSON.stringify({
    notes: details.notes.trim(),
    evidenceNote: details.evidenceNote.trim(),
    submissionDate: details.submissionDate.trim(),
    returnDate: details.returnDate.trim(),
  });
}

export function complianceModuleHelp(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("security")) {
    return {
      short: "Students send proof that their computer security software is installed and up to date.",
      fields: "Status, screenshot/evidence note, optional note",
    };
  }
  if (lower.includes("risk")) {
    return {
      short: "Track submission to Shimizu sensei and the returned date.",
      fields: "Status, submission date, return date, optional note",
    };
  }
  return {
    short: "Track whether each student has completed the insurance requirement.",
    fields: "Status and optional note",
  };
}

export function isSecuritySoftwareModule(name: string) {
  return name.toLowerCase().includes("security");
}

export function isRiskAssessmentModule(name: string) {
  return name.toLowerCase().includes("risk");
}
