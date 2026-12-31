import { BuiltDay } from "./built-day.tsx";

export function FourAcrossSymptoms() {
  return (
    <BuiltDay
      logged={{
        symptoms: {
          "cramps-pain": "severe",
          "lower-back-pain": "moderate",
          "leg-pain": "mild",
          headache: "unspecified",
        },
      }}
      startsAt="Symptoms"
      tapped="Lower back pain"
    />
  );
}
