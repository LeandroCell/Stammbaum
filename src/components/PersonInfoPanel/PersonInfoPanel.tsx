import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Crosshair, Download, Pencil, X } from "lucide-react";
import { fileStore } from "../../data/repository";
import type { DocumentRef, Person } from "../../data/types";
import { isFileLink } from "../../domain/links";
import { describeLife } from "../../domain/lifespan";
import type { Relatives } from "../../domain/relatives";
import { Glass } from "../Glass/Glass";
import { Avatar } from "../PersonCard/Avatar";
import { PersonRow } from "../PersonCard/PersonRow";
import { Lightbox } from "./Lightbox";
import { useSheet } from "./useSheet";
import { nameOf } from "../../domain/names";

const ICON = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;

interface PersonInfoPanelProps {
  person: Person | null;
  relatives: Relatives;
  onSelectPerson: (personId: string) => void;
  isPhone?: boolean;
  onClose: () => void;
  onCenter: (personId: string) => void;
  onEdit: (personId: string) => void;
  onDelete: (personId: string) => void;
  // Only used beside the tree. The sheet on a phone is closed instead.
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

export function PersonInfoPanel({ person, ...props }: PersonInfoPanelProps) {
  // Starts anew for every person, with the details scrolled to the top.
  return person && <Panel key={person.id} person={person} {...props} />;
}

function Panel({
  person,
  relatives,
  onSelectPerson,
  isPhone = false,
  onClose,
  onCenter,
  onEdit,
  onDelete,
  isCollapsed,
  onToggleCollapsed,
}: PersonInfoPanelProps & { person: Person }) {
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [openPhotoIndex, setOpenPhotoIndex] = useState<number | null>(null);
  const { isFull, toggleFull, dragHandlers } = useSheet(panelRef, onClose);
  const isHidden = isCollapsed && !isPhone;
  const fullName = nameOf(person);
  const photos = person.photos ?? [];

  // Screen readers and the keyboard continue in the panel. App puts the focus
  // back on the card when it closes.
  useEffect(() => {
    if (!isHidden) headingRef.current?.focus({ preventScroll: true });
  }, [isHidden]);

  const missing = [
    !person.biography && "Biografie",
    photos.length === 0 && "Bilder",
    !person.sources?.length && "Quellen",
    !person.documents?.length && "Dokumente",
  ].filter((name): name is string => Boolean(name));

  const actions = (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onCenter(person.id)} className="btn btn-quiet flex-auto px-3">
        <Crosshair {...ICON} />
        Zentrieren
      </button>
      <button type="button" onClick={() => onEdit(person.id)} className="btn btn-quiet flex-auto px-3">
        <Pencil {...ICON} />
        Bearbeiten
      </button>
    </div>
  );

  const placement = isPhone
    ? `inset-x-2 bottom-0 h-[88dvh] rounded-b-none transition-transform duration-300 ease-(--ease) motion-reduce:transition-none ${
        isFull ? "translate-y-0" : "translate-y-[42dvh]"
      }`
    : `top-4 bottom-4 left-4 w-[340px] ${isHidden ? "invisible" : ""}`;

