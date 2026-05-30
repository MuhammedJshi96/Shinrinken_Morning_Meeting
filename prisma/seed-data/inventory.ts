export type AnalyticalColumnSeed = {
  maker: string | null;
  particleSize: string | null;
  diameterLength: string | null;
  serialNumber: string | null;
  lotNumber: string | null;
};

export const analyticalColumnSeeds: AnalyticalColumnSeed[] = [
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: null, lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: null, lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: null, lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "1.5×150 mm", serialNumber: "5020-13241", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: null, lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "9EI85953", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "5020-01731", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "3 mm", diameterLength: "4.6×250 mm", serialNumber: "5020-01772", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×250 mm", serialNumber: "1DI84012", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "5020-02645", lotNumber: null },
  { maker: "GL Sciences Inc.", particleSize: "3 mm", diameterLength: "2.1×150 mm", serialNumber: "5020-07765", lotNumber: null },
  { maker: "phenomenex", particleSize: "5 mm", diameterLength: "4.6×250 mm", serialNumber: "295052", lotNumber: null },
  { maker: "phenomenex", particleSize: "5 mm", diameterLength: "1.0×150 mm", serialNumber: "698489-1", lotNumber: null },
  { maker: "YMC", particleSize: "5 mm", diameterLength: "4.6×250 mm", serialNumber: "425060691", lotNumber: null },
  { maker: "YMC", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "415204517", lotNumber: null },
  { maker: "YMC", particleSize: "5 mm", diameterLength: "4.6×250 mm", serialNumber: "124HA70128", lotNumber: null },
  { maker: "Wako", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: null, lotNumber: null },
  { maker: "SHISEIDO", particleSize: "5 mm", diameterLength: "1.0×150 mm", serialNumber: "A4GB01016", lotNumber: null },
  { maker: "SHISEIDO", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "A4AB05728", lotNumber: null },
  { maker: "Imtakt", particleSize: "3 mm", diameterLength: "1.0×150 mm", serialNumber: "LG02ABF", lotNumber: null },
  { maker: "Imtakt", particleSize: "3 mm", diameterLength: "4.6×150 mm", serialNumber: "MC07ALH", lotNumber: null },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "D0003", lotNumber: null },
  { maker: "TOSOH", particleSize: "3 mm", diameterLength: "4.6×150 mm", serialNumber: "B00016", lotNumber: "21970" },
  { maker: "TOSOH", particleSize: "3 mm", diameterLength: "4.6×150 mm", serialNumber: "Y00006", lotNumber: "21970" },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "8AM2R0077", lotNumber: null },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "NH2-D0087", lotNumber: null },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "Y3241", lotNumber: null },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "5PWXM3135", lotNumber: null },
  { maker: "TOSOH", particleSize: null, diameterLength: null, serialNumber: "PW33G0176", lotNumber: null },
  { maker: "Waters", particleSize: "1.7 mm", diameterLength: "2.1×100 mm", serialNumber: "2903700000000", lotNumber: null },
  { maker: "Waters", particleSize: "1.7 mm", diameterLength: "2.1×100 mm", serialNumber: "2903700000000", lotNumber: null },
  { maker: "Shodex", particleSize: null, diameterLength: null, serialNumber: "N005037", lotNumber: null },
  // Retained exactly from the provided workbook transcription; verify later whether this should be "Agilent technologies".
  { maker: "Agilnet technologies", particleSize: null, diameterLength: "4.6×150 mm", serialNumber: "USCM006595", lotNumber: null },
  { maker: null, particleSize: "1.8 mm", diameterLength: "3 X 100 mm", serialNumber: null, lotNumber: null },
  { maker: "Agilnet technologies", particleSize: "5 mm", diameterLength: "4.6×150 mm", serialNumber: "USKM002121", lotNumber: "MeOH isolate" },
  { maker: "Agilnet technologies", particleSize: "3.5 mm", diameterLength: "4.6×150 mm", serialNumber: "863973-902", lotNumber: null },
  { maker: "Agilnet technologies", particleSize: "2.7 mm", diameterLength: "4.6×150 mm", serialNumber: "USFEM01146", lotNumber: null },
  { maker: "Agilnet technologies", particleSize: "2.7 mm", diameterLength: "4.6×150 mm", serialNumber: "USCFR03638", lotNumber: null },
  { maker: "Agilnet technologies", particleSize: "2.7 mm", diameterLength: "3×100 mm", serialNumber: "USCFX02810", lotNumber: null },
];

export const preparativeColumnSeeds = [
  "NOMURA、Fusion C18 （10＊250 mm）",
  "NOMURA、Develosil （20＊250 mm）",
  "L-column（10＊250 mm）",
  "Inertsil ODS-3 (20 × 250 mm, 5 μm)-No.1",
  "Inertsil ODS-3 (20 × 250 mm, 5 μm)-No.6",
  "Inertsil ODS-3 (20 × 250 mm, 5 μm)",
];
