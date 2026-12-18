import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

type CodeDigitsProps = {
  readonly length?: number; // how many boxes: 5 for a room code (the default), 6 for a login code
  readonly label?: string; // read out by screen readers: "Room code digit 1"
  readonly value: string; // a code from a /j/CODE link fills the boxes
  readonly onChange: (code: string) => void; // all the boxes, joined ("482" while unfinished)
};

// A code as one box per digit: typing moves to the next one, Backspace on an empty box goes back,
// and pasting a code (or a whole link) fills them all.
export const CodeDigits = ({ length = 5, label = "Room code digit", value, onChange }: CodeDigitsProps) => {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length }, (_, i) => value[i] ?? ""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  // A new code from outside (a link) replaces what's typed.
  useEffect(() => setDigits(Array.from({ length }, (_, i) => value[i] ?? "")), [value, length]);

  // Start in the first empty box.
  useEffect(() => {
    boxes.current[Math.min(digits.filter(Boolean).length, length - 1)]?.focus();
  }, []); // only when the boxes first appear

  const commit = (next: string[]) => {
    setDigits(next);
    onChange(next.join(""));
  };

  const type = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1); // the newest digit typed into this box
    commit(digits.map((d, j) => (j === i ? digit : d)));
    if (digit && i < length - 1) boxes.current[i + 1]?.focus();
  };

  const back = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
  };

  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData("text").match(/\d/g) ?? []).slice(-length); // a link ends with the code
    commit(Array.from({ length }, (_, i) => pasted[i] ?? ""));
    boxes.current[Math.min(pasted.length, length - 1)]?.focus();
  };

  return (
    <div className="sd-digits">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          className="sd-digit"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2} // room for the new digit before type() keeps just it
          aria-label={`${label} ${i + 1}`}
          value={d}
          onChange={(e) => type(i, e.currentTarget.value)}
          onKeyDown={(e) => back(i, e)}
          onPaste={paste}
        />
      ))}
    </div>
  );
};