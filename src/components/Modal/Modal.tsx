import { useLayoutEffect, useRef, type DialogHTMLAttributes } from "react";

interface ModalProps extends Omit<DialogHTMLAttributes<HTMLDialogElement>, "onClose" | "open"> {
  // Called for Escape and the back gesture. Without it, the dialog has to be
  // answered with one of its buttons.
  onDismiss?: () => void;
}

// The browser's own dialog keeps the focus inside and everything behind it
// out of reach. An element marked `data-autofocus` gets the focus, otherwise
// the dialog itself, so that no key typed meanwhile presses a button.
export function Modal({ onDismiss, className = "", children, ...rest }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    (dialog.querySelector<HTMLElement>("[data-autofocus]") ?? dialog).focus();
    return () => {
      dialog.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      {...rest}
      ref={ref}
      tabIndex={-1}
      className={`modal ${className}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        // An option has the focus while its list is open. Escape closes that.
        if ((event.target as Element).tagName === "OPTION") return;
        event.preventDefault();
        onDismiss?.();
      }}
      onCancel={(event) => {
        if (event.target !== ref.current) return;
        event.preventDefault();
        onDismiss?.();
      }}
      // Browsers close a dialog on a repeated back gesture even if refused.
      onClose={() => {
        if (ref.current?.isConnected && !ref.current.open) ref.current.showModal();
      }}
    >
      {children}
    </dialog>
  );
}
