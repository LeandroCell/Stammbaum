import { Mars, Venus } from "lucide-react";
import type { Gender } from "../../data/types";

const SIGNS = {
  male: { Icon: Mars, label: "männlich" },
  female: { Icon: Venus, label: "weiblich" },
};

export function GenderSign({ gender }: { gender: Gender | undefined }) {
  if (gender !== "male" && gender !== "female") return null;
  const { Icon, label } = SIGNS[gender];
  return <Icon size={14} strokeWidth={2} role="img" aria-label={label} aria-hidden={false} className="shrink-0" />;
}
