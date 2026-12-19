import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Download, Ellipsis, KeyRound, LogOut, Plus, TreeDeciduous, Upload } from "lucide-react";
import type { ViewMode } from "../../state/useTreeStore";
import { useGlassStrength } from "../../theme/useGlassStrength";
import { Glass } from "../Glass/Glass";

const ICON = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;

const VIEWS: { view: ViewMode; label: string }[] = [
  { view: "classic", label: "Klassisch" },
  { view: "radial", label: "Rund" },
];

interface ToolbarProps {
  isPhone: boolean;
  activeView: ViewMode;
  onChangeView: (view: ViewMode) => void;
  showSiblings: boolean;
  onToggleSiblings: () => void;
  onAddPerson: () => void;
  onShowWholeTree: () => void;
  isImporting: boolean;
  onImport: () => void;
  onExport: () => void;
  // Missing in the demo, which has no accounts.
  account?: { onChangePassword: () => void; onLogout: () => void };
}

export function Toolbar({ isPhone, activeView, onChangeView, onAddPerson, ...menu }: ToolbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    // While capturing, because the tree keeps pointer events to itself.
    const closeOutside = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setIsMenuOpen(false);
    };
    // Safari doesn't focus a clicked button, so the key may arrive anywhere.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [isMenuOpen]);

  function run(action: () => void) {
    // The button gets the focus first, so that a dialog can return it there.
    menuButtonRef.current?.focus();
    setIsMenuOpen(false);
    action();
  }

  const viewSwitch = <ViewSwitch activeView={activeView} onChangeView={onChangeView} />;

  return (
    <div
      ref={wrapperRef}
      className="pointer-events-none fixed inset-x-3 top-3 z-20 flex flex-col items-end gap-2 md:inset-x-4 md:top-4"
    >
      <Glass as="nav" refracts aria-label="Werkzeuge" className="pointer-events-auto flex w-full items-center gap-1 p-1 md:w-auto">
        {/* On narrow tablets the bar would reach above the info panel with it. */}
        <h1 className="flex-1 truncate pr-3 pl-4 text-[1.0625rem] font-semibold md:max-[960px]:sr-only">Stammbaum</h1>
        {!isPhone && viewSwitch}
        <button type="button" onClick={onAddPerson} className={`btn btn-primary rounded-[18px] ${isPhone ? "btn-icon" : "ml-1"}`}>
          <Plus {...ICON} />
          <span className={isPhone ? "sr-only" : undefined}>Neue Person</span>
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
          aria-label="Weitere Aktionen"
          aria-expanded={isMenuOpen}
          aria-controls="more-actions"
          className="btn btn-icon rounded-[18px]"
        >
          <Ellipsis {...ICON} />
        </button>
      </Glass>

      {isMenuOpen && (
        <Glass
          id="more-actions"
          role="group"
          aria-label="Weitere Aktionen"
          className="rise pointer-events-auto flex max-h-[calc(100dvh-96px)] w-72 max-w-full flex-col overflow-y-auto p-2"
        >
          {isPhone && <div className="mb-1">{viewSwitch}</div>}
          {activeView === "classic" && (
            <MenuButton
              icon={menu.showSiblings ? <Check {...ICON} /> : null}
              isPressed={menu.showSiblings}
              onClick={menu.onToggleSiblings}
            >
              Geschwister anzeigen
            </MenuButton>
          )}
          <MenuButton icon={<TreeDeciduous {...ICON} />} onClick={() => run(menu.onShowWholeTree)}>
            Alle Personen
          </MenuButton>
          <Divider />
          <MenuButton icon={<Upload {...ICON} />} onClick={() => run(menu.onImport)} isDisabled={menu.isImporting}>
            {menu.isImporting ? "Wird importiert …" : "GEDCOM importieren"}
          </MenuButton>
          <MenuButton icon={<Download {...ICON} />} onClick={() => run(menu.onExport)}>
            GEDCOM exportieren
          </MenuButton>
          <Divider />
          <GlassSlider />
          {menu.account && (
            <>
              <Divider />
              <MenuButton icon={<KeyRound {...ICON} />} onClick={() => run(menu.account!.onChangePassword)}>
                Passwort ändern
              </MenuButton>
              <MenuButton icon={<LogOut {...ICON} />} onClick={() => run(menu.account!.onLogout)}>
                Abmelden
              </MenuButton>
            </>
          )}
        </Glass>
      )}
    </div>
  );
}

function ViewSwitch({ activeView, onChangeView }: Pick<ToolbarProps, "activeView" | "onChangeView">) {
  return (
    <div role="group" aria-label="Darstellung" className="flex rounded-[18px] bg-fill">
      {VIEWS.map(({ view, label }) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === activeView}
          onClick={() => onChangeView(view)}
          className={`btn flex-1 rounded-[18px] ${view === activeView ? "bg-card ring-1 ring-fill" : ""}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

interface MenuButtonProps {
  icon: ReactNode;
  onClick: () => void;
  isPressed?: boolean;
  isDisabled?: boolean;
  children: ReactNode;
}

function MenuButton({ icon, onClick, isPressed, isDisabled, children }: MenuButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isPressed}
      disabled={isDisabled}
      className="btn shrink-0 justify-start px-3 font-normal"
    >
      <span className="w-[18px]">{icon}</span>
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-3 my-1 h-px shrink-0 bg-fill" />;
}

function GlassSlider() {
  const strength = useGlassStrength((s) => s.strength);
  const setStrength = useGlassStrength((s) => s.setStrength);
  return (
    <div className="px-3 py-2">
      <label className="flex justify-between" htmlFor="glass-strength">
        Glaseffekt <span className="text-ink-2 tabular-nums">{strength} %</span>
      </label>
      <input
        id="glass-strength"
        type="range"
        min="0"
        max="100"
        step="5"
        value={strength}
        aria-valuetext={`${strength} Prozent`}
        onChange={(event) => setStrength(Number(event.target.value))}
        className="block h-11 w-full accent-accent"
      />
      <div aria-hidden="true" className="-mt-2 flex justify-between text-[0.8125rem] text-ink-2">
        <span>Aus</span>
        <span>Stark</span>
      </div>
    </div>
  );
}
