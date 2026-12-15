import { useState } from "react";

/** Notes longer than this (characters) or with more lines than NOTES_COLLAPSED_LINES start collapsed. */
export const NOTES_COLLAPSE_CHARS = 140;
export const NOTES_COLLAPSED_LINES = 3;

export function notesNeedCollapse(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t) return false;
  return t.length > NOTES_COLLAPSE_CHARS || t.split(/\r?\n/).length > NOTES_COLLAPSED_LINES;
}

/**
 * Order notes that can grow long (system lines such as «[مرتجع - …] مرتجع من زودكس …» pile up): shows 3 lines + «عرض المزيد».
 * Short notes render exactly as before. Newlines are kept (one note per line).
 */
export function CollapsibleNotes({ text, label = "ملاحظات: ", className, style, testId, linkColor = "#A4288A" }: {
  text: string | null | undefined; label?: string; className?: string; style?: React.CSSProperties; testId?: string; linkColor?: string;
}) {
  const [open, setOpen] = useState(false);
  const t = (text ?? "").trim();
  if (!t) return null;
  const long = notesNeedCollapse(t);
  const clamp: React.CSSProperties = long && !open
    ? { display: "-webkit-box", WebkitLineClamp: NOTES_COLLAPSED_LINES, WebkitBoxOrient: "vertical", overflow: "hidden" }
    : {};
  return (
    <div className={className} style={style} data-testid={testId}>
      <div data-testid={testId ? testId + "-text" : undefined} data-collapsed={long && !open ? "1" : undefined} className="break-words" style={{ whiteSpace: "pre-line", ...clamp }}>
        <span className="font-semibold">{label}</span>{t}
      </div>
      {long && (
        <button type="button" aria-expanded={open} data-testid={testId ? testId + "-toggle" : undefined}
          onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
          className="font-bold underline" style={{ color: linkColor, fontSize: "inherit", marginTop: 2 }}>
          {open ? "عرض أقل" : "عرض المزيد"}
        </button>
      )}
    </div>
  );
}
