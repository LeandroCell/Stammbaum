import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, Download, Ellipsis, History, KeyRound, LogOut, Palette, Plus, Search, Upload, Users } from "lucide-react";
import type { ViewMode } from "../../state/useTreeStore";
import { ACCENTS, THEMES, useAppearance } from "../../theme/useAppearance";
import { useGlassStrength } from "../../theme/useGlassStrength";
import { Glass } from "../Glass/Glass";

const ICON = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;

const VIEWS: { value: ViewMode; label: string }[] = [
  { value: "classic", label: "Klassisch" },
  { value: "radial", label: "Rund" },
];

interface ToolbarProps {
  isPhone: boolean;
  activeView: ViewMode;
  onChangeView: (view: ViewMode) => void;
  showSiblings: boolean;
  onToggleSiblings: () => void;
  onAddPerson: () => void;
  onShowPeople: () => void;
  isImporting: boolean;
  onImport: () => void;
  onExport: () => void;
  onShowSnapshots: () => void;
  // Missing in the demo, which has no accounts.
  account?: { onChangePassword: () => void; onLogout: () => void };
}

export function Toolbar({ isPhone, activeView, onChangeView, onAddPerson, ...menu }: ToolbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Undefined until the settings were open, so that only coming back from them
  // moves the focus.
  const [isLookOpen, setIsLookOpen] = useState<boolean>();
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

  const viewSwitch = <Switch label="Darstellung" options={VIEWS} selected={activeView} onSelect={onChangeView} />;

  return (
    <div
      ref={wrapperRef}
      className="pointer-events-none fixed inset-x-3 top-3 z-20 flex flex-col items-end gap-2 md:inset-x-4 md:top-4"
    >
      <Glass as="nav" refracts aria-label="Werkzeuge" className="pointer-events-auto flex w-full items-center gap-1 p-1 md:w-auto">
        {/* On narrow tablets the bar would reach above the info panel with the
            title and the words on the button. */}
        <h1 className="flex-1 truncate pr-3 pl-4 text-[1.0625rem] font-semibold md:max-[960px]:sr-only">Stammbaum</h1>
        {!isPhone && viewSwitch}
        <button type="button" onClick={menu.onShowPeople} aria-label="Person suchen" className="btn btn-icon rounded-[18px]">
          <Search {...ICON} />
        </button>
        <button type="button" onClick={onAddPerson} className={`btn btn-primary rounded-[18px] ${isPhone ? "btn-icon" : "ml-1"}`}>
          <Plus {...ICON} />
          <span className={isPhone ? "sr-only" : "md:max-[960px]:sr-only"}>Neue Person</span>
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => {
            setIsLookOpen(undefined);
            setIsMenuOpen((isOpen) => !isOpen);
          }}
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
          refracts
          id="more-actions"
          role="group"
          aria-label="Weitere Aktionen"
          className="rise pointer-events-auto flex max-h-[calc(100dvh-96px)] w-72 max-w-full flex-col overflow-y-auto p-2"
        >
          {isLookOpen ? (
            <>
              <MenuButton icon={<ChevronLeft {...ICON} />} onClick={() => setIsLookOpen(false)} autoFocus>
                Zurück
              </MenuButton>
              <Divider />
              <ThemeSwitch />
              <AccentPicker />
              <GlassSlider />
            </>
          ) : (
            <>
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
              <MenuButton icon={<Users {...ICON} />} onClick={() => run(menu.onShowPeople)}>
                Alle Personen
              </MenuButton>
              <MenuButton icon={<Palette {...ICON} />} onClick={() => setIsLookOpen(true)} autoFocus={isLookOpen === false}>
                Aussehen
              </MenuButton>
              <Divider />
              <MenuButton icon={<Upload {...ICON} />} onClick={() => run(menu.onImport)} isDisabled={menu.isImporting}>
                {menu.isImporting ? "Wird importiert …" : "GEDCOM importieren"}
              </MenuButton>
              <MenuButton icon={<Download {...ICON} />} onClick={() => run(menu.onExport)}>
                GEDCOM exportieren
                <span className="block text-[0.875rem] font-normal text-ink-2">ohne Bilder und Dokumente</span>
              </MenuButton>
              <MenuButton icon={<History {...ICON} />} onClick={() => run(menu.onShowSnapshots)}>
                Ältere Stände
              </MenuButton>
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
            </>
          )}
        </Glass>
      )}
    </div>
  );
}

interface SwitchProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}

function Switch<T extends string>({ label, options, selected, onSelect }: SwitchProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap rounded-[18px] bg-fill">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === selected}
          onClick={() => onSelect(option.value)}
          className={`btn min-w-min flex-1 rounded-[18px] ${option.value === selected ? "bg-card ring-1 ring-fill" : ""}`}
        >
          {option.label}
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
  autoFocus?: boolean;
  children: ReactNode;
}

function MenuButton({ icon, onClick, isPressed, isDisabled, autoFocus, children }: MenuButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isPressed}
      disabled={isDisabled}
      autoFocus={autoFocus}
      className="btn shrink-0 justify-start px-3 font-normal"
    >
      <span className="w-[18px] shrink-0">{icon}</span>
      <span className="min-w-0 text-left break-words">{children}</span>
    </button>
  );
}

function Divider() {
  return <div className="mx-3 my-1 h-px shrink-0 bg-fill" />;
}

function ThemeSwitch() {
  const theme = useAppearance((s) => s.theme);
  const setTheme = useAppearance((s) => s.setTheme);
  return (
    <div className="shrink-0 py-1">
      <Switch label="Helligkeit" options={THEMES} selected={theme} onSelect={setTheme} />
    </div>
  );
}

function AccentPicker() {
  const accent = useAppearance((s) => s.accent);
  const setAccent = useAppearance((s) => s.setAccent);
  return (
    <div className="shrink-0 pt-2">
      <p aria-hidden="true" className="px-3">
        Akzentfarbe
      </p>
      <div role="group" aria-label="Akzentfarbe" className="flex flex-wrap justify-between px-1">
        {ACCENTS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={value === accent}
            onClick={() => setAccent(value)}
            className="grid size-[44px] place-items-center rounded-full"
          >
            <span data-accent={value} className="grid size-[28px] place-items-center rounded-full bg-accent text-on-accent">
              {value === accent && <Check {...ICON} strokeWidth={2.5} />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function GlassSlider() {
  const strength = useGlassStrength((s) => s.strength);
  const setStrength = useGlassStrength((s) => s.setStrength);
  return (
    <div className="shrink-0 px-3 py-2">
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
        <span>Klar</span>
      </div>
    </div>
  );
}
