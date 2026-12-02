import { tone } from "../fleet.ts";
import { phaseLabel } from "../words.ts";

export function Phase({ phase }: { phase: string }) {
  return <span className={`phase t-${tone(phase)}`}>{phaseLabel(phase)}</span>;
}
