"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { getAcademicGroups, getRooms } from "@/lib/api/campus";
import {
  createCourseOffering,
  createSchedule,
  deleteSchedule,
  getCourseOfferings,
  getSchedules,
  createSubject,
  getSemesters,
  getSubjects,
  updateSchedule,
} from "@/lib/api/timetable";
import { ApiError } from "@/lib/api/client";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { formatScheduleRange, ISO_WEEKDAYS, isoWeekdayName, roomLabel, sortSchedules } from "@/lib/timetable";
import { UIT_PERIODS } from "@/lib/time";
import type { AcademicGroup } from "@/lib/api/me";
import type { Room } from "@/lib/types/campus";
import { roomDisplayName } from "@/lib/types/campus";
import type { CourseOffering, Schedule, Semester, Subject } from "@/lib/types/timetable";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Tabs } from "@/components/ui/tabs";
import { GridPanel, TimetableGrid } from "@/components/admin/timetable-grid";
import { TimetablePhotoImport } from "@/components/admin/timetable-photo-import";
import { gridFromSchedules, type Grid } from "@/lib/timetable-grid";
import { importToGrid } from "@/lib/timetable-import";
import type { TimetableImportResult } from "@/lib/types/timetable";

type ScheduleRow = Record<string, unknown> & {
  id: number;
  subject: string;
  group: string;
  room: string;
  day: string;
  time: string;
  schedule: Schedule;
};

type Draft = {
  semesterId: string;
  academicGroupId: string;
  subjectId: string;
  roomId: string;
  dayOfWeek: string;
  periodId: string;
  startTime: string;
  endTime: string;
};

const emptyDraft: Draft = {
  semesterId: "",
  academicGroupId: "",
  subjectId: "",
  roomId: "",
  dayOfWeek: "1",
  periodId: "1",
  startTime: "08:30",
  endTime: "09:30",
};

