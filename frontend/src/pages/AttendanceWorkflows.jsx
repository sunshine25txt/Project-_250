import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { saveOperation, schoolDate, useOperationAction, useOperationQuery } from '../api/operations';
import { Modal } from '../components/UI';
import {
  AttendanceSelect, classLabel, DecisionButtons, Feedback, Field, inputClass, PageHeading,
  panelClass, primaryClass, RecordsTable, secondaryClass, statusLabel,
} from '../components/OperationsUI';

export function TeacherAttendance() {
  const { isAdmin } = useAuth();
  const [date, setDate] = useState(schoolDate);
  const [changes, setChanges] = useState({});
  const [revision, setRevision] = useState(0);
  const rows = useOperationQuery(date ? '/teacher-attendance' : '', { date }, revision);
  const action = useOperationAction(() => {
    setChanges({});
    setRevision((value) => value + 1);
  });

  function submit(event) {
    event.preventDefault();
    if (rows.loading || !rows.data || !date) return;
    const records = Object.entries(changes).filter(([, status]) => status)
      .map(([teacher_id, status]) => ({ teacher_id: Number(teacher_id), status }));
    if (records.length) action.submit(() => saveOperation('put', '/teacher-attendance', { date, records }), 'Teacher attendance saved.');
  }

  const hasChanges = Object.values(changes).some(Boolean);
  return <form className="space-y-4" onSubmit={submit}>
    <PageHeading title={isAdmin ? 'Teacher attendance' : 'My staff attendance'}>
      {isAdmin && <button type="submit" className={primaryClass} disabled={action.busy || rows.loading || !rows.data || !hasChanges}>Save attendance</button>}
    </PageHeading>
    <div className="max-w-64"><Field label="Attendance date">
      <input className={inputClass} type="date" max={schoolDate()} value={date} disabled={action.busy} onChange={(e) => {
        setChanges({});
        setDate(e.target.value);
      }} />
    </Field></div>
    <Feedback error={rows.error || action.error} success={action.success} loading={rows.loading} />
    {rows.data && <RecordsTable columns={['Teacher', 'Status']} hasRows={rows.data.length > 0} empty="No teachers available.">
      {rows.data.map((row) => <tr key={row.teacher_id}>
        <td>{row.teacher_name}</td>
        <td>{isAdmin ? <AttendanceSelect label={'Status for ' + row.teacher_name} disabled={action.busy} value={changes[row.teacher_id] ?? row.status}
          onChange={(value) => setChanges((current) => {
            const next = { ...current };
            if (!value || value === row.status) delete next[row.teacher_id];
            else next[row.teacher_id] = value;
            return next;
          })} /> : statusLabel(row.status)}</td>
      </tr>)}
    </RecordsTable>}
  </form>;
}

export function LeaveManagement() {
  const { user, isAdmin } = useAuth();
  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const rows = useOperationQuery('/leave-requests', {}, revision);
  const action = useOperationAction(() => {
    setDraft(null);
    setRevision((value) => value + 1);
  });
  const students = useOperationQuery(draft && isAdmin ? '/users' : '', { role: 'student' });
  const teachers = useOperationQuery(draft && isAdmin ? '/users' : '', { role: 'teacher' });

  function submit(event) {
    event.preventDefault();
    action.submit(() => saveOperation('post', '/leave-requests', { ...draft, user_id: Number(draft.user_id || 0) }), 'Leave request recorded.');
  }

  return <div className="space-y-4">
    <PageHeading title={isAdmin ? 'Leave management' : 'My leave requests'}>
      <button type="button" className={primaryClass} onClick={() => setDraft({ user_id: '', starts_on: schoolDate(), ends_on: schoolDate(), reason: '' })}>Request leave</button>
    </PageHeading>
    <Feedback error={rows.error || (!draft && action.error)} success={action.success} loading={rows.loading} />
    {rows.data && <RecordsTable columns={['Name', 'Dates', 'Reason', 'Status', ...(isAdmin ? ['Review'] : [])]} hasRows={rows.data.length > 0} empty="No leave requests.">
      {rows.data.map((row) => <tr key={row.id}>
        <td>{row.user_name}</td><td className="whitespace-nowrap">{row.starts_on} to {row.ends_on}</td>
        <td className="max-w-xs whitespace-pre-wrap break-words">{row.reason}</td><td>{statusLabel(row.status)}</td>
        {isAdmin && <td>{row.status === 'pending' && row.user_id !== user.id && <DecisionButtons disabled={action.busy}
          onDecision={(status) => action.submit(() => saveOperation('put', '/leave-requests/' + row.id + '/review', { status }), 'Leave request ' + status + '.')} />}</td>}
      </tr>)}
    </RecordsTable>}
    {draft && <Modal isOpen onClose={() => !action.busy && setDraft(null)} title="Request leave">
      <form onSubmit={submit} className="space-y-4">
        {isAdmin && <Field label="Requested for"><select className={inputClass} value={draft.user_id} onChange={(e) => setDraft({ ...draft, user_id: e.target.value })}>
          <option value="">My account</option>
          {[...(teachers.data || []), ...(students.data || [])].map((row) => <option key={row.id} value={row.id}>{row.name} · {statusLabel(row.role)}</option>)}
        </select></Field>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date"><input className={inputClass} type="date" required value={draft.starts_on} onChange={(e) => setDraft({ ...draft, starts_on: e.target.value })} /></Field>
          <Field label="End date"><input className={inputClass} type="date" required min={draft.starts_on} value={draft.ends_on} onChange={(e) => setDraft({ ...draft, ends_on: e.target.value })} /></Field>
        </div>
        <Field label="Reason"><textarea required maxLength={1000} className={inputClass} rows={4} value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} /></Field>
        <Feedback error={action.error || students.error || teachers.error} loading={students.loading || teachers.loading} />
        <button type="submit" className={primaryClass} disabled={action.busy}>Submit leave request</button>
      </form>
    </Modal>}
  </div>;
}

