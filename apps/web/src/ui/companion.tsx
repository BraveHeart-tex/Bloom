import hugging from "./companion/hugging.svg?raw";
import sleeping from "./companion/sleeping.svg?raw";
import surprised from "./companion/surprised.svg?raw";
import thinking from "./companion/thinking.svg?raw";
import waving from "./companion/waving.svg?raw";

const poses = { hugging, sleeping, surprised, thinking, waving };

export type CompanionPose = keyof typeof poses;

export function Companion({ pose }: { readonly pose: CompanionPose }) {
  return (
    <span
      aria-hidden="true"
      className="relative"
      dangerouslySetInnerHTML={{ __html: poses[pose] }}
    />
  );
}