export default function SchedulesPage() {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [academicGroups, setAcademicGroups] = useState<AcademicGroup[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [offerings, setOfferings] = useState<CourseOffering[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [filters, setFilters] = useState({ semesterId: "", academicGroupId: "" });
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  // Every schedule in the selected semester (all groups): the grid needs it for
  // room-clash checks and "copy from another section".
  const [semesterSchedules, setSemesterSchedules] = useState<Schedule[] | null>(null);
  const [gridVersion, setGridVersion] = useState(0);
  // A photo import pre-fills the grid as unsaved changes (remounted via gridVersion).
  const [imported, setImported] = useState<Grid | null>(null);
  const [importReport, setImportReport] = useState<{
    lines: string[];
    missingSubjects: string[];
    result: TimetableImportResult;
  } | null>(null);
  const [addingSubjects, setAddingSubjects] = useState(false);

  const selectedFilters = {
    semesterId: filters.semesterId ? Number(filters.semesterId) : undefined,
    academicGroupId: filters.academicGroupId ? Number(filters.academicGroupId) : undefined,
  };

  const loadPageData = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      getSemesters(),
      getAcademicGroups(),
      getSubjects(),
      getRooms(),
      getCourseOfferings(),
      getSchedules(selectedFilters),
    ])
      .then(([semesterData, groupData, subjectData, roomData, offeringData, scheduleData]) => {
        setSemesters(semesterData);
        setAcademicGroups(groupData);
        setSubjects(subjectData);
        setRooms(roomData);
        setOfferings(offeringData);
        setSchedules([...scheduleData].sort(sortSchedules));
      })
      .catch((err) => {
        setSchedules([]);
        setError(scheduleErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getSemesters(), getAcademicGroups(), getSubjects(), getRooms(), getCourseOfferings()])
      .then(([semesterData, groupData, subjectData, roomData, offeringData]) => {
        if (!mounted) return;
        setSemesters(semesterData);
        setAcademicGroups(groupData);
        setSubjects(subjectData);
        setRooms(roomData);
        setOfferings(offeringData);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(scheduleErrorMessage(err));
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    getSchedules(selectedFilters)
      .then((scheduleData) => {
        if (!mounted) return;
        setSchedules([...scheduleData].sort(sortSchedules));
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setSchedules([]);
        setError(scheduleErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.semesterId, filters.academicGroupId]);

  useEffect(() => {
    if (!filters.semesterId) return;
    let mounted = true;
    getSchedules({ semesterId: Number(filters.semesterId) })
      .then((data) => mounted && setSemesterSchedules(data))
      .catch((err) => mounted && setError(scheduleErrorMessage(err)));
    return () => {
      mounted = false;
    };
  }, [filters.semesterId, gridVersion]);

  const gridSemester = semesters.find((item) => item.semesterId === Number(filters.semesterId));
  const gridGroup = academicGroups.find((item) => item.groupId === Number(filters.academicGroupId));

  const applyPhotoImport = (result: TimetableImportResult, subjectList: Subject[] = subjects) => {
    if (!gridGroup || !semesterSchedules) return;
    const existing = gridFromSchedules(semesterSchedules.filter((s) => s.academicGroup.groupId === gridGroup.groupId)).grid;
    const { grid, skipped, missingSubjects } = importToGrid(result, subjectList, rooms, existing);
    const found = Object.keys(grid).length;
    const missing = missingSubjects.length;
    setImported(grid);
    setGridVersion((v) => v + 1);
    setImportReport({
      result,
      missingSubjects,
      lines: [
        found
          ? `Read ${found} class${found === 1 ? "" : "es"}${result.groupLabel ? ` from the timetable for "${result.groupLabel}"` : ""}. They're in the grid as unsaved changes; anything amber needs a check. Nothing is saved until you click Save timetable.`
          : "No classes could be placed in the grid from that file.",
        ...(result.groupLabel ? [`Make sure "${result.groupLabel}" is ${formatAcademicGroup(gridGroup)}.`] : []),
        ...(missing
          ? [
              `${missing} subject${missing === 1 ? " isn't" : "s aren't"} in the subject list yet, so ${missing === 1 ? "its" : "their"} classes were left out: ${missingSubjects.join(", ")}.`,
            ]
          : []),
        // The reader's own note about unknown codes is covered by the line above.
        ...result.warnings.filter((w) => !(missing && /subject (list|codes?)/i.test(w))),
        ...skipped,
      ],
    });
  };

  /** Creates the subjects the photo used but the list lacks, then re-places the photo's classes. */
  const addMissingSubjects = async () => {
    if (!importReport) return;
    setAddingSubjects(true);
    try {
      for (const code of importReport.missingSubjects) {
        try {
          await createSubject({ subjectCode: code, subjectName: code });
        } catch (err) {
          // Already added (e.g. by someone else meanwhile): fine, it'll match below.
          if (!(err instanceof ApiError && err.status === 409)) throw err;
        }
      }
      const fresh = await getSubjects();
      setSubjects(fresh);
      applyPhotoImport(importReport.result, fresh);
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof ApiError && err.message ? `Couldn't add the subjects: ${err.message}` : "Couldn't add the subjects. Try again.",
      });
    } finally {
      setAddingSubjects(false);
    }
  };

  const afterGridSave = (message: string) => {
    setImported(null);
    setImportReport(null);
    setNotice({ tone: "success", text: message });
    // Refresh everything the grid and list read, then remount the grid on it.
    Promise.all([getCourseOfferings(), getSchedules(selectedFilters), getSchedules({ semesterId: Number(filters.semesterId) })])
      .then(([offeringData, scheduleData, semesterData]) => {
        setOfferings(offeringData);
        setSchedules([...scheduleData].sort(sortSchedules));
        setSemesterSchedules(semesterData);
        setGridVersion((v) => v + 1);
      })
      .catch((err) => setError(scheduleErrorMessage(err)));
  };

  const filteredOfferings = useMemo(
    () =>
      offerings.filter(
        (offering) =>
          (!filters.semesterId || offering.semesterId === Number(filters.semesterId)) &&
          (!filters.academicGroupId || offering.academicGroup.groupId === Number(filters.academicGroupId)),
      ),
    [filters, offerings],
  );

  const rows: ScheduleRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schedules
      .filter((schedule) =>
        !q ||
        `${schedule.subjectCode} ${schedule.subjectName} ${formatAcademicGroup(schedule.academicGroup)} ${schedule.roomNumber}`
          .toLowerCase()
          .includes(q),
      )
      .map((schedule) => ({
        id: schedule.scheduleId,
        subject: `${schedule.subjectCode} - ${schedule.subjectName}`,
        group: formatAcademicGroup(schedule.academicGroup),
        room: roomLabel(schedule),
        day: isoWeekdayName(schedule.dayOfWeek),
        time: formatScheduleRange(schedule),
        schedule,
      }));
  }, [schedules, query]);

  const startCreate = () => {
    setEditing(null);
    setDraft({
      ...emptyDraft,
      semesterId: filters.semesterId || semesters[0]?.semesterId.toString() || "",
      academicGroupId: filters.academicGroupId || academicGroups[0]?.groupId.toString() || "",
      subjectId: subjects[0]?.subjectId.toString() || "",
      roomId: rooms[0]?.roomId.toString() || "",
    });
    setOpen(true);
  };

  const startEdit = (schedule: Schedule) => {
    const period = UIT_PERIODS.find(
      (item) => item.startTime === schedule.startTime.slice(0, 5) && item.endTime === schedule.endTime.slice(0, 5),
    );
    setEditing(schedule);
    setDraft({
      semesterId: String(schedule.semesterId),
      academicGroupId: String(schedule.academicGroup.groupId),
      subjectId: String(schedule.subjectId),
      roomId: String(schedule.roomId),
      dayOfWeek: String(schedule.dayOfWeek),
      periodId: period?.id ?? "custom",
      startTime: schedule.startTime.slice(0, 5),
      endTime: schedule.endTime.slice(0, 5),
    });
    setOpen(true);
  };

  const updateDraft = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  const selectPeriod = (periodId: string) => {
    const period = UIT_PERIODS.find((item) => item.id === periodId);
    updateDraft({
      periodId,
      ...(period ? { startTime: period.startTime, endTime: period.endTime } : {}),
    });
  };

  const saveSchedule = async () => {
    const validation = validateDraft(draft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }

    setSaving(true);
    try {
      const offering = await ensureOffering(draft, offerings);
      const saved = editing
        ? await updateSchedule(editing.scheduleId, {
            offeringId: offering.offeringId,
            roomId: Number(draft.roomId),
            dayOfWeek: Number(draft.dayOfWeek),
            startTime: draft.startTime,
            endTime: draft.endTime,
          })
        : await createSchedule({
            offeringId: offering.offeringId,
            roomId: Number(draft.roomId),
            dayOfWeek: Number(draft.dayOfWeek),
            startTime: draft.startTime,
            endTime: draft.endTime,
          });
      setOfferings((current) =>
        current.some((item) => item.offeringId === offering.offeringId) ? current : [...current, offering],
      );
      setSchedules((current) => {
        const withoutSaved = current.filter((item) => item.scheduleId !== saved.scheduleId);
        return [...withoutSaved, saved].sort(sortSchedules);
      });
      setOpen(false);
      setEditing(null);
      setNotice({ tone: "success", text: editing ? "Schedule updated." : "Schedule created." });
    } catch (err) {
      setNotice({ tone: "error", text: scheduleErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const removeSchedule = (schedule: Schedule) => {
    if (!window.confirm(`Delete ${schedule.subjectCode} ${formatScheduleRange(schedule)}?`)) return;
    setDeletingId(schedule.scheduleId);
    deleteSchedule(schedule.scheduleId)
      .then(() => {
        setSchedules((current) => current.filter((item) => item.scheduleId !== schedule.scheduleId));
        setNotice({ tone: "info", text: "Schedule deleted." });
      })
      .catch((err) => setNotice({ tone: "error", text: scheduleErrorMessage(err) }))
      .finally(() => setDeletingId(null));
  };

  const selectClass = "h-9 rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading";
  const changeFilter = (field: "semesterId" | "academicGroupId", value: string) => {
    setImported(null);
    setImportReport(null);
    setFilters((current) => ({ ...current, [field]: value }));
  };
  const semesterSelect = (className: string) => (
    <select
      aria-label="Semester"
      className={cn(selectClass, className)}
      value={filters.semesterId}
      onChange={(event) => changeFilter("semesterId", event.target.value)}
    >
      <option value="">{view === "grid" ? "Choose a semester…" : "All semesters"}</option>
      {semesters.map((semester) => (
        <option key={semester.semesterId} value={semester.semesterId}>
          {semester.name}
        </option>
      ))}
    </select>
  );
  const groupSelect = (className: string) => (
    <select
      aria-label="Academic group"
      className={cn(selectClass, className)}
      value={filters.academicGroupId}
      onChange={(event) => changeFilter("academicGroupId", event.target.value)}
    >
      <option value="">{view === "grid" ? "Choose an academic group…" : "All academic groups"}</option>
      {academicGroups.map((group) => (
        <option key={group.groupId} value={group.groupId}>
          {formatAcademicGroup(group)}
        </option>
      ))}
    </select>
  );
  const gridSelectors = (
    <>
      {semesterSelect("w-full font-medium sm:w-48")}
      {groupSelect("w-full font-medium sm:w-56")}
    </>
  );

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Schedules"]}
        title="Schedules"
        description="Pick a semester and academic group, then click a slot to add or change a class."
        actions={
          view === "list" ? (
            <Button iconLeft={<Plus size={16} />} onClick={startCreate}>
              Add class
            </Button>
          ) : undefined
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadPageData}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <Tabs
        className="mb-4"
        activeId={view}
        onSelect={(id) => setView(id as "grid" | "list")}
        tabs={[
          { id: "grid", label: "Week grid" },
          { id: "list", label: "List" },
        ]}
      />

      {view === "list" && (
        <div className="mb-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_200px_200px] md:items-end">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Subject, group, or room"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
          <Field label="Semester">{semesterSelect("w-full")}</Field>
          <Field label="Academic group">{groupSelect("w-full")}</Field>
        </div>
      )}

      {view === "grid" && importReport && (
        <div className="mb-4">
          <Alert tone="info" title="Timetable photo read" onDismiss={() => setImportReport(null)}>
            <ul className="list-disc pl-4">
              {importReport.lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            {importReport.missingSubjects.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" iconLeft={<Plus size={14} />} onClick={addMissingSubjects} disabled={addingSubjects}>
                  {addingSubjects
                    ? "Adding subjects…"
                    : `Add ${importReport.missingSubjects.length} subject${importReport.missingSubjects.length === 1 ? "" : "s"} and place their classes`}
                </Button>
                <span className="text-small text-muted">
                  Named by their code for now. This re-applies the photo, replacing grid edits made since.
                </span>
              </div>
            )}
          </Alert>
        </div>
      )}

      {view === "grid" &&
        (gridSemester && gridGroup && semesterSchedules ? (
          <TimetableGrid
            key={`${gridSemester.semesterId}-${gridGroup.groupId}-${gridVersion}`}
            semester={gridSemester}
            group={gridGroup}
            groups={academicGroups}
            subjects={subjects}
            rooms={rooms}
            offerings={offerings}
            semesterSchedules={semesterSchedules}
            imported={imported}
            selectors={gridSelectors}
            toolbarExtra={
              <TimetablePhotoImport
                onRead={applyPhotoImport}
                onError={(text) => setNotice({ tone: "error", text })}
              />
            }
            onSaved={afterGridSave}
          />
        ) : (
          <GridPanel selectors={gridSelectors}>
            <p className="px-3 py-10 text-center text-body text-muted">
              {gridSemester && gridGroup ? "Loading the timetable…" : "Choose a semester and an academic group to edit their week."}
            </p>
          </GridPanel>
        ))}

      {view === "list" && (
      <Table<ScheduleRow>
        rows={rows}
        loading={loading}
        empty="No schedules found."
        columns={[
          { key: "subject", header: "Subject" },
          { key: "group", header: "Academic group" },
          { key: "room", header: "Room", nowrap: true },
          { key: "day", header: "Day", width: 120, nowrap: true },
          { key: "time", header: "Time", width: 140, nowrap: true },
          {
            key: "act",
            header: "",
            align: "right",
            width: 190,
            render: (row) => (
              <span className="inline-flex justify-end gap-2">
                <Button size="sm" variant="secondary" iconLeft={<Pencil size={14} />} onClick={() => startEdit(row.schedule)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  iconLeft={<Trash2 size={14} />}
                  disabled={deletingId === row.id}
                  onClick={() => removeSchedule(row.schedule)}
                >
                  Delete
                </Button>
              </span>
            ),
          },
        ]}
      />
      )}

      <Modal
        open={open}
        title={editing ? "Edit schedule" : "Add class"}
        description="Choose an existing or new semester/group/subject offering, then schedule it into a room."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={saveSchedule}>
              {editing ? "Save" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-2">
          <Field label="Semester" required>
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={draft.semesterId}
              onChange={(event) => updateDraft({ semesterId: event.target.value })}
            >
              <option value="">Choose semester</option>
              {semesters.map((semester) => (
                <option key={semester.semesterId} value={semester.semesterId}>
                  {semester.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Academic group" required>
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={draft.academicGroupId}
              onChange={(event) => updateDraft({ academicGroupId: event.target.value })}
            >
              <option value="">Choose academic group</option>
              {academicGroups.map((group) => (
                <option key={group.groupId} value={group.groupId}>
                  {formatAcademicGroup(group)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject" required>
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={draft.subjectId}
              onChange={(event) => updateDraft({ subjectId: event.target.value })}
            >
              <option value="">Choose subject</option>
              {subjects.map((subject) => (
                <option key={subject.subjectId} value={subject.subjectId}>
                  {subject.subjectCode} - {subject.subjectName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Room" required>
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={draft.roomId}
              onChange={(event) => updateDraft({ roomId: event.target.value })}
            >
              <option value="">Choose room</option>
              {rooms.map((room) => (
                <option key={room.roomId} value={room.roomId}>
                  {room.roomNumber} - {roomDisplayName(room)}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Day" required>
              <select
                className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
                value={draft.dayOfWeek}
                onChange={(event) => updateDraft({ dayOfWeek: event.target.value })}
              >
                {ISO_WEEKDAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Official period" required>
              <select
                className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
                value={draft.periodId}
                onChange={(event) => selectPeriod(event.target.value)}
              >
                {UIT_PERIODS.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.label}: {period.startTime}-{period.endTime}
                  </option>
                ))}
                <option value="custom">Custom time</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start time" required>
              <Input
                type="time"
                value={draft.startTime}
                onChange={(event) => updateDraft({ startTime: event.target.value, periodId: "custom" })}
              />
            </Field>
            <Field label="End time" required>
              <Input
                type="time"
                value={draft.endTime}
                onChange={(event) => updateDraft({ endTime: event.target.value, periodId: "custom" })}
              />
            </Field>
          </div>
          {filteredOfferings.length === 0 && (
            <Alert>
              No existing offering matches the selected filters. Saving will create the course offering first.
            </Alert>
          )}
        </div>
      </Modal>
    </div>
  );

  async function ensureOffering(input: Draft, currentOfferings: CourseOffering[]) {
    const semesterId = Number(input.semesterId);
    const academicGroupId = Number(input.academicGroupId);
    const subjectId = Number(input.subjectId);
    const existing = currentOfferings.find(
      (offering) =>
        offering.semesterId === semesterId &&
        offering.academicGroup.groupId === academicGroupId &&
        offering.subjectId === subjectId,
    );
    if (existing) return existing;
    return createCourseOffering({ semesterId, academicGroupId, subjectId });
  }
}

function validateDraft(input: Draft): string | null {
  if (!input.semesterId) return "Choose a semester.";
  if (!input.academicGroupId) return "Choose an academic group.";
  if (!input.subjectId) return "Choose a subject.";
  if (!input.roomId) return "Choose a room.";
  if (!input.dayOfWeek) return "Choose a day.";
  if (!input.startTime || !input.endTime) return "Choose start and end time.";
  if (input.endTime <= input.startTime) return "End time must be after start time.";
  return null;
}

function scheduleErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return error.message || "Check the schedule details and try again.";
    if (error.status === 401) return "Your session has expired. Please sign in again.";
    if (error.status === 403) return "You are not authorized to manage schedules.";
    if (error.status === 404) return error.message || "The selected schedule data could not be found.";
    if (error.status === 409) return error.message || "The schedule conflicts with existing timetable data.";
  }
  return "We could not complete the schedule request. Please try again.";
}
