import { useRef, type MouseEvent } from "react";

type Props = {
  id?: string;
  className?: string;
  value: string;
  placeholder?: string;
  title?: string;
  onChange: (value: string) => void;
};

export function openZodexDatePicker(event: MouseEvent<HTMLButtonElement>) {
  const group = event.currentTarget.closest(".input-group, .zodex-date-input");
  const picker = group?.querySelector<HTMLInputElement>("input.zodex-date-picker");
  try { picker?.showPicker?.(); } catch { picker?.focus(); }
}

export function ZodexDateInput({ id, className, value, placeholder, title, onChange }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
  return (
    <span className="zodex-date-input">
      <input
        id={id}
        className={className}
        type="text"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        title={title}
        onChange={(event) => onChange(event.target.value)}
        onClick={() => { try { picker.current?.showPicker?.(); } catch { /* keyboard entry still works */ } }}
      />
      <input
        ref={picker}
        className="zodex-date-picker"
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={iso}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  );
}
