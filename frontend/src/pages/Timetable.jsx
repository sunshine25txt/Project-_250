import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { saveOperation, useOperationAction, useOperationQuery } from '../api/operations';
import { Modal } from '../components/UI';
import { classLabel, Feedback, Field, inputClass, PageHeading, panelClass, primaryClass, RecordsTable, secondaryClass } from '../components/OperationsUI';

const days = [
  [6, 'Saturday'], [0, 'Sunday'], [1, 'Monday'], [2, 'Tuesday'],
  [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'],
];
const blank = { class_id: '', teacher_id: '', subject_id: '', room: '', weekday: 0, start: '', end: '' };
const toTime = (minute) => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
const toMinutes = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

export function Timetable() {
  const { isAdmin, isStudent, isTeacher } = useAuth();
  const [filters, setFilters] = useState({ academic_period_id: '', class_id: '', weekday: '', teacher_id: '', room: '' });
  const [draft, setDraft] = useState(null);
  const [archive, setArchive] = useState(null);
  const [revision, setRevision] = useState(0);
  const classes = useOperationQuery(isAdmin ? '/classes' : '', filters.academic_period_id ? { include_archived: true } : {});
  const periods = useOperationQuery('/academic/periods');
  const teachers = useOperationQuery(isAdmin ? '/users' : '', { role: 'teacher' });
  const subjects = useOperationQuery(draft?.class_id ? '/timetable/subjects' : '', { class_id: draft?.class_id });
  const schedule = useOperationQuery('/timetable', isAdmin ? filters : { academic_period_id: filters.academic_period_id }, revision);
  const classOptions = isAdmin ? classes.data?.filter((row) => !filters.academic_period_id || String(row.academic_period_id) === filters.academic_period_id)
    .map((row) => [row.id, classLabel(row)]) : [...new Map(schedule.data?.map((row) => [row.class_id, row.class_name]))];
  const entries = isAdmin ? schedule.data : schedule.data?.filter((row) => (
    (!filters.class_id || String(row.class_id) === filters.class_id)
    && (!filters.weekday || String(row.weekday) === filters.weekday)
  ));
  const action = useOperationAction(() => {
    setDraft(null);
    setArchive(null);
    setRevision((value) => value + 1);
  });

  function updateFilter(field, value) {
    setFilters((current) => ({
      ...current, [field]: value, ...(field === 'academic_period_id' ? { class_id: '' } : {}),
    }));
  }

  function editEntry(row) {
    setDraft({ ...row, start: toTime(row.start_minute), end: toTime(row.end_minute) });
  }

  function submit(event) {
    event.preventDefault();
    const body = {
      class_id: Number(draft.class_id), teacher_id: Number(draft.teacher_id), subject_id: Number(draft.subject_id),
      weekday: Number(draft.weekday), room: draft.room, start_minute: toMinutes(draft.start), end_minute: toMinutes(draft.end),
    };
    action.submit(() => saveOperation(draft.id ? 'put' : 'post', draft.id ? '/timetable/' + draft.id : '/timetable', body), 'Timetable entry saved.');
  }

  return <div className="space-y-5">
    <PageHeading title={isStudent || isTeacher ? 'My timetable' : 'School timetable'}>
      <div className="flex gap-2 print:hidden">
        <button className={secondaryClass} type="button" onClick={() => window.print()}>Print</button>
        {isAdmin && <button className={primaryClass} type="button" onClick={() => setDraft({ ...blank, class_id: filters.class_id })}>Add entry</button>}
      </div>
    </PageHeading>
    <div className={panelClass + ' grid gap-3 sm:grid-cols-3 xl:grid-cols-5 print:hidden'}>
      <Field label="Academic period"><select className={inputClass} value={filters.academic_period_id} onChange={(e) => updateFilter('academic_period_id', e.target.value)}>
        <option value="">Open periods</option>
        {periods.data?.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.starts_on}</option>)}
      </select></Field>
      <Field label="Class"><select className={inputClass} value={filters.class_id} onChange={(e) => updateFilter('class_id', e.target.value)}>
        <option value="">All visible classes</option>
        {classOptions?.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></Field>
      <Field label="Day"><select className={inputClass} value={filters.weekday} onChange={(e) => updateFilter('weekday', e.target.value)}>
        <option value="">All days</option>
        {days.map(([index, name]) => <option key={index} value={index}>{name}</option>)}
      </select></Field>
      {isAdmin && <>
        <Field label="Teacher"><select className={inputClass} value={filters.teacher_id} onChange={(e) => updateFilter('teacher_id', e.target.value)}>
          <option value="">All teachers</option>
          {teachers.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select></Field>
        <Field label="Room"><input className={inputClass} maxLength={50} value={filters.room} onChange={(e) => updateFilter('room', e.target.value)} /></Field>
      </>}
    </div>
    <Feedback error={schedule.error || periods.error || classes.error || teachers.error || (!draft && !archive && action.error)} success={action.success} loading={schedule.loading} />
    {entries && <RecordsTable columns={['Day', 'Time', 'Class', 'Subject', 'Teacher', 'Room', 'Academic period', ...(isAdmin ? ['Actions'] : [])]} hasRows={entries.length > 0} empty="No timetable entries match these filters.">
      {entries.map((row) => <tr key={row.id}>
        <td>{days.find(([index]) => index === row.weekday)?.[1]}</td><td className="whitespace-nowrap">{toTime(row.start_minute)}–{toTime(row.end_minute)}</td>
        <td>{row.class_name}</td><td>{row.subject_name}</td><td>{row.teacher_name}</td><td>{row.room}</td><td>{row.academic_period_name}</td>
        {isAdmin && <td className="print:hidden">{row.editable && <div className="flex gap-2">
          <button className={secondaryClass} type="button" onClick={() => editEntry(row)}>Edit</button>
          <button className={secondaryClass} type="button" onClick={() => setArchive(row)}>Archive</button>
        </div>}</td>}
      </tr>)}
    </RecordsTable>}
    {draft && <Modal isOpen onClose={() => !action.busy && setDraft(null)} title={draft.id ? 'Edit timetable entry' : 'Add timetable entry'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Class"><select required className={inputClass} value={draft.class_id} onChange={(e) => setDraft({ ...draft, class_id: e.target.value, subject_id: '' })}>
            <option value="">Choose class</option>
            {classes.data?.filter((row) => !row.archived_at && periods.data?.some((period) => period.id === row.academic_period_id && period.status !== 'closed')).map((row) => <option key={row.id} value={row.id}>{classLabel(row)}</option>)}
          </select></Field>
          <Field label="Subject"><select required className={inputClass} disabled={!draft.class_id || subjects.loading} value={draft.subject_id} onChange={(e) => setDraft({ ...draft, subject_id: e.target.value })}>
            <option value="">Choose assigned subject</option>
            {subjects.data?.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </select></Field>
          <Field label="Teacher"><select required className={inputClass} value={draft.teacher_id} onChange={(e) => setDraft({ ...draft, teacher_id: e.target.value })}>
            <option value="">Choose teacher</option>
            {teachers.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></Field>
          <Field label="Room"><input required className={inputClass} maxLength={50} value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} /></Field>
          <Field label="Day"><select className={inputClass} value={draft.weekday} onChange={(e) => setDraft({ ...draft, weekday: e.target.value })}>
            {days.map(([index, name]) => <option key={index} value={index}>{name}</option>)}
          </select></Field>
          <Field label="Start time"><input required className={inputClass} type="time" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} /></Field>
          <Field label="End time"><input required className={inputClass} type="time" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} /></Field>
        </div>
        <Feedback error={classes.error || subjects.error || action.error} loading={subjects.loading || classes.loading} />
        {draft.class_id && subjects.data?.length === 0 && <p className="text-sm text-slate-600">Assign a subject to this class in Class Management first.</p>}
        <button type="submit" className={primaryClass} disabled={action.busy || subjects.loading || !subjects.data?.length}>Save entry</button>
      </form>
    </Modal>}
    {archive && <Modal isOpen onClose={() => !action.busy && setArchive(null)} title="Archive timetable entry">
      <div className="space-y-3">
        <p className="text-sm text-slate-700">Remove {archive.subject_name} from the timetable for {archive.class_name}?</p>
        <Feedback error={action.error} />
        <button className={primaryClass} disabled={action.busy} onClick={() => action.submit(() => saveOperation('delete', '/timetable/' + archive.id), 'Timetable entry archived.')}>Archive entry</button>
      </div>
    </Modal>}
  </div>;
}

