import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

const LENGTH = 5;

type CodeDigitsProps = {
  readonly value: string; // a code from a /j/CODE link fills the boxes
  readonly onChange: (code: string) => void; // all five boxes, joined ("482" while unfinished)
};

// The room code as five boxes: typing moves to the next one, Backspace on an empty box goes back,
// and pasting a code (or a whole link) fills them all.
export const CodeDigits = ({ value, onChange }: CodeDigitsProps) => {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: LENGTH }, (_, i) => value[i] ?? ""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  // A new code from outside (a link) replaces what's typed.
  useEffect(() => setDigits(Array.from({ length: LENGTH }, (_, i) => value[i] ?? "")), [value]);

  // Start in the first empty box.
  useEffect(() => {
    boxes.current[Math.min(digits.filter(Boolean).length, LENGTH - 1)]?.focus();
  }, []); // only when the boxes first appear

  const commit = (next: string[]) => {
    setDigits(next);
    onChange(next.join(""));
  };

  const type = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1); // the newest digit typed into this box
    commit(digits.map((d, j) => (j === i ? digit : d)));
    if (digit && i < LENGTH - 1) boxes.current[i + 1]?.focus();
  };

  const back = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
  };

  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData("text").match(/\d/g) ?? []).slice(-LENGTH); // a link ends with the code
    commit(Array.from({ length: LENGTH }, (_, i) => pasted[i] ?? ""));
    boxes.current[Math.min(pasted.length, LENGTH - 1)]?.focus();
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
          aria-label={`Room code digit ${i + 1}`}
          value={d}
          onChange={(e) => type(i, e.currentTarget.value)}
          onKeyDown={(e) => back(i, e)}
          onPaste={paste}
        />
      ))}
    </div>
  );
};