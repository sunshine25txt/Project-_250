import React, { useEffect, useState } from 'react';
import { Modal } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { createClassApi, deleteClassApi, getClassDetailsApi, getClassesApi, getCurriculumCoursesApi, getSemestersApi, getUsersApi, removeStudentApi } from '../api';
import {
  createAcademicPeriod, createAcademicYear, getAcademicPeriods, getAcademicYears, getAuditEvents, getClassSubjects,
  loadPromotionCandidates, moveStudents, requestError, setClassSubjects, transitionAcademicPeriod, updateClass,
} from '../api/academic';

const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const primary = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50';
const initial = { name: '', section: '', room: '', schedule: '', teacher_id: '', academic_period_id: '', curriculum_level_id: '' };

export function Classes({ selection }) {
  const { isAdmin, isStudent } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('directory');
  const [editor, setEditor] = useState(null);
  const [confirmArchive, setConfirmArchive] = useState(null);
  const [editingRoster, setEditingRoster] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [periodFilter, setPeriodFilter] = useState('');

  async function load() {
    const [classes, teachers, levels, years, periods, courses] = await Promise.all([
      getClassesApi(isAdmin ? { include_archived: true } : {}), isAdmin ? getUsersApi('teacher') : [],
      isAdmin ? getSemestersApi() : [], isAdmin ? getAcademicYears() : [], isAdmin ? getAcademicPeriods() : [],
      isStudent ? getCurriculumCoursesApi() : [],
    ]);
    setData({ classes, teachers, levels, years, periods, courses });
  }

  useEffect(() => {
    load().catch((err) => setError(requestError(err, 'Unable to load classes.')));
  }, [isAdmin, isStudent]);

  useEffect(() => {
    if (selection?.kind === 'class') {
      setTab('directory');
      setPeriodFilter('');
    }
  }, [selection]);

  async function archiveClass() {
    setError('');
    setArchiveBusy(true);
    try {
      await deleteClassApi(confirmArchive.id);
      setConfirmArchive(null);
      await load();
    } catch (err) {
      setError(requestError(err, 'Unable to archive the class.'));
    } finally {
      setArchiveBusy(false);
    }
  }

  const refresh = () => load().catch((err) => setError(requestError(err, 'Unable to refresh classes.')));
  const rows = data?.classes.filter((item) => !periodFilter || String(item.academic_period_id || 'legacy') === periodFilter) ?? [];

  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold text-slate-900">{isAdmin ? 'Class management' : 'My classes'}</h2>
      {isAdmin && tab === 'directory' && <button className={primary} onClick={() => setEditor({ ...initial })}>Add class</button>}
    </header>
    {isAdmin && <nav className="flex flex-wrap gap-2" aria-label="Class management sections">
      {[['directory', 'Classes'], ['calendar', 'Academic calendar'], ['promotion', 'Bulk enrollment and promotion'], ['audit', 'Audit history']].map(([key, label]) =>
        <button key={key} className={tab === key ? primary : secondary} aria-pressed={tab === key} onClick={() => { setError(''); setTab(key); }}>{label}</button>
      )}
    </nav>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!data && !error && <p role="status" className="text-sm text-slate-500">Loading classes…</p>}
    {data && tab === 'calendar' && <AcademicCalendar data={data} onSaved={refresh} />}
    {data && tab === 'promotion' && <BulkEnrollment data={data} onSaved={refresh} />}
    {data && tab === 'audit' && <AuditHistory />}
    {data && tab === 'directory' && <>
      {isAdmin && <select aria-label="Filter by semester" className={field + ' max-w-xs'} value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)}>
        <option value="">All semesters</option><option value="legacy">Legacy classes</option>
        {data.periods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
      </select>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600"><tr>
            <th className="p-3">Class</th><th className="p-3">Teacher</th><th className="p-3">Room and schedule</th>
            {!isStudent && <th className="p-3">Actions</th>}
          </tr></thead>
          <tbody>{rows.map((item) => <tr key={item.id} className={'border-b last:border-0 ' + (selection?.kind === 'class' && selection.id === item.id ? 'bg-brand-50' : '')}>
            <td className="p-3 font-medium">{item.name} · {item.section}
              {item.archived_at && <span className="ml-2 text-xs text-slate-500">Archived</span>}
              {isAdmin && <span className="block text-xs font-normal text-slate-500">{data.periods.find((period) => period.id === item.academic_period_id)?.name || 'Legacy class'}</span>}
            </td>
            <td className="p-3">{item.teacher_name || 'Unassigned'}</td>
            <td className="p-3">{[item.room, item.schedule].filter(Boolean).join(' · ') || '—'}</td>
            {!isStudent && <td className="space-x-3 whitespace-nowrap p-3">
              <button className="text-brand-700" onClick={() => setEditingRoster(item)}>Roster and subjects</button>
              {isAdmin && !item.archived_at && <>
                <button className="text-brand-700" onClick={() => setEditor(item)}>Edit</button>
                <button className="text-red-700" onClick={() => setConfirmArchive(item)}>Archive</button>
              </>}
            </td>}
          </tr>)}
          {!rows.length && <tr><td className="p-6 text-slate-500" colSpan={isStudent ? 3 : 4}>No classes for this view.</td></tr>}</tbody>
        </table>
      </div>
      {isStudent && <div className="rounded-xl border bg-white p-4">
        <h3 className="mb-3 font-semibold">My subjects</h3>
        {data.courses.length ? <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {data.courses.map((item) => <li key={item.id}>{item.title} <span className="text-slate-500">· {item.course_code}</span></li>)}
        </ul> : <p className="text-sm text-slate-500">No subjects have been assigned to your enrollment.</p>}
      </div>}
    </>}
    {editor && <ClassEditor item={editor} data={data} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); refresh(); }} />}
    {editingRoster && <ClassRoster item={editingRoster} allowEdit={isAdmin && !editingRoster.archived_at} onClose={() => { setEditingRoster(null); refresh(); }} />}
    <Modal isOpen={Boolean(confirmArchive)} title="Archive class" onClose={() => { if (!archiveBusy) setConfirmArchive(null); }}>
      <p className="mb-4 text-sm">{confirmArchive?.name} · {confirmArchive?.section} will close to new enrollment. Existing academic records will be retained.</p>
      {error && <p role="alert" className="mb-2 text-sm text-red-700">{error}</p>}
      <button className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={archiveBusy} onClick={archiveClass}>Archive class</button>
    </Modal>
  </section>;
}

