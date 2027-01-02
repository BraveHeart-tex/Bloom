const holds = new Set<symbol>();

export const isUpdateHeld = () => holds.size > 0;

export function holdUpdate(): () => void {
  const hold = Symbol("hold");
  holds.add(hold);
  return () => {
    holds.delete(hold);
  };
}
