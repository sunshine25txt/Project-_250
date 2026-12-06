import React, { useState } from 'react';
import { useOperationAction, useOperationQuery, saveOperation, schoolDate } from '../api/operations';
import { Modal } from '../components/UI';
import {
  classLabel, DecisionButtons, Feedback, Field, inputClass, PageHeading, primaryClass,
  RecordsTable, secondaryClass, statusLabel,
} from '../components/OperationsUI';

const applicantFields = [
  ['name', 'Student name', 'text', 100, true], ['email', 'Email address', 'email', 150, true],
  ['phone', 'Student phone', 'tel', 30], ['date_of_birth', 'Date of birth', 'date'],
  ['gender', 'Gender', 'text', 30], ['father_name', 'Father’s name', 'text', 100],
  ['mother_name', 'Mother’s name', 'text', 100], ['guardian_phone', 'Guardian phone', 'tel', 30],
];

function ApplicationFields({ application, setApplication, intake }) {
  function update(name, value) {
    setApplication((current) => ({ ...current, [name]: value }));
  }

  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      {applicantFields.map(([name, label, type, maxLength, required]) => <Field key={name} label={label}>
        <input type={type} maxLength={maxLength} max={type === 'date' ? schoolDate() : undefined} required={required}
          value={application[name] || ''} className={inputClass} onChange={(event) => update(name, event.target.value)} />
      </Field>)}
    </div>
    <Field label="Address"><textarea value={application.address || ''} className={inputClass} rows={2} maxLength={1500}
      onChange={(event) => update('address', event.target.value)} /></Field>
    {intake && <Field label="Application notes"><textarea value={application.notes || ''} className={inputClass} rows={2} maxLength={1500}
      onChange={(event) => update('notes', event.target.value)} /></Field>}
  </>;
}

export function Admissions() {
  const [status, setStatus] = useState('');
  const [draft, setDraft] = useState(null);
  const [mode, setMode] = useState('');
  const [revision, setRevision] = useState(0);
  const records = useOperationQuery('/admissions', { status }, revision);
  const classes = useOperationQuery(mode === 'admit' ? '/classes' : '');
  const action = useOperationAction(() => {
    setDraft(null);
    setMode('');
    setRevision((value) => value + 1);
  });

  function open(nextMode, row = {}) {
    setMode(nextMode);
    setDraft(row);
  }

  function saveApplication(event) {
    event.preventDefault();
    const application = Object.fromEntries(applicantFields.map(([name]) => [name, draft[name] || '']));
    application.address = draft.address || '';
    if (mode === 'create') {
      action.submit(() => saveOperation('post', '/admissions', { ...application, notes: draft.notes || '' }), 'Application recorded.');
    } else {
      action.submit(() => saveOperation('post', '/users', {
        ...application, admission_id: draft.id, role: 'student', password: draft.password,
        class_id: Number(draft.class_id), academic_group: draft.academic_group?.trim() || 'General',
        roll_number: draft.roll_number || '', optional_subject: draft.optional_subject || '',
      }), 'Student account and class enrollment created.');
    }
  }

  function decide(status) {
    action.submit(() => saveOperation('put', '/admissions/' + draft.id + '/review', { status }),
      'Application ' + status + '.');
  }

  return <div className="space-y-4">
    <PageHeading title="Admissions"><button type="button" className={primaryClass} onClick={() => open('create')}>Record application</button></PageHeading>
    <div className="max-w-64"><Field label="Application status"><select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
      <option value="">All statuses</option>
      {['pending', 'approved', 'rejected', 'admitted'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
    </select></Field></div>
    <Feedback error={records.error || (!mode && action.error)} success={action.success} loading={records.loading} />
    {records.data && <RecordsTable columns={['Applicant', 'Guardian phone', 'Received', 'Status', 'Action']} hasRows={records.data.length > 0} empty="No applications match this status.">
      {records.data.map((row) => <tr key={row.id}>
        <td><strong className="text-slate-900">{row.name}</strong><span className="block text-xs">{row.email}</span></td>
        <td>{row.guardian_phone || '—'}</td><td>{new Date(row.created_at).toLocaleDateString('en-BD')}</td>
        <td>{statusLabel(row.status)}{row.student_id && <span className="block text-xs">Student #{row.student_id}</span>}</td>
        <td>
          <button className={secondaryClass} type="button" onClick={() => open(row.status === 'approved' ? 'admit' : 'review', row)}>
            {row.status === 'approved' ? 'Admit student' : row.status === 'pending' ? 'Review' : 'View'}
          </button>
        </td>
      </tr>)}
    </RecordsTable>}
    {mode && <Modal isOpen onClose={() => !action.busy && setMode('')} title={mode === 'create' ? 'Record application' : mode === 'admit' ? 'Admit student' : 'Application details'} maxWidth="max-w-2xl">
      {mode === 'review' ? <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {[...applicantFields, ['address', 'Address'], ['notes', 'Application notes']].map(([key, label]) => <div key={key}>
            <dt className="font-semibold text-slate-800">{label}</dt>
            <dd className="whitespace-pre-wrap break-words text-slate-600">{draft[key] || '—'}</dd>
          </div>)}
        </dl>
        <Feedback error={action.error} />
        {draft.status === 'pending' && <DecisionButtons disabled={action.busy} onDecision={decide} />}
      </div> : <form onSubmit={saveApplication} className="space-y-4">
        <ApplicationFields application={draft} setApplication={setDraft} intake={mode === 'create'} />
        {mode === 'admit' && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Class"><select required className={inputClass} value={draft.class_id || ''} onChange={(e) => setDraft({ ...draft, class_id: e.target.value })}>
            <option value="">Choose class</option>
            {classes.data?.map((row) => <option key={row.id} value={row.id}>{classLabel(row)}</option>)}
          </select></Field>
          <Field label="Initial password"><input type="password" autoComplete="new-password" required minLength={10}
            className={inputClass} value={draft.password || ''} onChange={(e) => setDraft({ ...draft, password: e.target.value })} /></Field>
          <Field label="Academic group"><input maxLength={40} className={inputClass} value={draft.academic_group || ''} onChange={(e) => setDraft({ ...draft, academic_group: e.target.value })} /></Field>
          <Field label="Roll number"><input maxLength={30} className={inputClass} value={draft.roll_number || ''} onChange={(e) => setDraft({ ...draft, roll_number: e.target.value })} /></Field>
          <Field label="Optional subject"><input maxLength={120} className={inputClass} value={draft.optional_subject || ''} onChange={(e) => setDraft({ ...draft, optional_subject: e.target.value })} /></Field>
        </div>}
        <Feedback error={action.error || classes.error} loading={classes.loading} />
        <button type="submit" className={primaryClass} disabled={action.busy || mode === 'admit' && !classes.data?.length}>
          {mode === 'create' ? 'Save application' : 'Create account and enroll'}
        </button>
      </form>}
    </Modal>}
  </div>;
}
