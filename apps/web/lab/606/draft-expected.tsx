import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { PlusIcon } from "#ui/icons";
import { DraftToday } from "./draft-today.tsx";
import { beforeDay } from "./parts.tsx";

export function DraftExpected({ children }: { readonly children: ReactNode }) {
  return (
    <DraftToday today={beforeDay} pose="waving" focal={children}>
      <Button className="w-full">
        <PlusIcon />
        Log period
      </Button>
    </DraftToday>
  );
}
