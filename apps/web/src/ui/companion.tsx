import { cn } from "cn";
import hugging from "./companion/hugging.svg?raw";
import searching from "./companion/searching.svg?raw";
import sleeping from "./companion/sleeping.svg?raw";
import surprised from "./companion/surprised.svg?raw";
import thinking from "./companion/thinking.svg?raw";
import watering from "./companion/watering.svg?raw";
import waving from "./companion/waving.svg?raw";

const poses = {
  hugging,
  searching,
  sleeping,
  surprised,
  thinking,
  watering,
  waving,
};

export type CompanionPose = keyof typeof poses;

export function Companion({
  pose,
  className,
}: {
  readonly pose: CompanionPose;
  readonly className: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center",
        className,
      )}
    >
      <span className="absolute inset-x-[8.8%] top-[14.4%] bottom-[4.4%] rounded-full bg-card/75" />
      <span
        className="relative size-[92.8%] [&>svg]:size-full"
        dangerouslySetInnerHTML={{ __html: poses[pose] }}
      />
    </span>
  );
}
