import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/UI';
import { createUserApi, deleteUserApi, getClassesApi, getGradesApi, getStudentAttendanceApi, getUsersApi, updateUserApi } from '../api';
import { academicGroups, getAcademicPeriods, getClassSubjects, getStudentEnrollments, localDate, requestError } from '../api/academic';

const input = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const primary = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
const initial = {
  name: '', email: '', phone: '', password: '', date_of_birth: '', gender: '', father_name: '',
  mother_name: '', guardian_phone: '', address: '', class_id: '', academic_group: 'General',
  roll_number: '', optional_subject: '',
};

const fields = [
  ['name', 'Full name', 'text', true],
  ['email', 'Email address', 'email', true],
  ['phone', 'Student phone', 'tel'],
  ['date_of_birth', 'Date of birth', 'date'],
  ['gender', 'Gender'],
  ['father_name', 'Father’s name'],
  ['mother_name', 'Mother’s name'],
  ['guardian_phone', 'Guardian phone', 'tel'],
  ['address', 'Home address'],
];

export function Students({ selection }) {
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [details, setDetails] = useState(null);
  const [archive, setArchive] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [students, classes, periods] = await Promise.all([
      getUsersApi('student', isAdmin ? { include_archived: true } : {}), isAdmin ? getClassesApi() : [], isAdmin ? getAcademicPeriods() : [],
    ]);
    const active = new Set(periods.filter((period) => period.status === 'active').map((period) => period.id));
    setData({ students, classes: classes.filter((item) => active.has(item.academic_period_id)) });
  }

  useEffect(() => {
    load().catch((err) => setError(requestError(err, 'Unable to load the student directory.')));
  }, [isAdmin]);

  useEffect(() => {
    if (selection?.kind === 'student') {
      setSearch('');
      setClassFilter('');
    }
  }, [selection]);

  function openEditor(student) {
    if (!student) {
      setDialog({ form: { ...initial } });
      return;
    }
    setDialog({
      id: student.id, student,
      form: Object.fromEntries(Object.keys(initial).map((key) => [key, student[key] ?? initial[key]])),
    });
  }

  async function archiveStudent() {
    setBusy(true);
    setError('');
    try {
      await deleteUserApi(archive.id);
      setArchive(null);
      await load();
    } catch (err) {
      setError(requestError(err, 'Unable to archive this student.'));
    } finally {
      setBusy(false);
    }
  }

  const query = search.trim().toLowerCase();
  const rows = (data?.students ?? []).filter((student) =>
    Boolean(student.archived_at) === showArchived &&
    (!classFilter || String(student.class_id) === classFilter) &&
    [student.name, student.email, student.roll_number].some((value) => value?.toLowerCase().includes(query))
  );

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-slate-900">Students</h2>
        {isAdmin && <button className={primary} onClick={() => openEditor()}>Add student</button>}
      </header>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
        <input aria-label="Search students" className={input} placeholder="Search by name, email or roll number" value={search} onChange={(event) => setSearch(event.target.value)} />
        {isAdmin && <select aria-label="Filter by class" className={input} value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
          <option value="">All classes</option>
          {data?.classes.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.section}</option>)}
        </select>}
        {isAdmin && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showArchived} onChange={(event) => { setShowArchived(event.target.checked); setClassFilter(''); }} /> Show archived students
        </label>}
      </div>
      {!data && !error && <p role="status" className="text-sm text-slate-500">Loading students…</p>}
      {data && <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600"><tr>
            <th className="p-3">Student</th>
            {isAdmin && <><th className="p-3">Class</th><th className="p-3">Roll</th><th className="p-3">Actions</th></>}
          </tr></thead>
          <tbody>
            {rows.map((student) => <tr key={student.id} className={'border-b last:border-0 ' + (selection?.kind === 'student' && selection.id === student.id ? 'bg-brand-50' : '')}>
              <td className="p-3 font-medium">{student.name}{isAdmin && <span className="block text-xs font-normal text-slate-500">{student.email}</span>}</td>
              {isAdmin && <>
                <td className="p-3">{student.semester_name || 'Unassigned'}</td>
                <td className="p-3">{student.roll_number || '—'}</td>
                <td className="space-x-3 whitespace-nowrap p-3">
                  <button className="text-brand-700" onClick={() => setDetails(student)}>History</button>
                  {!student.archived_at && <>
                    <button className="text-brand-700" onClick={() => openEditor(student)}>Edit</button>
                    <button className="text-red-700" onClick={() => setArchive(student)}>Archive</button>
                  </>}
                </td>
              </>}
            </tr>)}
            {!rows.length && <tr><td className="p-6 text-slate-500" colSpan={isAdmin ? 4 : 1}>No students match the current view.</td></tr>}
          </tbody>
        </table>
      </div>}
      {dialog && <StudentEditor dialog={dialog} classes={data?.classes ?? []} onClose={() => setDialog(null)} onSaved={() => {
        setDialog(null);
        load().catch((err) => setError(requestError(err, 'Unable to refresh the student directory.')));
      }} />}
      {details && <StudentHistory student={details} onClose={() => setDetails(null)} />}
      <Modal isOpen={Boolean(archive)} title="Archive student" onClose={() => { if (!busy) setArchive(null); }}>
        <p className="mb-4 text-sm text-slate-700">{archive?.name} will lose account access. Enrollment, attendance, marks and invoice history will be retained.</p>
        {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
        <button className={secondary} onClick={() => setArchive(null)} disabled={busy}>Cancel</button>
        <button className="ml-3 rounded-lg bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-50" onClick={archiveStudent} disabled={busy}>{busy ? 'Archiving…' : 'Archive student'}</button>
      </Modal>
    </section>
  );
}

