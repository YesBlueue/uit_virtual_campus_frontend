"use client";

import { useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { importTimetablePhoto } from "@/lib/api/timetable";
import { ApiError } from "@/lib/api/client";
import type { TimetableImportResult } from "@/lib/types/timetable";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,application/pdf";
const MAX_BYTES = 10 * 1024 * 1024;

/** "Import from photo" button: uploads a timetable photo/PDF and hands back what was read. */
export function TimetablePhotoImport({
  onRead,
  onError,
}: {
  onRead: (result: TimetableImportResult) => void;
  onError: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const handle = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) {
      onError("That file is larger than 10 MB. Try a smaller photo or a single-page PDF.");
      return;
    }
    setReading(true);
    try {
      onRead(await importTimetablePhoto(file));
    } catch (err) {
      onError(err instanceof ApiError && err.message ? err.message : "The timetable couldn't be read. Try again.");
    } finally {
      setReading(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        disabled={reading}
        iconLeft={reading ? <Loader2 size={14} className="animate-spin" /> : <ImageUp size={14} />}
        onClick={() => input.current?.click()}
      >
        {reading ? "Reading timetable…" : "Import from photo"}
      </Button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => handle(e.target.files?.[0])} />
    </>
  );
}
