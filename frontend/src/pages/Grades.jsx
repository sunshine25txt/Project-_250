import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getClassesApi } from '../api';
import { changeExamWorkflow, createExam, getExam, listExams, listLegacyGrades, saveExamMarks } from '../api/assessment';
import { getAcademicPeriods, getAcademicYears, getClassSubjects, requestError } from '../api/academic';

const panel = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5';
const input = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const button = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50';
const cell = 'border-b border-slate-100 px-4 py-3';
const statuses = { draft: 'Draft', submitted: 'Awaiting review', approved: 'Approved', published: 'Published' };
function PageError({ message }) {
  return message && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{message}</p>;
}

function ClassOptions({ classes }) {
  return classes.map((item) => <option key={item.id} value={item.id}>{item.name} {item.section}</option>);
}

function ExamCreation({ classes, periods, onCreated }) {
  const [classID, setClassID] = useState('');
  const periodID = classes.find((item) => String(item.id) === classID)?.academic_period_id;
  const period = periods.find((item) => item.id === periodID);
  return (
    <section className={panel}>
      <h2 className="font-semibold text-slate-900">Create examination</h2>
      <label className="block max-w-sm text-sm font-medium">
        Class
        <select className={input} value={classID} onChange={(event) => setClassID(event.target.value)}>
          <option value="">Choose a class with an academic period</option>
          <ClassOptions classes={classes.filter((item) => item.academic_period_id && !item.archived_at)} />
        </select>
      </label>
      {classID && <ExamSetup key={classID} classID={classID} period={period} onCreated={onCreated} />}
    </section>
  );
}

