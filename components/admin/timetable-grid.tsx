"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SearchSelect, type SearchOption } from "@/components/admin/search-select";
import { createCourseOffering, createSchedule, deleteSchedule, updateSchedule } from "@/lib/api/timetable";
import { ApiError } from "@/lib/api/client";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { formatScheduleRange, isoWeekdayName } from "@/lib/timetable";
import { UIT_PERIODS } from "@/lib/time";
import {
  cellKey,
  changeCount,
  diffGrid,
  freeAlternativeRoom,
  NO_ROOM,
  gridFromSchedules,
  parseCellKey,
  periodById,
  roomClash,
  type Grid,
  type GridCell,
} from "@/lib/timetable-grid";
import type { AcademicGroup } from "@/lib/api/me";
import type { Room } from "@/lib/types/campus";
import type { CourseOffering, Schedule, Semester, Subject } from "@/lib/types/timetable";
import { cn } from "@/lib/utils";

const WEEKDAYS = [1, 2, 3, 4, 5];

/**
 * Week grid for one semester + academic group. Click a slot, pick a subject
 * and room, repeat; nothing is sent until "Save timetable". The parent
 * remounts this (via `key`) after a save or reload so it starts from fresh data.
 */
export function TimetableGrid({
  semester,
  group,
  groups,
  subjects,
  rooms,
  offerings,
  semesterSchedules,
  imported,
  toolbarExtra,
  selectors,
  onSaved,
}: {
  /** Semester and group pickers, shown at the left of the header row. */
  selectors: React.ReactNode;
  semester: Semester;
  group: AcademicGroup;
  groups: AcademicGroup[];
  subjects: Subject[];
  rooms: Room[];
  offerings: CourseOffering[];
  /** Every schedule in this semester (all groups), for clash checks and copying. */
  semesterSchedules: Schedule[];
  /** Cells to pre-fill as unsaved changes (e.g. from a timetable photo import). */
  imported?: Grid | null;
  toolbarExtra?: React.ReactNode;
  onSaved: (message: string) => void;
}) {
  const groupId = group.groupId;
  const { grid: original, otherTimes } = useMemo(
    () => gridFromSchedules(semesterSchedules.filter((s) => s.academicGroup.groupId === groupId)),
    [semesterSchedules, groupId],
  );
  const [grid, setGrid] = useState<Grid>(() => ({ ...original, ...(imported ?? {}) }));
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [copyNote, setCopyNote] = useState<string | null>(null);

  const diff = useMemo(() => diffGrid(original, grid), [original, grid]);
  const pending = changeCount(diff);

  // Don't lose a half-built week to an accidental tab close.
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.subjectId, s])), [subjects]);
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.roomId, r])), [rooms]);
  const days = useMemo(
    () => (Object.keys(grid).some((k) => parseCellKey(k).day === 6) ? [...WEEKDAYS, 6] : WEEKDAYS),
    [grid],
  );

  const clashOf = (key: string, cell: GridCell) => {
    const { day, periodId } = parseCellKey(key);
    return roomClash(semesterSchedules, groupId, day, periodId, cell.roomId);
  };
  const clashCount = Object.entries(grid).filter(([k, c]) => clashOf(k, c)).length;
  const flaggedCount = Object.values(grid).filter((c) => c.note).length;

  const setCell = (key: string, cell: GridCell | null) =>
    setGrid((current) => {
      const next = { ...current };
      if (cell) next[key] = cell;
      else delete next[key];
      return next;
    });

  const copyFrom = (sourceGroupId: number) => {
    const source = gridFromSchedules(semesterSchedules.filter((s) => s.academicGroup.groupId === sourceGroupId)).grid;
    // Only fills empty slots; never overwrites a class already in this week.
    // The other section is in its rooms at those times, so a straight copy would
    // clash everywhere. Swap to a free room of the same kind and flag the swap.
    const additions: Grid = {};
    let swapped = 0;
    for (const [key, cell] of Object.entries(source)) {
      if (grid[key]) continue;
      const { day, periodId } = parseCellKey(key);
      const original = roomById.get(cell.roomId);
      const busy = roomClash(semesterSchedules, groupId, day, periodId, cell.roomId);
      const alternative = busy && original ? freeAlternativeRoom(rooms, semesterSchedules, groupId, day, periodId, original) : undefined;
      if (busy && alternative) swapped += 1;
      additions[key] = {
        subjectId: cell.subjectId,
        roomId: alternative?.roomId ?? cell.roomId,
        note: alternative && original ? `Room ${original.roomNumber} is taken then, so Room ${alternative.roomNumber} was picked instead.` : undefined,
      };
    }
    const added = Object.keys(additions).length;
    setGrid((current) => ({ ...additions, ...current }));
    const sourceName = formatAcademicGroup(groups.find((g) => g.groupId === sourceGroupId) ?? group);
    setCopyNote(
      added
        ? `Copied ${added} class${added === 1 ? "" : "es"} from ${sourceName} into empty slots${
            swapped ? `; ${swapped} moved to a free room of the same kind (marked "check")` : ""
          }. Review, then save.`
        : Object.keys(source).length
          ? `Nothing copied: every slot ${sourceName} uses is already filled here.`
          : `${sourceName} has no classes this semester yet.`,
    );
  };

  const save = async () => {
    const roomless = Object.keys(grid).filter((k) => grid[k].roomId === NO_ROOM);
    if (roomless.length) {
      setProblems(
        roomless.map((k) => {
          const { day, periodId } = parseCellKey(k);
          return `${isoWeekdayName(day)} period ${periodId}: pick a room before saving.`;
        }),
      );
      return;
    }
    setSaving(true);
    setProblems([]);
    const failures: string[] = [];
    const offeringCache = new Map<number, CourseOffering>();
    for (const o of offerings) {
      if (o.semesterId === semester.semesterId && o.academicGroup.groupId === groupId) offeringCache.set(o.subjectId, o);
    }
    const offeringFor = async (subjectId: number) => {
      const cached = offeringCache.get(subjectId);
      if (cached) return cached;
      const created = await createCourseOffering({ semesterId: semester.semesterId, academicGroupId: groupId, subjectId });
      offeringCache.set(subjectId, created);
      return created;
    };
    const request = async (key: string, cell: GridCell) => {
      const { day, periodId } = parseCellKey(key);
      const period = periodById(periodId)!;
      const offering = await offeringFor(cell.subjectId);
      return { offeringId: offering.offeringId, roomId: cell.roomId, dayOfWeek: day, startTime: period.startTime, endTime: period.endTime };
    };
    const label = (key: string) => {
      const { day, periodId } = parseCellKey(key);
      return `${isoWeekdayName(day)} period ${periodId}`;
    };

    // Deletes first so a moved/replaced class doesn't clash with its old self.
    for (const id of diff.deletes) {
      try {
        await deleteSchedule(id);
      } catch (err) {
        failures.push(`Couldn't remove a class: ${errorText(err)}`);
      }
    }
    for (const { key, cell, scheduleId } of diff.updates) {
      try {
        await updateSchedule(scheduleId, await request(key, cell));
      } catch (err) {
        failures.push(`${label(key)}: ${errorText(err)}`);
      }
    }
    for (const { key, cell } of diff.creates) {
      try {
        await createSchedule(await request(key, cell));
      } catch (err) {
        failures.push(`${label(key)}: ${errorText(err)}`);
      }
    }
    setSaving(false);
    if (failures.length) {
      setProblems(failures);
      return;
    }
    onSaved(`Saved ${pending} change${pending === 1 ? "" : "s"} to ${formatAcademicGroup(group)}'s timetable.`);
  };

  return (
    <GridPanel
      selectors={selectors}
      actions={
        <>
          <span className="text-small text-muted">
            {Object.keys(grid).length} classes
            {pending > 0 && <> · <span className="font-medium text-brand-600">{pending} unsaved</span></>}
            {clashCount > 0 && <> · <span className="font-medium text-warning">{clashCount} room clash{clashCount === 1 ? "" : "es"}</span></>}
            {flaggedCount > 0 && <> · <span className="font-medium text-warning">{flaggedCount} to check</span></>}
          </span>
          {pending > 0 && (
            <Button size="sm" variant="ghost" iconLeft={<RotateCcw size={14} />} onClick={() => setGrid(original)} disabled={saving}>
              Discard
            </Button>
          )}
          <Button size="sm" iconLeft={<Save size={14} />} onClick={save} disabled={!pending || saving}>
            {saving ? "Saving…" : "Save timetable"}
          </Button>
        </>
      }
      tools={
        <>
          <span className="text-small font-medium text-muted">Fill faster</span>
          <label className="relative flex items-center">
            <Copy size={14} className="pointer-events-none absolute left-2.5 text-muted" />
            <select
              aria-label="Copy classes from another academic group"
              className="h-8 rounded-control border border-(--border-default) bg-gray-0 pr-2 pl-8 text-small text-heading"
              value=""
              onChange={(e) => e.target.value && copyFrom(Number(e.target.value))}
            >
              <option value="">Copy from another group…</option>
              {groups
                .filter((g) => g.groupId !== groupId)
                .map((g) => (
                  <option key={g.groupId} value={g.groupId}>
                    {formatAcademicGroup(g)}
                  </option>
                ))}
            </select>
          </label>
          {toolbarExtra}
          {flaggedCount > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="sm:ml-auto"
              onClick={() =>
                setGrid((current) =>
                  Object.fromEntries(Object.entries(current).map(([k, c]) => [k, { ...c, note: undefined }])),
                )
              }
            >
              Accept all checks
            </Button>
          )}
        </>
      }
    >
      {copyNote && (
        <Alert tone="info" onDismiss={() => setCopyNote(null)}>
          {copyNote}
        </Alert>
      )}

      {problems.length > 0 && (
        <Alert tone="error" title="Not saved yet" onDismiss={() => setProblems([])}>
          <ul className="list-disc pl-4">
            {problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="overflow-x-auto">
        <div
          className="grid min-w-[640px] gap-1.5"
          style={{ gridTemplateColumns: `72px repeat(${days.length}, minmax(0, 1fr))` }}
        >
          <div />
          {days.map((d) => (
            <div key={d} className="pb-1 text-center text-small font-medium text-muted">
              {isoWeekdayName(d)}
            </div>
          ))}
          {UIT_PERIODS.map((period) => (
            <PeriodRow key={period.id}>
              <div className="flex flex-col justify-center text-small text-muted">
                <span className="font-medium text-heading">P{period.id}</span>
                <span>{period.startTime}</span>
              </div>
              {days.map((day) => {
                const key = cellKey(day, period.id);
                const cell = grid[key];
                if (!cell) {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEditing(key)}
                      aria-label={`Add class on ${isoWeekdayName(day)} period ${period.id}`}
                      className="grid min-h-14 place-items-center rounded-control border border-dashed border-gray-200 text-icon-muted hover:border-brand-300 hover:bg-brand-50 hover:text-brand-500"
                    >
                      <Plus size={15} />
                    </button>
                  );
                }
                const subject = subjectById.get(cell.subjectId);
                const room = roomById.get(cell.roomId);
                const clash = clashOf(key, cell);
                const warn = clash || cell.note;
                const isNew = cell.scheduleId === undefined;
                const changed = diff.updates.some((u) => u.key === key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEditing(key)}
                    title={clash ? `Room also used by ${formatAcademicGroup(clash.academicGroup)} (${clash.subjectCode})` : cell.note}
                    className={cn(
                      "relative flex min-h-14 flex-col items-start justify-center rounded-control border px-2 py-1.5 text-left",
                      warn
                        ? "border-warning-border bg-warning-bg text-warning"
                        : "border-brand-200 bg-brand-50 text-brand-700 hover:border-brand-400",
                      (isNew || changed) && !warn && "border-dashed border-brand-400",
                    )}
                  >
                    <span className="w-full truncate text-small font-semibold">{subject?.subjectCode ?? "Unknown subject"}</span>
                    <span className="w-full truncate text-[11px] opacity-90">
                      {room ? `Room ${room.roomNumber}` : "Pick a room"}
                      {clash ? " · clash" : cell.note ? " · check" : ""}
                    </span>
                    {(isNew || changed) && (
                      <span aria-label="Unsaved" className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand-500" />
                    )}
                  </button>
                );
              })}
            </PeriodRow>
          ))}
        </div>
      </div>

      {otherTimes.length > 0 && (
        <p className="text-small text-muted">
          Also scheduled outside the official periods (edit these in the list view):{" "}
          {otherTimes.map((s) => `${s.subjectCode} ${isoWeekdayName(s.dayOfWeek)} ${formatScheduleRange(s)}`).join(" · ")}
        </p>
      )}

      {editing && (
        <CellEditor
          key={editing}
          cellKeyValue={editing}
          cell={grid[editing] ?? null}
          grid={grid}
          subjects={subjects}
          rooms={rooms}
          semesterSchedules={semesterSchedules}
          groupId={groupId}
          onApply={(cells) => {
            setGrid((current) => ({ ...current, ...cells }));
            setEditing(null);
          }}
          onRemove={() => {
            setCell(editing, null);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </GridPanel>
  );
}

/**
 * The week grid's frame: a header row (semester/group pickers on the left,
 * status and Save on the right), an optional row of fill tools, then the body.
 * Also used by the page as a placeholder before a group is chosen.
 */
export function GridPanel({
  selectors,
  actions,
  tools,
  children,
}: {
  selectors: React.ReactNode;
  actions?: React.ReactNode;
  tools?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-(--border-default) bg-gray-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-(--border-default) p-3">
        <div className="flex flex-wrap items-center gap-2 *:min-w-0">{selectors}</div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{actions}</div>}
      </div>
      {tools && (
        <div className="flex flex-wrap items-center gap-2 border-b border-(--border-default) bg-gray-50 px-3 py-2">
          {tools}
        </div>
      )}
      <div className="grid gap-4 p-3">{children}</div>
    </div>
  );
}

function PeriodRow({ children }: { children: React.ReactNode }) {
  return <div className="contents">{children}</div>;
}

function CellEditor({
  cellKeyValue,
  cell,
  grid,
  subjects,
  rooms,
  semesterSchedules,
  groupId,
  onApply,
  onRemove,
  onClose,
}: {
  cellKeyValue: string;
  cell: GridCell | null;
  grid: Grid;
  subjects: Subject[];
  rooms: Room[];
  semesterSchedules: Schedule[];
  groupId: number;
  onApply: (cells: Grid) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { day, periodId } = parseCellKey(cellKeyValue);
  const period = periodById(periodId)!;
  const nextPeriod = UIT_PERIODS[UIT_PERIODS.findIndex((p) => p.id === periodId) + 1];
  const nextKey = nextPeriod ? cellKey(day, nextPeriod.id) : null;
  const [subjectId, setSubjectId] = useState<number | null>(cell?.subjectId ?? null);
  const [roomId, setRoomId] = useState<number | null>(cell && cell.roomId !== NO_ROOM ? cell.roomId : null);
  const [alsoNext, setAlsoNext] = useState(false);

  // Smart default: the room this subject already uses elsewhere in the week.
  const pickSubject = (id: number) => {
    setSubjectId(id);
    if (roomId) return;
    const sameSubject =
      Object.values(grid).find((c) => c.subjectId === id && c.roomId !== NO_ROOM) ??
      semesterSchedules.find((s) => s.subjectId === id && s.academicGroup.groupId === groupId);
    if (sameSubject) setRoomId(sameSubject.roomId);
  };

  const subjectOptions: SearchOption[] = useMemo(
    () => subjects.map((s) => ({ value: s.subjectId, label: `${s.subjectCode} · ${s.subjectName}` })),
    [subjects],
  );
  const roomOptions: SearchOption[] = useMemo(
    () =>
      [...rooms]
        .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }))
        .map((r) => {
          const clash = roomClash(semesterSchedules, groupId, day, periodId, r.roomId);
          return {
            value: r.roomId,
            label:
              r.roomName && r.roomName !== `Room ${r.roomNumber}`
                ? `Room ${r.roomNumber} · ${r.roomName}`
                : `Room ${r.roomNumber}`,
            hint: clash ? `used by ${formatAcademicGroup(clash.academicGroup)}` : "free",
            hintTone: clash ? ("warning" as const) : ("success" as const),
          };
        }),
    [rooms, semesterSchedules, groupId, day, periodId],
  );

  const apply = () => {
    if (!subjectId || !roomId) return;
    const updated: GridCell = { subjectId, roomId, scheduleId: cell?.scheduleId };
    const cells: Grid = { [cellKeyValue]: updated };
    if (alsoNext && nextKey && !grid[nextKey]) cells[nextKey] = { subjectId, roomId };
    onApply(cells);
  };

  return (
    <Modal
      open
      title={`${isoWeekdayName(day)} · Period ${periodId}`}
      description={`${period.startTime}–${period.endTime}`}
      onClose={onClose}
      footer={
        <>
          {cell && (
            <Button variant="ghost" iconLeft={<Trash2 size={14} />} onClick={onRemove} className="mr-auto">
              Remove
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={!subjectId || !roomId}>
            {cell ? "Update" : "Add"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pb-2">
        {cell?.note && (
          <Alert tone="warning" title="Please check">
            {cell.note}
          </Alert>
        )}
        <Field label="Subject" required>
          <SearchSelect label="Subject" options={subjectOptions} value={subjectId} onChange={pickSubject} placeholder="Type a code or name" autoFocus={!cell} />
        </Field>
        <Field label="Room" required>
          <SearchSelect label="Room" options={roomOptions} value={roomId} onChange={setRoomId} placeholder="Type a room number" />
        </Field>
        {!cell && nextKey && !grid[nextKey] && (
          <label className="flex items-center gap-2 text-body text-ink">
            <input type="checkbox" checked={alsoNext} onChange={(e) => setAlsoNext(e.target.checked)} />
            Double period (also add Period {nextPeriod!.id}, {nextPeriod!.startTime})
          </label>
        )}
        {roomId && roomClash(semesterSchedules, groupId, day, periodId, roomId) && (
          <p className="flex items-center gap-1.5 text-small text-warning">
            <AlertTriangle size={14} /> Another group has a class in this room at this time.
          </p>
        )}
      </div>
    </Modal>
  );
}

function errorText(err: unknown): string {
  if (err instanceof ApiError && err.message) return err.message;
  return "the server rejected it";
}
