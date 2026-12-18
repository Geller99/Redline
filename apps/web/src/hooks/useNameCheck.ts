import { useEffect, useState } from "react";
import { nameProblem, type NameProblem } from "@redline/shared";
import { checkName } from "../live/api";

// What the name screen says under the field while you type: a rule you're breaking, or whether it's free.
export type NameCheckState = "empty" | NameProblem | "checking" | "free" | "taken" | "unknown";

const WAIT_MS = 300; // ask the server once typing pauses, not on every letter

export const useNameCheck = (name: string): NameCheckState => {
  const [state, setState] = useState<NameCheckState>("empty");

  useEffect(() => {
    if (name.trim() === "") return setState("empty");
    const problem = nameProblem(name);
    if (problem) return setState(problem); // the rules are checked here, no request needed
    setState("checking");
    let current = true; // false once the name changes: an old answer must not overwrite a newer one
    const id = setTimeout(async () => {
      const res = await checkName(name.trim());
      if (!current) return;
      setState(res.ok ? (res.value.free ? "free" : "taken") : "unknown");
    }, WAIT_MS);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [name]);

  return state;
};