function ExamSetup({ classID, period, onCreated }) {
  const [subjects, setSubjects] = useState(null);
  const [maximums, setMaximums] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getClassSubjects(classID, controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setSubjects(rows || []); })
      .catch((failure) => { if (!controller.signal.aborted) setError(requestError(failure, 'Could not load the class subjects.')); });
    return () => controller.abort();
  }, [classID]);

  const submit = async (event) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const exam = await createExam({
        class_id: Number(classID),
        name: values.get('name'),
        exam_date: values.get('date'),
        subjects: Object.entries(maximums).map(([subjectID, maximum]) => ({
          subject_id: Number(subjectID),
          max_score: Number(maximum),
        })),
      });
      onCreated(exam);
    } catch (failure) {
      setError(requestError(failure, 'Could not create the examination.'));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id, checked) => {
    setMaximums((current) => {
      const next = { ...current };
      if (checked) next[id] = '';
      else delete next[id];
      return next;
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageError message={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Examination name<input className={input} name="name" maxLength={120} required /></label>
        <label className="text-sm font-medium">Examination date
          <input className={input} name="date" type="date" min={period?.starts_on} max={period?.ends_on} required />
        </label>
      </div>
      {subjects === null && !error && <p role="status" className="text-sm text-slate-500">Loading class subjects…</p>}
      {subjects?.length === 0 && <p className="text-sm text-slate-600">Assign subjects to this class in Curriculum first.</p>}
      {subjects?.length > 0 && (
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-medium">Subjects and maximum marks</legend>
          {subjects.map((subject) => {
            const included = Object.hasOwn(maximums, subject.id);
            return (
              <div key={subject.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm">
                <label className="flex flex-1 items-center gap-2">
                  <input type="checkbox" checked={included} onChange={(event) => toggle(subject.id, event.target.checked)} />
                  {subject.title}
                </label>
                {included && <input aria-label={`Maximum marks for ${subject.title}`} className={`${input} max-w-28`} required
                  type="number" min="0.01" max="9999" step="0.01" value={maximums[subject.id]}
                  onChange={(event) => setMaximums({ ...maximums, [subject.id]: event.target.value })} />}
              </div>
            );
          })}
        </fieldset>
      )}
      <button className={button} disabled={busy || !Object.keys(maximums).length}>{busy ? 'Creating…' : 'Create examination'}</button>
    </form>
  );
}

function ExamBook({ examID, isAdmin, onStatusChange }) {
  const [exam, setExam] = useState(null);
  const [subjectID, setSubjectID] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [marks, setMarks] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    getExam(examID, controller.signal)
      .then((details) => {
        if (controller.signal.aborted) return;
        setExam(details);
        setSubjectID((current) => current || String(details.subjects[0]?.subject_id || ''));
        setMarks({});
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(requestError(failure, 'Could not load this examination.'));
      });
    return () => controller.abort();
  }, [examID, revision]);

  const subject = exam?.subjects.find((item) => String(item.subject_id) === subjectID);
  const scores = Object.fromEntries(
    (exam?.marks || []).filter((mark) => mark.subject_id === subject?.subject_id).map((mark) => [mark.student_id, mark.score])
  );

  const runAction = async (action, message) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await action();
      if (updated) onStatusChange(updated);
      setNotice(message);
      setExam(null);
      setRevision((current) => current + 1);
    } catch (failure) {
      setError(requestError(failure, 'Could not update the examination.'));
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    return runAction(() => saveExamMarks(examID, Object.entries(marks).map(([studentID, score]) => ({
      student_id: Number(studentID),
      subject_id: subject.subject_id,
      score: score === '' ? null : Number(score),
    }))).then(() => null), 'Marks saved.');
  };

  const workflow = (action) => runAction(() => changeExamWorkflow(examID, action), {
    submit: 'Marks submitted for review.', return: 'Examination returned for corrections.',
    approve: 'Examination approved.', publish: 'Results published.',
  }[action]);

  if (!exam) return <section className={panel}>
    <PageError message={error} />
    {!error && <p role="status" className="text-sm text-slate-500">Loading examination…</p>}
    {error && <button type="button" className={secondary} onClick={() => { setError(''); setRevision((current) => current + 1); }}>Retry</button>}
  </section>;

  const draft = exam.status === 'draft';
  const dirty = Object.keys(marks).length > 0;
  return (
    <section className={panel} aria-busy={busy}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{exam.name}</h2>
          <p className="text-sm text-slate-500">{exam.class_name} · {exam.exam_date} · {exam.academic_year_name}, {exam.period_name}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">{statuses[exam.status]}</span>
      </div>
      <PageError message={error} />
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      <label className="block max-w-sm text-sm font-medium">Subject
        <select className={input} value={subjectID} disabled={dirty || busy} onChange={(event) => setSubjectID(event.target.value)}>
          {exam.subjects.map((item) => <option key={item.subject_id} value={item.subject_id}>{item.name}</option>)}
        </select>
      </label>
      {!exam.candidates.length ? <p className="text-sm text-slate-500">No students were enrolled on the examination date.</p> : (
        <form className="space-y-4" onSubmit={save}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50"><tr><th className={cell}>Student</th><th className={cell}>Marks out of {subject?.max_score}</th></tr></thead>
              <tbody>
                {exam.candidates.map((student) => {
                  const score = marks[student.student_id] ?? scores[student.student_id] ?? '';
                  return <tr key={student.student_id}>
                    <td className={cell}>
                      {student.name}
                      {!student.enrolled && <span className="ml-2 text-xs text-rose-700">Outside the exam roster</span>}
                    </td>
                    <td className={cell}>
                      {draft && student.enrolled ? (
                        <input type="number" min="0" step="0.01" max={subject?.max_score} disabled={busy}
                          aria-label={`Marks for ${student.name}`} className={`${input} max-w-28`} value={score}
                          onChange={(event) => setMarks({ ...marks, [student.student_id]: event.target.value })} />
                      ) : (
                        <span>{score === '' ? '—' : score}
                          {draft && !student.enrolled && score !== '' && <button type="button" disabled={busy}
                            className="ml-3 text-sm font-medium text-rose-700"
                            onClick={() => setMarks({ ...marks, [student.student_id]: '' })}>Clear mark</button>}
                        </span>
                      )}
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          {draft && <div className="flex gap-2">
            <button className={button} disabled={!dirty || busy}>Save marks</button>
            {dirty && <button type="button" className={secondary} onClick={() => setMarks({})} disabled={busy}>Discard changes</button>}
          </div>}
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {draft && <button type="button" className={secondary} disabled={busy || dirty || !exam.marks.length} onClick={() => workflow('submit')}>Submit for review</button>}
        {isAdmin && exam.status === 'submitted' && <button type="button" className={button} disabled={busy} onClick={() => workflow('approve')}>Approve marks</button>}
        {isAdmin && exam.status === 'approved' && <button type="button" className={button} disabled={busy} onClick={() => workflow('publish')}>Publish marks</button>}
        {isAdmin && ['submitted', 'approved'].includes(exam.status) &&
          <button type="button" className={secondary} disabled={busy} onClick={() => workflow('return')}>Return for corrections</button>}
      </div>
    </section>
  );
}

function LegacyGrades({ classID }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    listLegacyGrades(classID, controller.signal)
      .then((results) => { if (!controller.signal.aborted) setRows(results || []); })
      .catch((failure) => { if (!controller.signal.aborted) setError(requestError(failure, 'Could not load earlier grades.')); });
    return () => controller.abort();
  }, [classID]);

  if (!error && rows?.length === 0) return null;
  return <details className={panel}>
    <summary className="cursor-pointer font-semibold text-slate-900">Earlier grade records</summary>
    <PageError message={error} />
    {rows === null && !error && <p role="status" className="text-sm text-slate-500">Loading earlier grades…</p>}
    {rows?.length > 0 &&
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50"><tr>
            {classID && <th className={cell}>Student</th>}
            <th className={cell}>Class</th><th className={cell}>Assessment</th><th className={cell}>Score</th>
          </tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id}>
            {classID && <td className={cell}>{row.student_name}</td>}
            <td className={cell}>{row.class_name}</td>
            <td className={cell}>{row.assignment_name}</td>
            <td className={cell}>{row.score} / {row.max_score}</td>
          </tr>)}</tbody>
        </table>
      </div>}
  </details>;
}

