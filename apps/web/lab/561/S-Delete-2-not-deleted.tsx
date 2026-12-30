import { DraftDelete } from "./draft-delete.tsx";

export function DeleteNotDeleted() {
  return (
    <DraftDelete
      problem={{
        title: "Not deleted",
        detail: "This encounter is still recorded. Try again.",
        canRetry: true,
      }}
    />
  );
}