export function Corrections() {
  const { isAdmin } = useAuth();
  const [classID, setClassID] = useState('');
  const [date, setDate] = useState(schoolDate);
  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const classes = useOperationQuery('/classes', isAdmin ? { include_archived: true } : { my_classes: true });
  const records = useOperationQuery(classID && date ? '/attendance-corrections/records' : '', { class_id: classID, date }, revision);
  const requests = useOperationQuery('/attendance-corrections', {}, revision);
  const action = useOperationAction(() => {
    setDraft(null);
    setRevision((value) => value + 1);
  });

  function submit(event) {
    event.preventDefault();
    action.submit(() => saveOperation('post', '/attendance-corrections', {
      attendance_id: draft.id, new_status: draft.new_status, original_status: draft.status, reason: draft.reason,
    }), 'Correction submitted for review.');
  }

  return <div className="space-y-5">
    <PageHeading title="Attendance corrections" />
    <div className={panelClass + ' grid gap-3 sm:grid-cols-2'}>
      <Field label="Class"><select className={inputClass} value={classID} onChange={(e) => setClassID(e.target.value)}>
        <option value="">Choose class</option>
        {classes.data?.map((row) => <option key={row.id} value={row.id}>{classLabel(row)}</option>)}
      </select></Field>
      <Field label="Attendance date"><input type="date" className={inputClass} max={schoolDate()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
    </div>
    <Feedback error={classes.error || records.error || requests.error || (!draft && action.error)} success={action.success} loading={classes.loading || records.loading || requests.loading} />
    {records.data && <RecordsTable columns={['Student', 'Recorded status', 'Action']} hasRows={records.data.length > 0} empty="No recorded attendance for this class and date.">
      {records.data.map((row) => <tr key={row.id}><td>{row.student_name}</td><td>{statusLabel(row.status)}</td>
        <td><button className={secondaryClass} type="button" onClick={() => setDraft({ ...row, new_status: '', reason: '' })}>Request change</button></td>
      </tr>)}
    </RecordsTable>}
    <h2 className="text-lg font-bold text-slate-800">Correction requests</h2>
    {requests.data && <RecordsTable columns={['Student', 'Attendance date', 'Requested change', 'Reason', 'Status', ...(isAdmin ? ['Review'] : [])]}
      hasRows={requests.data.length > 0} empty="No correction requests.">
      {requests.data.map((row) => <tr key={row.id}>
        <td>{row.student_name}<span className="block text-xs text-slate-500">{row.class_name}</span></td>
        <td>{row.date}</td><td>{statusLabel(row.original_status)} → {statusLabel(row.new_status)}<span className="block text-xs text-slate-500">{row.requester_name}</span></td>
        <td className="max-w-xs whitespace-pre-wrap break-words">{row.reason}</td><td>{statusLabel(row.status)}</td>
        {isAdmin && <td>{row.status === 'pending' && <DecisionButtons disabled={action.busy}
          onDecision={(status) => action.submit(() => saveOperation('put', '/attendance-corrections/' + row.id + '/review', { status }), 'Correction ' + status + '.')} />}</td>}
      </tr>)}
    </RecordsTable>}
    {draft && <Modal isOpen onClose={() => !action.busy && setDraft(null)} title="Request an attendance correction">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-700">{draft.student_name} · {draft.date} · {statusLabel(draft.status)}</p>
        <Field label="Corrected status"><AttendanceSelect required excluded={draft.status} value={draft.new_status}
          onChange={(value) => setDraft({ ...draft, new_status: value })} /></Field>
        <Field label="Reason"><textarea required maxLength={1000} className={inputClass} rows={4} value={draft.reason}
          onChange={(e) => setDraft({ ...draft, reason: e.target.value })} /></Field>
        <Feedback error={action.error} />
        <button type="submit" className={primaryClass} disabled={action.busy}>Submit correction</button>
      </form>
    </Modal>}
  </div>;
}