function StudentEditor({ dialog, classes, onClose, onSaved }) {
  const [form, setForm] = useState(dialog.form);
  const [subjectList, setSubjectList] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (!form.class_id) return;
    const ctl = new AbortController();
    getClassSubjects(form.class_id, ctl.signal).then((rows) => setSubjectList({ id: form.class_id, rows }))
      .catch((err) => { if (!ctl.signal.aborted) setError(requestError(err, 'Unable to load optional subjects.')); });
    return () => ctl.abort();
  }, [form.class_id]);

  const subjects = subjectList?.id === form.class_id ? subjectList.rows.filter((subject) =>
    subject.is_option && ['General', form.academic_group].includes(subject.academic_group)
  ) : [];
  const hasStoredSubject = form.optional_subject && !subjects.some((item) =>
    [item.course_code, item.title].includes(form.optional_subject)
  );
  const klass = classes.find((item) => String(item.id) === String(form.class_id));

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (!dialog.id) {
        await createUserApi({ ...form, class_id: Number(form.class_id), role: 'student', section: klass?.section });
      } else {
        const changed = Object.fromEntries(Object.entries(form).filter(([key, value]) =>
          key !== 'password' && key !== 'class_id' && value !== dialog.form[key]
        ));
        if (String(form.class_id) !== String(dialog.form.class_id)) changed.class_id = Number(form.class_id);
        if (Object.keys(changed).length) await updateUserApi(dialog.id, changed);
      }
      onSaved();
    } catch (err) {
      setError(requestError(err, 'Unable to save the student.'));
      setSaving(false);
    }
  }

  return <Modal isOpen onClose={() => { if (!saving) onClose(); }} title={dialog.id ? 'Edit student' : 'Add student'} maxWidth="max-w-2xl">
    <form className="space-y-4" onSubmit={save}>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([key, label, type = 'text', required]) => <label className="space-y-1 text-sm" key={key}>
          <span>{label}</span><input className={input} required={required} max={type === 'date' ? localDate() : undefined} type={type} value={form[key]} onChange={(event) => set(key, event.target.value)} />
        </label>)}
        {!dialog.id && <label className="space-y-1 text-sm"><span>Initial password (at least 12 characters)</span>
          <input className={input} type="password" minLength={12} required autoComplete="new-password" value={form.password} onChange={(event) => set('password', event.target.value)} />
        </label>}
        <label className="space-y-1 text-sm"><span>Class and section</span>
          <select className={input} required={!dialog.id} value={form.class_id} onChange={(event) =>
            setForm((prev) => ({ ...prev, class_id: event.target.value, optional_subject: '' }))
          }>
            {!form.class_id && <option value="">Select a class</option>}
            {form.class_id && !klass && <option value={form.class_id}>Current class</option>}
            {classes.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.section}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm"><span>Group</span>
          <select className={input} value={form.academic_group} onChange={(event) =>
            setForm((prev) => ({ ...prev, academic_group: event.target.value, optional_subject: '' }))
          }>
            {form.academic_group && !academicGroups.includes(form.academic_group) && <option>{form.academic_group}</option>}
            {academicGroups.map((group) => <option key={group}>{group}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm"><span>Roll number</span>
          <input className={input} value={form.roll_number} maxLength={30} onChange={(event) => set('roll_number', event.target.value)} />
        </label>
        <label className="space-y-1 text-sm"><span>Optional subject</span>
          <select className={input} value={form.optional_subject} onChange={(event) => set('optional_subject', event.target.value)}>
            <option value="">None</option>
            {hasStoredSubject && <option>{form.optional_subject}</option>}
            {subjects.map((item) => <option key={item.id} value={form.optional_subject === item.title ? item.title : item.course_code}>{item.title}</option>)}
          </select>
        </label>
      </div>
      {!classes.length && !dialog.id && <p className="text-sm text-slate-600">Create a class in the active semester before adding students.</p>}
      <button className={primary} disabled={saving || !dialog.id && !classes.length}>{saving ? 'Saving…' : 'Save student'}</button>
    </form>
  </Modal>;
}

function StudentHistory({ student, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const ctl = new AbortController();
    Promise.all([getStudentEnrollments(student.id, ctl.signal), getStudentAttendanceApi(student.id), getGradesApi({ student_id: student.id })])
      .then(([enrollments, attendance, grades]) => { if (!ctl.signal.aborted) setData({ enrollments, attendance, grades }); })
      .catch((err) => { if (!ctl.signal.aborted) setError(requestError(err, 'Unable to load student history.')); });
    return () => ctl.abort();
  }, [student.id]);
  return <Modal isOpen title={student.name} onClose={onClose} maxWidth="max-w-2xl">
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!data && !error && <p role="status">Loading student history…</p>}
    {data && <div className="space-y-4 text-sm">
      <section>
        <h4 className="mb-2 font-semibold">Enrollments</h4>
        {data.enrollments.length ? <ul className="space-y-2">{data.enrollments.map((row) => <li key={row.id}>
          {row.class_name}{row.period && ` · ${row.period}`} · {row.starts_on}{row.ends_on ? ` through the day before ${row.ends_on}` : ' onward'}
        </li>)}</ul> : <p className="text-slate-500">No enrollment history.</p>}
      </section>
      <section>
        <h4 className="mb-2 font-semibold">Recent attendance</h4>
        {data.attendance.length ? <ul className="space-y-2">{data.attendance.slice(0, 10).map((row) => <li key={row.id}>{row.date} · {row.status}</li>)}</ul> : <p className="text-slate-500">No attendance recorded.</p>}
      </section>
      <section>
        <h4 className="mb-2 font-semibold">Recent results</h4>
        {data.grades.length ? <ul className="space-y-2">{data.grades.slice(0, 10).map((row) => <li key={`${row.exam_id ?? 'legacy'}-${row.id}`}>
          {row.subject_name || row.assignment_name} · {row.score} / {row.max_score}
        </li>)}</ul> : <p className="text-slate-500">No marks recorded.</p>}
      </section>
    </div>}
  </Modal>;
}