  return (
    <>
      <Glass
        as="aside"
        ref={panelRef}
        refracts={!isPhone}
        aria-label="Person"
        data-sheet={isPhone ? (isFull ? "full" : "half") : undefined}
        aria-hidden={isHidden}
        className={`fixed z-10 flex flex-col ${placement}`}
      >
        <div {...(isPhone ? dragHandlers : {})} className={`shrink-0 ${isPhone ? "touch-none px-4" : "px-5 pt-5"}`}>
          {isPhone && (
            <button
              type="button"
              data-grabber
              onClick={toggleFull}
              aria-label={isFull ? "Details verkleinern" : "Details vergrößern"}
              aria-expanded={isFull}
              className="mx-auto -mb-4 grid h-11 w-24 justify-items-center pt-2"
            >
              <span className="h-[5px] w-9 rounded-full bg-line" />
            </button>
          )}
          <div className="flex items-start gap-3">
            <Avatar person={person} className="h-[56px] w-[56px] text-[18px]" />
            <div className="min-w-0 flex-1 self-center">
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="text-[1.375rem] leading-tight font-semibold break-words outline-none"
              >
                {fullName}
              </h2>
              {person.birthName && <p className="text-ink-2">geb. {person.birthName}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Schließen" className="btn btn-icon -mt-1 -mr-2">
              <X {...ICON} />
            </button>
          </div>
          {isPhone ? <div className="h-4" /> : <div className="py-4">{actions}</div>}
        </div>

        <div
          className={`min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain border-t border-fill pt-4 ${
            isPhone ? "px-4" : "px-5 pb-5"
          } ${isPhone ? (isFull ? "pb-32" : "scroll-pb-[calc(42dvh+24px)] pb-[calc(42dvh+24px)]") : ""}`}
        >
          {/* With large text they may not fit into the half open sheet, so they scroll. */}
          {isPhone && actions}

          <div className="space-y-1">
            {describeLife(person).map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </div>

          <RelativesSections relatives={relatives} onSelect={onSelectPerson} />

          {person.biography && (
            <Section title="Biografie">
              <p className="whitespace-pre-line">{person.biography}</p>
            </Section>
          )}

          {photos.length > 0 && (
            <Section title="Bilder">
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo, index) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setOpenPhotoIndex(index)}
                    aria-label={`Bild vergrößern${photo.caption ? `: ${photo.caption}` : ""}`}
                    className="aspect-square overflow-hidden rounded-xl bg-fill"
                  >
                    <img src={fileStore.srcOf(photo.url, "thumb")} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </Section>
          )}

          {Boolean(person.sources?.length) && (
            <Section title="Quellen">
              <ul className="space-y-2">
                {person.sources!.map((source) => (
                  <li key={source.id}>
                    {source.url ? <ExternalLink href={source.url}>{source.title}</ExternalLink> : source.title}
                    {source.note && <span className="block text-ink-2">{source.note}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {Boolean(person.documents?.length) && (
            <Section title="Dokumente">
              <ul className="space-y-2">
                {person.documents!.map((doc) => (
                  <li key={doc.id}>
                    <DocumentLink document={doc} />
                    {doc.type && <span className="block text-ink-2">{doc.type}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {missing.length > 0 && <p className="text-ink-2">Noch nicht eingetragen: {missing.join(", ")}</p>}

          <button
            type="button"
            onClick={() => {
              if (window.confirm(`${fullName} wirklich löschen?`)) onDelete(person.id);
            }}
            className="btn btn-danger w-full"
          >
            Löschen
          </button>
        </div>
      </Glass>

      {!isPhone && (
        <Glass className={`fixed top-1/2 z-10 -translate-y-1/2 ${isHidden ? "left-2" : "left-[364px]"}`}>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={isHidden ? "Info-Panel einblenden" : "Info-Panel ausblenden"}
            className="relative grid h-14 w-7 place-items-center after:absolute after:-inset-x-2 after:inset-y-0"
          >
            {isHidden ? <ChevronRight {...ICON} /> : <ChevronLeft {...ICON} />}
          </button>
        </Glass>
      )}

      {openPhotoIndex !== null && photos[openPhotoIndex] && (
        <Lightbox
          photos={photos}
          index={openPhotoIndex}
          onShow={setOpenPhotoIndex}
          onClose={() => setOpenPhotoIndex(null)}
        />
      )}
    </>
  );
}

interface RelativesSectionsProps {
  relatives: Relatives;
  onSelect: (personId: string) => void;
}

function RelativesSections({ relatives, onSelect }: RelativesSectionsProps) {
  const { parents, siblings, partners, children } = relatives;
  const needsNames = children.length > 1 || children.some(({ otherParent }) => otherParent && !partners.includes(otherParent));
  const groups = [
    { title: "Eltern", members: parents.map((person) => ({ person, note: undefined })) },
    { title: "Geschwister", members: siblings.map(({ person, isHalf }) => ({ person, note: isHalf ? "halb" : undefined })) },
    { title: "Partner", members: partners.map((person) => ({ person, note: undefined })) },
    ...children.map(({ otherParent, people }) => ({
      title:
        needsNames && otherParent ? `Kinder mit ${nameOf(otherParent)}` : "Kinder",
      members: people.map((person) => ({ person, note: undefined })),
    })),
  ];
  return groups.map(
    ({ title, members }, index) =>
      members.length > 0 && (
        <Section key={index} title={title}>
          <ul className="-mx-2">
            {members.map(({ person, note }) => (
              <li key={person.id}>
                <PersonRow person={person} note={note} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </Section>
      )
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-[0.875rem] font-medium text-ink-2">{title}</h3>
      {children}
    </section>
  );
}

// Uploaded files are only offered for saving, see server/files.ts.
function DocumentLink({ document: { url, title } }: { document: DocumentRef }) {
  if (!isFileLink(url)) return <ExternalLink href={url}>{title}</ExternalLink>;
  return (
    <a
      href={fileStore.srcOf(url)}
      download={`${title.replace(/\.pdf$/i, "")}.pdf`}
      className="underline underline-offset-2"
    >
      {title}
      <Download size={15} strokeWidth={1.75} aria-label="herunterladen" className="ml-1.5 inline align-[-2px]" />
    </a>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  );
}