function ExamManager({ isAdmin }) {
  const [options, setOptions] = useState({ years: [], periods: [], classes: [] });
  const [filters, setFilters] = useState({ academic_year_id: '', academic_period_id: '', class_id: '' });
  const [exams, setExams] = useState(null);
  const [examID, setExamID] = useState('');
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);
  const [optionError, setOptionError] = useState('');
  const [listError, setListError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getAcademicYears(controller.signal), getAcademicPeriods(controller.signal),
      getClassesApi(isAdmin ? { include_archived: true } : { my_classes: true })])
      .then(([years, periods, classes]) => {
        if (!controller.signal.aborted) setOptions({ years: years || [], periods: periods || [], classes: classes || [] });
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setOptionError(requestError(failure, 'Could not load academic filters.'));
      });
    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    const controller = new AbortController();
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    listExams(params, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        setExams(rows || []);
        setListError('');
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setListError(requestError(failure, 'Could not load examinations.'));
      });
    return () => controller.abort();
  }, [filters, revision]);

  const changeFilter = (name, value) => {
    setFilters((current) => ({
      ...current, [name]: value,
      ...(name === 'academic_year_id' && { academic_period_id: '', class_id: '' }),
      ...(name === 'academic_period_id' && { class_id: '' }),
    }));
    setExams(null);
    setExamID('');
  };

  const onCreated = (exam) => {
    setCreating(false);
    setFilters({ academic_year_id: '', academic_period_id: '', class_id: String(exam.class_id) });
    setExams(null);
    setExamID(String(exam.id));
    setRevision((current) => current + 1);
  };

  const periods = options.periods.filter((period) => !filters.academic_year_id ||
    String(period.academic_year_id) === filters.academic_year_id);
  const classes = options.classes.filter((item) => {
    if (filters.academic_period_id) return String(item.academic_period_id) === filters.academic_period_id;
    return !filters.academic_year_id || periods.some((period) => period.id === item.academic_period_id);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Examinations</h1>
        {isAdmin && <button type="button" className={creating ? secondary : button} onClick={() => setCreating(!creating)}>
          {creating ? 'Close creation form' : 'New examination'}
        </button>}
      </div>
      <PageError message={optionError} />
      {creating && <ExamCreation classes={options.classes} periods={options.periods} onCreated={onCreated} />}
      <section className={panel}>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-sm font-medium">Academic year
            <select className={input} value={filters.academic_year_id} onChange={(event) => changeFilter('academic_year_id', event.target.value)}>
              <option value="">All years</option>
              {options.years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Semester
            <select className={input} value={filters.academic_period_id} onChange={(event) => changeFilter('academic_period_id', event.target.value)}>
              <option value="">All semesters</option>
              {periods.map((period) => <option key={period.id} value={period.id}>
                {options.years.find((year) => year.id === period.academic_year_id)?.name} · {period.name}
              </option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Class
            <select className={input} value={filters.class_id} onChange={(event) => changeFilter('class_id', event.target.value)}>
              <option value="">All classes</option><ClassOptions classes={classes} />
            </select>
          </label>
          <label className="text-sm font-medium">Examination
            <select className={input} value={examID} disabled={exams === null} onChange={(event) => setExamID(event.target.value)}>
              <option value="">Choose an examination</option>
              {(exams || []).map((exam) => <option key={exam.id} value={exam.id}>{exam.name} · {exam.class_name} · {exam.exam_date}</option>)}
            </select>
          </label>
        </div>
        <PageError message={listError} />
        {exams === null && !listError && <p role="status" className="text-sm text-slate-500">Loading examinations…</p>}
        {exams?.length === 0 && <p className="text-sm text-slate-500">No examinations match these filters.</p>}
      </section>
      {examID && <ExamBook key={examID} examID={examID} isAdmin={isAdmin}
        onStatusChange={(updated) => setExams((current) => current?.map((exam) => exam.id === updated.id ? updated : exam))} />}
      {filters.class_id && <LegacyGrades key={filters.class_id} classID={filters.class_id} />}
    </div>
  );
}

function PublishedMarks({ examID }) {
  const [exam, setExam] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getExam(examID, controller.signal)
      .then((details) => { if (!controller.signal.aborted) setExam(details); })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(requestError(failure, 'Could not load this marksheet.'));
      });
    return () => controller.abort();
  }, [examID]);

  if (!exam) return <section className={panel}>{error ? <PageError message={error} /> : 'Loading marksheet…'}</section>;
  const scores = new Map(exam.marks.map((mark) => [mark.subject_id, mark.score]));
  return <section className={panel}>
    <div>
      <h2 className="font-semibold text-slate-900">{exam.name}</h2>
      <p className="text-sm text-slate-500">{exam.class_name} · {exam.academic_year_name}, {exam.period_name} · {exam.exam_date}</p>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50"><tr><th className={cell}>Subject</th><th className={cell}>Marks</th><th className={cell}>Maximum</th></tr></thead>
        <tbody>{exam.subjects.map((subject) => (
          <tr key={subject.subject_id}><td className={cell}>{subject.name}</td>
            <td className={cell}>{scores.get(subject.subject_id) ?? '—'}</td><td className={cell}>{subject.max_score}</td></tr>
        ))}</tbody>
      </table>
    </div>
  </section>;
}

