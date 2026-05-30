export type PipetteSeed = {
  room: string;
  number: string;
  volumeRange: string | null;
};

export type PipetteScheduleSeed = {
  weekPattern: "FIRST" | "SECOND";
  room: string;
  number: string;
  dayOfWeek: number;
  person: string;
};

export const pipetteSeeds: PipetteSeed[] = [
  { room: "809", number: "No.1", volumeRange: "1-10 μL" },
  { room: "809", number: "No.2", volumeRange: null },
  { room: "809", number: "No.3", volumeRange: "2-20 μL" },
  { room: "809", number: "No.4", volumeRange: null },
  { room: "809", number: "No.5", volumeRange: "20-200 μL" },
  { room: "809", number: "No.6", volumeRange: "20-200 μL" },
  { room: "809", number: "No.7", volumeRange: "20-200 μL" },
  { room: "809", number: "No.8", volumeRange: "100-1000 μL" },
  { room: "809", number: "No.9", volumeRange: "100-1000 μL" },
  { room: "809", number: "No.10", volumeRange: "1000-5000 μL" },
  { room: "813", number: "No.11", volumeRange: "0.1-2 μL" },
  { room: "813", number: "No.12", volumeRange: "0.5-10 μL" },
  { room: "813", number: "No.13", volumeRange: "2-20 μL" },
  { room: "813", number: "No.14", volumeRange: "10-100 μL" },
  { room: "813", number: "No.15", volumeRange: "20-200 μL" },
  { room: "813", number: "No.16", volumeRange: "20-200 μL" },
  { room: "813", number: "No.17", volumeRange: "20-200 μL" },
  { room: "813", number: "No.18", volumeRange: "100-1000 μL" },
  { room: "813", number: "No.19", volumeRange: "100-1000 μL" },
  { room: "315", number: "No.20", volumeRange: "0.5-10 μL" },
  { room: "315", number: "No.21", volumeRange: "10-100 μL" },
  { room: "315", number: "No.22", volumeRange: "20-200 μL" },
  { room: "315", number: "No.23", volumeRange: "100-1000 μL" },
  { room: "315", number: "No.24", volumeRange: null },
];

export const pipetteScheduleSeeds: PipetteScheduleSeed[] = [
  { weekPattern: "FIRST", room: "809", number: "No.1", dayOfWeek: 1, person: "Student 1" },
  { weekPattern: "FIRST", room: "809", number: "No.2", dayOfWeek: 1, person: "Student 2" },
  { weekPattern: "FIRST", room: "809", number: "No.3", dayOfWeek: 1, person: "Student 3" },
  { weekPattern: "FIRST", room: "809", number: "No.4", dayOfWeek: 2, person: "Student 4" },
  { weekPattern: "FIRST", room: "809", number: "No.5", dayOfWeek: 2, person: "Student 5" },
  { weekPattern: "FIRST", room: "809", number: "No.6", dayOfWeek: 3, person: "Student 6" },
  { weekPattern: "FIRST", room: "809", number: "No.7", dayOfWeek: 3, person: "Student 7" },
  { weekPattern: "FIRST", room: "809", number: "No.8", dayOfWeek: 4, person: "Student 8" },
  { weekPattern: "FIRST", room: "809", number: "No.9", dayOfWeek: 4, person: "Student 9" },
  { weekPattern: "FIRST", room: "809", number: "No.10", dayOfWeek: 4, person: "Student 10" },
  { weekPattern: "FIRST", room: "813", number: "No.11", dayOfWeek: 5, person: "Student 11" },
  { weekPattern: "FIRST", room: "813", number: "No.12", dayOfWeek: 5, person: "Student 12" },
  { weekPattern: "SECOND", room: "813", number: "No.13", dayOfWeek: 1, person: "Student 13" },
  { weekPattern: "SECOND", room: "813", number: "No.14", dayOfWeek: 1, person: "Student 14" },
  { weekPattern: "SECOND", room: "813", number: "No.15", dayOfWeek: 1, person: "Student 15" },
  { weekPattern: "SECOND", room: "813", number: "No.16", dayOfWeek: 2, person: "Student 16" },
  { weekPattern: "SECOND", room: "813", number: "No.17", dayOfWeek: 2, person: "Student 17" },
  { weekPattern: "SECOND", room: "813", number: "No.18", dayOfWeek: 3, person: "Student 18" },
  { weekPattern: "SECOND", room: "813", number: "No.19", dayOfWeek: 3, person: "Student 19" },
  { weekPattern: "SECOND", room: "315", number: "No.20", dayOfWeek: 4, person: "Student 20" },
  { weekPattern: "SECOND", room: "315", number: "No.21", dayOfWeek: 4, person: "Student 21" },
  { weekPattern: "SECOND", room: "315", number: "No.22", dayOfWeek: 4, person: "Student 22" },
  { weekPattern: "SECOND", room: "315", number: "No.23", dayOfWeek: 5, person: "Student 23" },
  { weekPattern: "SECOND", room: "315", number: "No.24", dayOfWeek: 5, person: "Student 24" },
];
