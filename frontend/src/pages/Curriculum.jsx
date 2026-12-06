import React, { useEffect, useState } from 'react';
import { Modal } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { deleteCurriculumCourseApi, getCurriculumCoursesApi, getSemestersApi, saveCurriculumCourseApi } from '../api';
import { academicGroups, requestError } from '../api/academic';

const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const primary = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const empty = { course_code: '', title: '', academic_group: 'General', theory_hours: 0, lab_hours: 0, credits: 0, prerequisite: '', is_option: false };

export function Curriculum({ selection }) {
  const { isAdmin } = useAuth();
  const [levels, setLevels] = useState([]);
  const [level, setLevel] = useState('');
  const [group, setGroup] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [nextLevels, rows] = await Promise.all([getSemestersApi(), getCurriculumCoursesApi()]);
    setLevels(nextLevels);
    setData(rows);
  }

  useEffect(() => { load().catch((err) => setError(requestError(err, 'Unable to load curriculum.'))); }, []);
  useEffect(() => {
    if (selection?.kind === 'subject') {
      setLevel('');
      setGroup('');
    }
  }, [selection]);

  async function save(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const course = Object.fromEntries(values);
    for (const key of ['semester_id', 'theory_hours', 'lab_hours', 'credits']) course[key] = Number(course[key]);
    course.is_option = values.has('is_option');
    if (editor.id) {
      course.id = editor.id;
      course.semester_id = editor.semester_id;
    }
    setError('');
    setBusy(true);
    try {
      await saveCurriculumCourseApi(course);
      setEditor(null);
      await load();
    } catch (err) {
      setError(requestError(err, 'Unable to save the subject.'));
    } finally {
      setBusy(false);
    }
  }

  async function archiveSubject() {
    setError('');
    setBusy(true);
    try {
      await deleteCurriculumCourseApi(archiving.id);
      setArchiving(null);
      await load();
    } catch (err) {
      setError(requestError(err, 'Unable to archive the subject.'));
    } finally {
      setBusy(false);
    }
  }

  const rows = data?.filter((row) => (!level || String(row.semester_id) === level) && (!group || row.academic_group === group)) ?? [];

  return <section className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold text-slate-900">{isAdmin ? 'Curriculum' : 'My curriculum'}</h2>
      {isAdmin && <button className={primary} onClick={() => { setError(''); setEditor({ ...empty, semester_id: level }); }}>Add subject</button>}
    </header>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {isAdmin && <div className="flex flex-wrap gap-3">
      <select className={field + ' max-w-xs'} aria-label="Filter by curriculum level" value={level} onChange={(event) => setLevel(event.target.value)}>
        <option value="">All curriculum levels</option>{levels.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <select className={field + ' max-w-xs'} aria-label="Filter by group" value={group} onChange={(event) => setGroup(event.target.value)}>
        <option value="">All groups</option>{academicGroups.map((item) => <option key={item}>{item}</option>)}
      </select>
    </div>}
    {!data && !error && <p role="status" className="text-sm text-slate-500">Loading subjects…</p>}
    {data && <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-slate-50"><tr>
          <th className="p-3">Subject</th><th className="p-3">Level</th><th className="p-3">Group</th><th className="p-3">Weekly hours</th>
          {isAdmin && <th className="p-3">Actions</th>}
        </tr></thead>
        <tbody>
          {rows.map((course) => <tr key={course.id} className={'border-b last:border-0 ' + (selection?.kind === 'subject' && selection.id === course.id ? 'bg-brand-50' : '')}>
            <td className="p-3 font-medium">{course.title}<span className="block text-xs font-normal text-slate-500">{course.course_code}{course.is_option && ' · Optional'}</span></td>
            <td className="p-3">{levels.find((item) => item.id === course.semester_id)?.name || '—'}</td>
            <td className="p-3">{course.academic_group}</td>
            <td className="p-3">{course.theory_hours} theory · {course.lab_hours} practical</td>
            {isAdmin && <td className="space-x-3 whitespace-nowrap p-3">
              <button className="text-brand-700" onClick={() => { setError(''); setEditor(course); }}>Edit</button>
              <button className="text-red-700" onClick={() => { setError(''); setArchiving(course); }}>Archive</button>
            </td>}
          </tr>)}
          {!rows.length && <tr><td className="p-6 text-slate-500" colSpan={isAdmin ? 5 : 4}>No subjects found for this view.</td></tr>}
        </tbody>
      </table>
    </div>}
    <Modal isOpen={Boolean(editor)} onClose={() => { if (!busy) setEditor(null); }} title={editor?.id ? 'Edit subject' : 'Add subject'} maxWidth="max-w-xl">
      {editor && <form className="grid gap-3" onSubmit={save}>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <label className="text-sm">Curriculum level<select className={field} name="semester_id" defaultValue={editor.semester_id || ''} disabled={Boolean(editor.id)} required>
          <option value="">Select level</option>{levels.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="text-sm">Subject title<input className={field} name="title" maxLength={180} defaultValue={editor.title} required /></label>
        <label className="text-sm">Subject code<input className={field} name="course_code" maxLength={24} defaultValue={editor.course_code} required /></label>
        <label className="text-sm">Group<select className={field} name="academic_group" defaultValue={editor.academic_group}>
          {!academicGroups.includes(editor.academic_group) && <option>{editor.academic_group}</option>}
          {academicGroups.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm">Theory hours<input className={field} name="theory_hours" type="number" min="0" defaultValue={editor.theory_hours} required /></label>
          <label className="text-sm">Practical hours<input className={field} name="lab_hours" type="number" min="0" defaultValue={editor.lab_hours} required /></label>
          <label className="text-sm">Credits<input className={field} name="credits" type="number" min="0" max="999.9" step="0.1" defaultValue={editor.credits} required /></label>
        </div>
        <label className="text-sm">Prerequisite<input className={field} name="prerequisite" defaultValue={editor.prerequisite} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_option" defaultChecked={editor.is_option} /> Optional subject</label>
        <button className={primary} disabled={busy}>{busy ? 'Saving…' : 'Save subject'}</button>
      </form>}
    </Modal>
    <Modal isOpen={Boolean(archiving)} onClose={() => { if (!busy) setArchiving(null); }} title="Archive subject">
      <p className="mb-3 text-sm">Archive {archiving?.title}? Existing results and timetable records will be retained.</p>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      <button className="rounded-lg bg-red-700 px-3 py-2 text-sm text-white disabled:opacity-50" disabled={busy} onClick={archiveSubject}>Archive subject</button>
    </Modal>
  </section>;
}