function ClassEditor({ item, data, onClose, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const periods = data.periods.filter((period) => period.status !== 'closed');
  async function save(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    for (const key of ['teacher_id', 'academic_period_id', 'curriculum_level_id']) values[key] = Number(values[key]) || null;
    try {
      if (item.id) await updateClass(item.id, values);
      else await createClassApi(values);
      onSaved();
    } catch (err) {
      setError(requestError(err, 'Unable to save the class.'));
      setBusy(false);
    }
  }
  return <Modal isOpen title={item.id ? 'Edit class' : 'Add class'} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={save} className="grid gap-3">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!item.id && !periods.length && <p className="text-sm text-slate-600">Add a semester in the academic calendar before creating classes.</p>}
      {!item.id && <>
        <label className="text-sm">Semester<select name="academic_period_id" className={field} required defaultValue="">
          <option value="">Select semester</option>{periods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
        </select></label>
        <label className="text-sm">Curriculum level<select name="curriculum_level_id" className={field} required defaultValue="">
          <option value="">Select level</option>{data.levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
        </select></label>
      </>}
      {[['name', 'Class name', 100], ['section', 'Section', 50], ['room', 'Room', 50], ['schedule', 'Schedule note', 100]].map(([name, label, max]) =>
        <label key={name} className="text-sm">{label}<input className={field} name={name} required={name === 'name' || name === 'section'} maxLength={max} defaultValue={item[name]} /></label>
      )}
      <label className="text-sm">Assigned teacher<select name="teacher_id" className={field} defaultValue={item.teacher_id || ''}>
        <option value="">Unassigned</option>{data.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
      </select></label>
      <button className={primary} disabled={busy || (!item.id && !periods.length)}>{busy ? 'Saving…' : 'Save class'}</button>
    </form>
  </Modal>;
}

function ClassRoster({ item, allowEdit, onClose }) {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(null);
  const subjectEdit = allowEdit && item.curriculum_level_id;

  async function load(signal) {
    const [details, assigned, choices] = await Promise.all([
      getClassDetailsApi(item.id), getClassSubjects(item.id, signal), subjectEdit ? getCurriculumCoursesApi(item.curriculum_level_id) : [],
    ]);
    if (!signal?.aborted) {
      setData({ details, assigned, choices });
      setSelected(assigned.map((subject) => subject.id));
    }
  }
  useEffect(() => {
    const ctl = new AbortController();
    load(ctl.signal).catch((err) => { if (!ctl.signal.aborted) setError(requestError(err, 'Unable to load this class.')); });
    return () => ctl.abort();
  }, [item.id]);

  async function submit(action, message, fallback) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await action();
      await load();
      setNotice(message);
      setEnding(null);
    } catch (err) {
      setError(requestError(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  return <Modal isOpen title={`${item.name} · ${item.section}`} onClose={() => { if (!busy) onClose(); }} maxWidth="max-w-2xl">
    {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="mb-3 text-sm text-green-700">{notice}</p>}
    {!data && !error && <p role="status">Loading class roster and subjects…</p>}
    {data && <div className="space-y-5 text-sm">
      <section>
        <h4 className="mb-2 font-semibold">Roster</h4>
        {data.details.students.length ? <ul className="divide-y">{data.details.students.map((student) =>
          <li key={student.id} className="flex items-center justify-between gap-2 py-2">
            <span>{student.name}{student.roll_number && ` · Roll ${student.roll_number}`}</span>
            {allowEdit && (ending === student.id ? <span className="space-x-2">
              <button disabled={busy} onClick={() => setEnding(null)}>Cancel</button>
              <button className="text-red-700" disabled={busy} onClick={() => submit(() => removeStudentApi(item.id, student.id), 'Enrollment ends tomorrow.', 'Unable to end enrollment.')}>Confirm end</button>
            </span> : <button className="text-red-700" disabled={busy} onClick={() => setEnding(student.id)}>End enrollment</button>)}
          </li>
        )}</ul> : <p className="text-slate-500">No students enrolled.</p>}
      </section>
      <section>
        <h4 className="mb-2 font-semibold">Subjects</h4>
        {subjectEdit ? <>
          {data.choices.length ? <div className="grid gap-2 sm:grid-cols-2">{data.choices.map((subject) =>
            <label key={subject.id} className="flex items-center gap-2"><input type="checkbox" checked={selected.includes(subject.id)} onChange={(event) =>
              setSelected((previous) => event.target.checked ? [...previous, subject.id] : previous.filter((id) => id !== subject.id))
            } />{subject.title}</label>
          )}</div> : <p className="text-slate-500">Add subjects to this level in Curriculum.</p>}
          {data.choices.length > 0 && <button className={primary + ' mt-3'} disabled={busy} onClick={() => submit(() => setClassSubjects(item.id, selected), 'Class subjects saved.', 'Unable to save class subjects.')}>Save subjects</button>}
        </> : data.assigned.length ? <ul className="space-y-1">{data.assigned.map((subject) => <li key={subject.id}>{subject.title}</li>)}</ul> :
          <p className="text-slate-500">No subjects assigned.</p>}
      </section>
    </div>}
  </Modal>;
}

function AcademicCalendar({ data, onSaved }) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [transition, setTransition] = useState(null);

  async function submit(action, success, form) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      form?.reset();
      setTransition(null);
      setNotice(success);
      await onSaved();
    } catch (err) {
      setError(requestError(err, 'Unable to update the academic calendar.'));
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-4">
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
    <div className="grid gap-4 md:grid-cols-2">
      <form className="space-y-3 rounded-xl border bg-white p-4" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        submit(() => createAcademicYear(values), 'Academic year added.', form);
      }}>
        <h3 className="font-semibold">Add academic year</h3>
        <label className="block text-sm">Year name<input name="name" className={field} required maxLength={80} /></label>
        <DateFields />
        <button className={primary} disabled={busy}>Add year</button>
      </form>
      <form className="space-y-3 rounded-xl border bg-white p-4" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        values.academic_year_id = Number(values.academic_year_id);
        values.term_no = Number(values.term_no);
        submit(() => createAcademicPeriod(values), 'Semester added.', form);
      }}>
        <h3 className="font-semibold">Add semester</h3>
        <label className="block text-sm">Academic year<select name="academic_year_id" className={field} required defaultValue="">
          <option value="">Select year</option>{data.years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
        </select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">Semester name<input name="name" className={field} required maxLength={80} /></label>
          <label className="text-sm">Semester number<input name="term_no" type="number" min="1" max="4" className={field} required /></label>
        </div>
        <DateFields />
        <button className={primary} disabled={busy || !data.years.length}>Add semester</button>
      </form>
    </div>
    <section className="rounded-xl border bg-white p-4">
      <h3 className="mb-3 font-semibold">Academic calendar</h3>
      {!data.years.length && <p className="text-sm text-slate-500">No academic years configured.</p>}
      {data.years.map((year) => <div key={year.id} className="border-t py-3">
        <p className="font-medium">{year.name} <span className="text-sm font-normal text-slate-500">{year.starts_on} to {year.ends_on}</span></p>
        {!data.periods.some((period) => period.academic_year_id === year.id) && <p className="mt-1 text-sm text-slate-500">No semesters configured.</p>}
        <ul className="mt-2 space-y-2">{data.periods.filter((period) => period.academic_year_id === year.id).map((period) => <li key={period.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{period.name} · {period.starts_on} to {period.ends_on} · <span className="capitalize">{period.status}</span></span>
          {period.status !== 'closed' && (transition?.id === period.id ? <span className="space-x-2">
            <button className={secondary} disabled={busy} onClick={() => setTransition(null)}>Cancel</button>
            <button className={primary} disabled={busy} onClick={() => submit(() => transitionAcademicPeriod(period.id, transition.status), 'Semester status updated.')}>Confirm {transition.status === 'active' ? 'activation' : 'closure'}</button>
          </span> : <button className={secondary} disabled={busy} onClick={() => setTransition({ id: period.id, status: period.status === 'planned' ? 'active' : 'closed' })}>{period.status === 'planned' ? 'Activate' : 'Close'}</button>)}
        </li>)}</ul>
      </div>)}
    </section>
  </div>;
}

function DateFields() {
  return <div className="grid grid-cols-2 gap-2">
    <label className="text-sm">Start date<input name="starts_on" type="date" className={field} required /></label>
    <label className="text-sm">End date<input name="ends_on" type="date" className={field} required /></label>
  </div>;
}

function BulkEnrollment({ data, onSaved }) {
  const [students, setStudents] = useState(null);
  const [selected, setSelected] = useState([]);
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const key = `${source}/${revision}`;
  useEffect(() => {
    const ctl = new AbortController();
    const query = source && source !== 'unassigned' ? loadPromotionCandidates(source, ctl.signal) : getUsersApi('student');
    query.then((rows) => { if (!ctl.signal.aborted) setStudents({ key, rows }); }).catch((err) => {
      if (!ctl.signal.aborted) setError(requestError(err, 'Unable to load students.'));
    });
    return () => ctl.abort();
  }, [source, key]);
  const targets = data.classes.filter((item) => !item.archived_at && data.periods.some((period) => period.id === item.academic_period_id && period.status !== 'closed'));
  const ready = students?.key === key;
  const visible = ready ? students.rows.filter((student) => source !== 'unassigned' || !student.class_id) : [];

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await moveStudents({ class_id: Number(form.get('class_id')), student_ids: selected, effective_on: form.get('effective_on') });
      setNotice(`Enrollment saved for ${selected.length} student${selected.length === 1 ? '' : 's'}.`);
      setSelected([]);
      setRevision((previous) => previous + 1);
      await onSaved();
    } catch (err) {
      setError(requestError(err, 'Unable to move students.'));
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} className="space-y-4 rounded-xl border bg-white p-4">
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
    <div className="grid gap-3 md:grid-cols-3">
      <label className="text-sm">Source class<select className={field} disabled={busy} value={source} onChange={(event) => {
        setSource(event.target.value);
        setSelected([]);
        setError('');
        setRevision((previous) => previous + 1);
      }}>
        <option value="">All students</option><option value="unassigned">Unassigned students</option>
        {data.classes.map((item) => <option value={item.id} key={item.id}>
          {item.name} · {item.section} · {data.periods.find((period) => period.id === item.academic_period_id)?.name || 'Legacy class'}
        </option>)}
      </select></label>
      <label className="text-sm">Destination class<select className={field} name="class_id" required defaultValue="">
        <option value="">Select destination</option>
        {targets.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.section} · {data.periods.find((period) => period.id === item.academic_period_id)?.name}</option>)}
      </select></label>
      <label className="text-sm">Effective date (optional)<input className={field} name="effective_on" type="date" /></label>
    </div>
    {!ready && !error && <p role="status" className="text-sm text-slate-500">Loading students…</p>}
    {ready && !visible.length && <p className="text-sm text-slate-500">No students match the source class.</p>}
    {visible.length > 0 && <>
      <div className="flex justify-between text-sm">
        <button type="button" className="text-brand-700" onClick={() => setSelected(selected.length ? [] : visible.slice(0, 500).map((student) => student.id))}>
          {selected.length ? 'Clear selection' : 'Select up to 500 students'}
        </button><span>{selected.length} selected</span>
      </div>
      <div className="grid max-h-64 gap-2 overflow-auto border p-3 sm:grid-cols-2">
        {visible.map((student) => <label className="flex items-center gap-2 text-sm" key={student.id}>
          <input type="checkbox" checked={selected.includes(student.id)} disabled={busy || (selected.length >= 500 && !selected.includes(student.id))} onChange={(event) =>
            setSelected((items) => event.target.checked ? [...items, student.id] : items.filter((id) => id !== student.id))
          } />{student.name}
        </label>)}
      </div>
    </>}
    <button className={primary} disabled={busy || !selected.length || !targets.length}>{busy ? 'Saving…' : 'Confirm enrollment changes'}</button>
  </form>;
}

