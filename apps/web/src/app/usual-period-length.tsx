import { longestUsualPeriodLength } from "@bloom/domain";
import { type RefObject, useRef, useState } from "react";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import { CalendarIcon, ChevronIcon } from "#ui/icons";
import type { AccountSession } from "../local";
import { NumberWheel } from "./number-wheel.tsx";
import { SaveActions, usePeriodSave } from "./period-saving.tsx";
import { SettingsRow } from "./settings-row.tsx";

const name = "Usual period length";
const startsOn = 5;
const unit = (days: number) => (days === 1 ? "day" : "days");
const inDays = (days: number | undefined) =>
  days === undefined ? "Not set" : `${String(days)} ${unit(days)}`;

interface LengthProps {
  readonly account: AccountSession;
  readonly days: number | undefined;
}

export function UsualPeriodLength({ account, days }: LengthProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const row = useRef<HTMLButtonElement>(null);
  const isSavingRef = useRef(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
  };
  return (
    <>
      <SettingsRow
        ref={row}
        className="min-h-13 py-0"
        icon={
          <span className="[&_svg]:size-5">
            <CalendarIcon />
          </span>
        }
        onClick={() => {
          setOpening(opening + 1);
          setIsOpen(true);
        }}
      >
        <span className="flex-1">{name}</span>{" "}
        <span className="text-md text-muted-foreground">{inDays(days)}</span>
        <span className="text-muted-foreground">
          <ChevronIcon />
        </span>
      </SettingsRow>
      <Drawer
        open={isOpen}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
      >
        <DrawerContent
          className="gap-4.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]"
          finalFocus={row}
        >
          <LengthQuestion
            key={opening}
            account={account}
            days={days}
            isSavingRef={isSavingRef}
            onClose={close}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}

function LengthQuestion({
  account,
  days,
  isSavingRef,
  onClose,
}: LengthProps & {
  readonly isSavingRef: RefObject<boolean>;
  readonly onClose: () => void;
}) {
  const [isSet] = useState(days !== undefined);
  const [chosen, setChosen] = useState(days ?? startsOn);
  const change = {
    isSavingRef,
    explain: () => ({
      title: "Not saved",
      detail: `Your usual period length is still ${inDays(days).toLowerCase()}. Try again.`,
      canRetry: true,
    }),
    onSaved: onClose,
  };
  const saving = usePeriodSave({
    ...change,
    command: () => account.setUsualPeriodLength({ days: chosen }),
  });
  const clearing = usePeriodSave({
    ...change,
    command: () => account.clearUsualPeriodLength(),
  });
  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <DrawerTitle>{name}</DrawerTitle>
          {isSet && (
            <Button
              variant="link"
              size="compact"
              className="-mr-3.5 font-black underline"
              onClick={() => {
                saving.clearProblem();
                void clearing.save();
              }}
            >
              Clear
            </Button>
          )}
        </div>
        <DrawerDescription className="leading-[1.45] text-muted-foreground">
          From the first day to the last, both included.
        </DrawerDescription>
      </div>
      <NumberWheel
        name={name}
        min={1}
        max={longestUsualPeriodLength}
        unit={unit}
        value={chosen}
        onChange={(next) => {
          setChosen(next);
          saving.clearProblem();
          clearing.clearProblem();
        }}
        isRefused={saving.problem !== undefined}
      />
      <SaveActions
        name="Save"
        saving={clearing.problem ? clearing : saving}
        onCancel={onClose}
      />
    </>
  );
}
