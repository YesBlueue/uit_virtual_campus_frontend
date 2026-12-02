import { cellKey, NO_ROOM, type Grid } from "@/lib/timetable-grid";
import { isoWeekdayName } from "@/lib/timetable";
import { periodIdTimeRange, UIT_PERIODS } from "@/lib/time";
import type { Room } from "@/lib/types/campus";
import type { Subject, TimetableImportResult } from "@/lib/types/timetable";

/** "CST 2101", "cst-2101" and "CST2101" all compare equal. */
const normalize = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * A subject code as written on a timetable, without session-type suffixes:
 * "BIS-9322(L)", "BIS -9322(TDA)" and "BIS-9322" are all "BIS-9322".
 */
export function cleanSubjectCode(value: string): string {
  return value.replace(/\([^)]*\)/g, "").replace(/\s+/g, "").toUpperCase();
}
const subjectKey = (value: string) => normalize(cleanSubjectCode(value));

/**
 * The room number inside however a timetable writes it:
 * "Room (321)", "Rm 321", "R-321" and "321" are all "321".
 */
export function roomCode(value: string): string {
  return value.replace(/\b(room|rm|r)\b\.?/gi, " ").replace(/[()[\]]/g, " ").trim();
}

/**
 * Turns what the photo reader found into grid cells for review. Every cell it
 * had to guess at (or couldn't match exactly) gets a `note`, so it shows in
 * amber. Classes that can't be placed at all are listed in `skipped`.
 */
export function importToGrid(
  result: TimetableImportResult,
  subjects: Subject[],
  rooms: Room[],
  existing: Grid,
): { grid: Grid; skipped: string[]; missingSubjects: string[] } {
  const subjectByCode = new Map(subjects.map((s) => [subjectKey(s.subjectCode), s]));
  const roomByNumber = new Map(rooms.map((r) => [normalize(r.roomNumber), r]));
  const roomByName = new Map(rooms.filter((r) => r.roomName).map((r) => [normalize(r.roomName!), r]));
  const findRoom = (raw: string) =>
    roomByNumber.get(normalize(roomCode(raw))) ?? roomByNumber.get(normalize(raw)) ?? roomByName.get(normalize(raw));
  const periodIds = new Set<string>(UIT_PERIODS.map((p) => p.id));
  const grid: Grid = {};
  const skipped: string[] = [];
  // Subjects the photo uses that aren't in the subject list (cleaned codes, in order seen).
  const missing = new Map<string, string>();
  // Rooms seen per subject, to fill in a room the photo didn't show.
  const roomForSubject = new Map<number, number>();

  const where = (day: number, period: number) => `${isoWeekdayName(day)} ${periodIdTimeRange(String(period))}`;

  for (const c of result.classes) {
    const periodId = String(c.period);
    if (c.dayOfWeek < 1 || c.dayOfWeek > 6 || !periodIds.has(periodId)) {
      skipped.push(`"${c.rawText || c.subjectCode}": couldn't tell which day or period it's in.`);
      continue;
    }
    const subject = subjectByCode.get(subjectKey(c.subjectCode));
    if (!subject) {
      const code = cleanSubjectCode(c.subjectCode || "");
      if (code) {
        if (!missing.has(subjectKey(code))) missing.set(subjectKey(code), code);
      } else {
        skipped.push(`${where(c.dayOfWeek, c.period)}: couldn't read the subject ("${c.rawText}"). Set this slot by hand.`);
      }
      continue;
    }
    const room = c.roomNumber ? findRoom(c.roomNumber) : undefined;
    const notes: string[] = [];
    if (c.uncertain) notes.push(c.note || "The reader wasn't sure about this class.");
    if (c.roomNumber && !room) notes.push(`Room "${c.roomNumber}" isn't a known room.`);
    if (!c.roomNumber) notes.push("No room was shown for this class.");

    const key = cellKey(c.dayOfWeek, periodId);
    grid[key] = {
      subjectId: subject.subjectId,
      roomId: room?.roomId ?? NO_ROOM,
      // Replacing a class already in that slot updates it rather than adding a second one.
      scheduleId: existing[key]?.scheduleId,
      note: notes.length ? notes.join(" ") : undefined,
    };
    if (room) roomForSubject.set(subject.subjectId, room.roomId);
  }

  // Fill missing rooms from the same subject elsewhere in the photo or the saved week.
  for (const [key, cell] of Object.entries(grid)) {
    if (cell.roomId !== NO_ROOM) continue;
    const fallback =
      roomForSubject.get(cell.subjectId) ??
      Object.values(existing).find((c) => c.subjectId === cell.subjectId)?.roomId;
    // Otherwise keep the class with no room (NO_ROOM): it shows as "Pick a room"
    // and blocks Save, which is quicker to fix than retyping a dropped class.
    grid[key] = fallback
      ? { ...cell, roomId: fallback, note: `${cell.note ?? ""} Room was filled in from this subject's other classes.`.trim() }
      : { ...cell, roomId: NO_ROOM, note: `${cell.note ?? ""} Pick a room.`.trim() };
  }

  return { grid, skipped, missingSubjects: [...missing.values()] };
}