function Marksheet({ onBackToDashboard }) {
  const [exams, setExams] = useState(null);
  const [selection, setSelection] = useState({ year: '', semester: '', exam: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    listExams({}, controller.signal).then((rows) => {
      if (!controller.signal.aborted) setExams(rows || []);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(requestError(failure, 'Could not load published examinations.'));
    });
    return () => controller.abort();
  }, []);

  const years = new Map((exams || []).map((exam) => [String(exam.academic_year_id), exam.academic_year_name]));
  const inYear = (exams || []).filter((item) => !selection.year || String(item.academic_year_id) === selection.year);
  const semesters = new Map(inYear.map((exam) => [String(exam.academic_period_id), exam.period_name]));
  const inSemester = inYear.filter((item) => !selection.semester || String(item.academic_period_id) === selection.semester);
  const examID = selection.exam || String(inSemester[0]?.id || '');

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-slate-900">My marksheets</h1>
      {onBackToDashboard && <button type="button" className={secondary} onClick={onBackToDashboard}>Back to dashboard</button>}
    </div>
    <PageError message={error} />
    {exams === null && !error && <p role="status" className="text-sm text-slate-500">Loading published examinations…</p>}
    {exams?.length === 0 && <p className={panel}>No examination results have been published for you yet.</p>}
    {exams?.length > 0 && <section className={`${panel} grid gap-3 sm:grid-cols-3 sm:space-y-0`}>
      <label className="text-sm font-medium">Academic year
        <select className={input} value={selection.year} onChange={(event) => setSelection({ year: event.target.value, semester: '', exam: '' })}>
          <option value="">All years</option>
          {[...years].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Semester
        <select className={input} value={selection.semester} onChange={(event) => setSelection({ ...selection, semester: event.target.value, exam: '' })}>
          <option value="">All semesters</option>
          {[...semesters].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Examination
        <select className={input} value={examID} onChange={(event) => setSelection({ ...selection, exam: event.target.value })}>
          {inSemester.map((exam) => <option key={exam.id} value={exam.id}>{exam.name} · {exam.exam_date}</option>)}
        </select>
      </label>
    </section>}
    {examID && <PublishedMarks key={examID} examID={examID} />}
    <LegacyGrades />
  </div>;
}

export function Grades({ onBackToDashboard }) {
  const { isAdmin, isStudent } = useAuth();
  return isStudent ? <Marksheet onBackToDashboard={onBackToDashboard} /> : <ExamManager isAdmin={isAdmin} />;
}
