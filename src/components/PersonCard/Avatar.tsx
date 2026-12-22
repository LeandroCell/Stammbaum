import { fileStore } from "../../data/repository";
import type { Person } from "../../data/types";

// Photo or initials. Decorative, the name always stands next to it.
export function Avatar({ person, className }: { person: Person; className: string }) {
  const photo = person.photos?.find((p) => p.url);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-fill font-medium text-ink-2 ${className}`}
    >
      {photo ? (
        <img src={fileStore.srcOf(photo.url, "thumb")} alt="" draggable={false} className="h-full w-full object-cover" />
      ) : (
        [person.firstName, person.lastName].map((name) => [...name.trim()][0] ?? "").join("")
      )}
    </span>
  );
}
