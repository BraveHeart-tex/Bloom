import { DraftDelete } from "./draft-delete.tsx";

export function DeleteChanged() {
  return (
    <DraftDelete
      problem={{
        title: "This encounter changed in another tab",
        detail: "Nothing was deleted. Cancel to see the change.",
      }}
    />
  );
}
