import { DraftDay } from "./draft-day.tsx";

export function FourAcrossFull() {
  return (
    <DraftDay
      symptoms={{
        "cramps-pain": "severe",
        "lower-back-pain": "moderate",
        "leg-pain": "mild",
        headache: "severe",
        bloating: "moderate",
        "breast-tenderness": "mild",
      }}
      moods={[
        "happy",
        "calm",
        "neutral",
        "irritable",
        "anxious",
        "sad",
        "sensitive",
        "mood-swings",
      ]}
      startsAt="symptoms"
    />
  );
}
