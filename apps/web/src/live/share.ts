// Sharing: room invites (the /j/CODE link) and race videos.

export const linkFor = (code: string): string => `${location.origin}/j/${code}`;

export type ShareOutcome = "shared" | "copied" | "saved" | "failed";

export const copyRoomLink = async (code: string): Promise<ShareOutcome> => {
  try {
    await navigator.clipboard.writeText(linkFor(code));
    return "copied";
  } catch {
    return "failed"; // clipboard blocked: the code is on screen anyway
  }
};

// The share sheet (Messages, WhatsApp...) where there is one; the clipboard where there isn't.
export const shareRoom = async (code: string): Promise<ShareOutcome> => {
  if (!("share" in navigator)) return copyRoomLink(code);
  try {
    await navigator.share({ title: "REDLINE", text: `Race me on REDLINE · room ${code}`, url: linkFor(code) });
    return "shared";
  } catch {
    return "failed"; // closed the sheet
  }
};

// A race video. Phone (touch screen): the share sheet, so it can go straight to Messages or TikTok.
// Computer: it downloads.
export const shareClip = async (blob: Blob, ext: string, code: string): Promise<ShareOutcome> => {
  const file = new File([blob], `redline-${code}-${Date.now()}.${ext}`, { type: blob.type });
  const phone = window.matchMedia("(pointer: coarse)").matches;
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "REDLINE" });
      return "shared";
    } catch {
      return "failed"; // closed the sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // let the download start before freeing the memory
  return "saved";
};