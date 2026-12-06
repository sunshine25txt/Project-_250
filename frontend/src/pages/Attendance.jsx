import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/UI';
import { getClassesApi, getMyAttendanceApi, saveAttendanceApi } from '../api';
import { getAcademicPeriods, loadAttendanceRoster, localDate, requestError } from '../api/academic';

const statuses = ['present', 'absent', 'late', 'excused'];
const field = 'rounded-lg border border-slate-300 bg-white p-2 text-sm';
const primary = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

export function Attendance() {
  const { isStudent } = useAuth();
  return isStudent ? <AttendanceHistory /> : <AttendanceRegister />;
}

function AttendanceHistory() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyAttendanceApi().then((data) => { if (active) setRows(data); })
      .catch((err) => { if (active) setError(requestError(err, 'Unable to load attendance history.')); });
    return () => { active = false; };
  }, []);

  return <section className="space-y-4">
    <h2 className="text-2xl font-bold text-slate-900">My attendance</h2>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!rows && !error && <p role="status" className="text-sm text-slate-500">Loading attendance records…</p>}
    {rows && <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-slate-50"><tr><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3">Remarks</th></tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row.id} className="border-b last:border-0">
            <td className="p-3">{row.date}</td><td className="p-3"><Badge variant={row.status}>{row.status}</Badge></td>
            <td className="p-3">{row.remarks || '—'}</td>
          </tr>)}
          {!rows.length && <tr><td className="p-6 text-slate-500" colSpan={3}>No attendance records.</td></tr>}
        </tbody>
      </table>
    </div>}
  </section>;
}

function AttendanceRegister() {
  const { isAdmin } = useAuth();
  const [classes, setClasses] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(localDate);
  const [roster, setRoster] = useState(null);
  const [revision, setRevision] = useState(0);
  const [classError, setClassError] = useState('');
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const requestKey = `${classId}/${date}/${revision}`;

  useEffect(() => {
    let active = true;
    Promise.all([getClassesApi(isAdmin ? { include_archived: true } : {}), getAcademicPeriods()])
      .then(([rows, calendar]) => {
        if (!active) return;
        setClasses(rows);
        setPeriods(calendar);
        const chosen = rows.find((item) => !item.archived_at && calendar.some((period) => period.id === item.academic_period_id && period.status === 'active'))
          || rows.find((item) => !item.archived_at && !item.academic_period_id);
        setClassId(chosen ? String(chosen.id) : '');
      })
      .catch((err) => { if (active) setClassError(requestError(err, 'Unable to load classes.')); });
    return () => { active = false; };
  }, [isAdmin]);

  useEffect(() => {
    if (!classId || !date) return;
    const ctl = new AbortController();
    loadAttendanceRoster(classId, date, ctl.signal)
      .then((rows) => { if (!ctl.signal.aborted) setRoster({ key: requestKey, rows }); })
      .catch((err) => { if (!ctl.signal.aborted) setLoadError({ key: requestKey, message: requestError(err, 'Unable to load this roster.') }); });
    return () => ctl.abort();
  }, [classId, date, requestKey]);

  const ready = roster?.key === requestKey;
  const rows = ready ? roster.rows : [];
  const currentError = loadError?.key === requestKey ? loadError.message : '';
  const loading = Boolean(classId && date && !ready && !currentError);
  const klass = classes?.find((item) => String(item.id) === classId);
  const period = periods.find((item) => item.id === klass?.academic_period_id);
  const readonly = !klass || Boolean(klass?.archived_at) || Boolean(period && period.status !== 'active');
  const eligible = rows.filter((row) => row.enrollment_id);
  const canSave = ready && !readonly && eligible.length > 0 && eligible.every((row) => statuses.includes(row.status));

  function changeSelection(setter, value) {
    setNotice('');
    setSaveError('');
    setRevision((previous) => previous + 1);
    setter(value);
  }

  function editRows(edit) {
    setNotice('');
    setRoster((current) => current?.key === requestKey ? { ...current, rows: current.rows.map(edit) } : current);
  }

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    setSaveError('');
    setNotice('');
    try {
      await saveAttendanceApi(classId, date, eligible.map(({ student_id, enrollment_id, status, remarks, updated_at }) =>
        ({ student_id, enrollment_id, status, remarks, updated_at })
      ));
      setNotice('Attendance saved.');
      setRevision((previous) => previous + 1);
    } catch (err) {
      setSaveError(requestError(err, 'Unable to save attendance.'));
    } finally {
      setSaving(false);
    }
  }

  return <section className="space-y-4">
    <h2 className="text-2xl font-bold text-slate-900">Attendance register</h2>
    {classError && <p role="alert" className="text-sm text-red-700">{classError}</p>}
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Class
        <select className={field} value={classId} disabled={saving || !classes?.length} onChange={(event) => changeSelection(setClassId, event.target.value)}>
          <option value="">Select class</option>
          {classes?.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.section}{item.archived_at ? ' (archived)' : ''}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Attendance date
        <input className={field} type="date" max={localDate()} value={date} disabled={saving} onChange={(event) => changeSelection(setDate, event.target.value)} />
      </label>
      <button type="button" className={field} disabled={saving || loading || !classId || !date} onClick={() => {
        setSaveError('');
        setNotice('');
        setRevision((previous) => previous + 1);
      }}>Reload roster</button>
    </div>
    {!classes && !classError && <p role="status" className="text-sm text-slate-500">Loading classes…</p>}
    {classes?.length === 0 && <p className="text-sm text-slate-500">No classes available.</p>}
    {loading && <p role="status" className="text-sm text-slate-500">Loading the selected roster…</p>}
    {currentError && <p role="alert" className="text-sm text-red-700">{currentError}</p>}
    {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
    {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
    {ready && <>
      {rows.length ? <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50"><tr><th className="p-3">Student</th><th className="p-3">Status</th><th className="p-3">Remarks</th></tr></thead>
          <tbody>{rows.map((row) => {
            const disabled = readonly || saving || !row.enrollment_id;
            return <tr key={row.student_id} className="border-b last:border-0">
              <td className="p-3 font-medium">{row.student_name}</td>
              <td className="p-3"><select className={field + ' capitalize'} aria-label={`Status for ${row.student_name}`} disabled={disabled} value={row.status} onChange={(event) =>
                editRows((item) => item.student_id === row.student_id ? { ...item, status: event.target.value } : item)
              }>
                <option value="">Unmarked</option>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select></td>
              <td className="p-3"><input className={field + ' w-full'} aria-label={`Remarks for ${row.student_name}`} disabled={disabled} maxLength={1000} value={row.remarks || ''} onChange={(event) =>
                editRows((item) => item.student_id === row.student_id ? { ...item, remarks: event.target.value } : item)
              } /></td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <p className="text-sm text-slate-500">No students enrolled for this date.</p>}
      {readonly && rows.length > 0 && <p className="text-sm text-slate-500">This register is read-only. Submit a correction to revise a historical attendance record.</p>}
      {!readonly && eligible.length > 0 && <div className="flex flex-wrap gap-2">
        <button type="button" className={field} disabled={saving} onClick={() => editRows((row) => row.enrollment_id && !row.status ? { ...row, status: 'present' } : row)}>
          Mark unmarked students present
        </button>
        <button type="button" className={primary} disabled={!canSave || saving} onClick={save}>{saving ? 'Saving…' : 'Save attendance'}</button>
      </div>}
    </>}
  </section>;
}