function AuditHistory() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  async function load(before) {
    setError('');
    setLoading(true);
    try {
      const page = await getAuditEvents(before);
      setRows((previous) => before ? [...previous, ...page] : page);
      setHasMore(page.length === 100);
    } catch (err) {
      setError(requestError(err, 'Unable to load audit history.'));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  if (!rows && error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!rows) return <p role="status" className="text-sm text-slate-500">Loading audit history…</p>;
  if (!rows.length) return <p className="text-sm text-slate-500">No administrative actions recorded.</p>;
  return <div className="overflow-x-auto rounded-xl border bg-white">
    <table className="w-full text-left text-sm">
      <thead className="border-b bg-slate-50"><tr><th className="p-3">Time</th><th className="p-3">Performed by</th><th className="p-3">Action</th><th className="p-3">Record</th></tr></thead>
      <tbody>{rows.map((event) => <tr key={event.id} className="border-b last:border-0">
        <td className="p-3">{new Date(event.created_at).toLocaleString()}</td><td className="p-3">{event.actor_name}</td>
        <td className="p-3">{event.action.replaceAll('_', ' ')}</td><td className="p-3">{event.entity_type.replaceAll('_', ' ')} #{event.entity_id}</td>
      </tr>)}</tbody>
    </table>
    {error && <p role="alert" className="p-3 text-sm text-red-700">{error}</p>}
    {hasMore && <div className="border-t p-3">
      <button className={secondary} disabled={loading} onClick={() => load(rows.at(-1).id)}>{loading ? 'Loading…' : 'Older events'}</button>
    </div>}
  </div>;
}
