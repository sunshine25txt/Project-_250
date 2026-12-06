import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getClassesApi, getUsersApi } from '../api';
import { getAcademicPeriods, getAcademicYears, requestError } from '../api/academic';
import {
  createFeeSchedule, generateFeeInvoices, issueFeeInvoice, listFeeInvoices,
  listFeeSchedules, reviewFeeTransfer, submitFeeTransfer,
} from '../api/fees';

const transferInstructions = import.meta.env.VITE_FEE_PAYMENT_INSTRUCTIONS ||
  'Contact the school office for approved bank or mobile money account details.';
const money = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' });
const paymentDate = new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium' });
const formatMoney = (value) => money.format(value);
const formatDate = (date) => date ? paymentDate.format(new Date(date)) : '—';
const panel = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5';
const input = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const button = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50';
const status = {
  due: ['Due', 'bg-amber-50 text-amber-700'],
  verification_pending: ['Awaiting verification', 'bg-blue-50 text-blue-700'],
  paid: ['Paid', 'bg-emerald-50 text-emerald-700'],
};
const paymentStatus = { pending: 'Awaiting verification', verified: 'Verified', rejected: 'Rejected' };
function PeriodOptions({ periods, years }) {
  return periods.map((period) => <option key={period.id} value={period.id}>
    {years.find((year) => year.id === period.academic_year_id)?.name} · {period.name}
  </option>);
}

function FeeFields() {
  return <>
    <label className="text-sm font-medium">Fee title<input className={input} name="title" maxLength={120} required /></label>
    <label className="text-sm font-medium">Amount (BDT)
      <input className={input} name="amount" type="number" min="0.01" max="9999999999.99" step="0.01" required />
    </label>
    <label className="text-sm font-medium">Description
      <input className={input} name="description" maxLength={1000} />
    </label>
  </>;
}

function InvoiceCreation({ students, periods, years, busy, runAction }) {
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const created = await runAction(() => issueFeeInvoice({
      ...values,
      student_id: Number(values.student_id),
      academic_period_id: Number(values.academic_period_id),
      amount: Number(values.amount),
    }), () => 'Invoice issued.');
    if (created) form.reset();
  };

  return <form className={panel} onSubmit={submit}>
    <h2 className="font-semibold text-slate-900">Issue a student invoice</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm font-medium">Student
        <select className={input} name="student_id" required>
          <option value="">Choose a student</option>
          {students.filter((student) => !student.archived_at).map((student) => (
            <option key={student.id} value={student.id}>{student.name} · {student.email}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">Academic period
        <select className={input} name="academic_period_id">
          <option value="">General fee</option>
          <PeriodOptions periods={periods} years={years} />
        </select>
      </label>
      <label className="text-sm font-medium">Due date<input className={input} name="due_date" type="date" /></label>
      <FeeFields />
    </div>
    <button className={button} disabled={busy}>Issue invoice</button>
  </form>;
}

function ScheduleManager({ schedules, classes, periods, years, busy, runAction }) {
  const [periodID, setPeriodID] = useState('');
  const [editing, setEditing] = useState(false);
  const period = periods.find((item) => String(item.id) === periodID);

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const created = await runAction(() => createFeeSchedule({
      ...values,
      class_id: Number(values.class_id),
      academic_period_id: Number(periodID),
      amount: Number(values.amount),
    }), () => 'Fee schedule saved.');
    if (created) {
      form.reset();
      setPeriodID('');
      setEditing(false);
    }
  };

  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold text-slate-900">Fee schedules</h2>
      <button type="button" className={secondary} disabled={busy} onClick={() => setEditing(!editing)}>
        {editing ? 'Close schedule form' : 'New schedule'}
      </button>
    </div>
    {editing && <form className="space-y-4 rounded-xl bg-slate-50 p-4" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-medium">Academic period
          <select className={input} value={periodID} onChange={(event) => setPeriodID(event.target.value)} required>
            <option value="">Choose a period</option>
            <PeriodOptions periods={periods} years={years} />
          </select>
        </label>
        <label className="text-sm font-medium">Class
          <select className={input} name="class_id" key={periodID}>
            <option value="">All classes in period</option>
            {classes.filter((item) => String(item.academic_period_id) === periodID).map((item) => (
              <option key={item.id} value={item.id}>{item.name} {item.section}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Enrollment cutoff
          <input className={input} name="enrollment_date" type="date" min={period?.starts_on} max={period?.ends_on} required />
        </label>
        <FeeFields />
        <label className="text-sm font-medium">Due date<input className={input} name="due_date" type="date" min={period?.starts_on} required /></label>
      </div>
      <p className="text-sm text-slate-600">Invoices use the students enrolled on the cutoff date.</p>
      <button className={button} disabled={busy}>Save schedule</button>
    </form>}
    {!schedules.length && <p className="text-sm text-slate-500">No fee schedules have been created.</p>}
    {schedules.map((schedule) => (
      <article key={schedule.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div>
          <h3 className="font-medium text-slate-900">{schedule.title} · {formatMoney(schedule.amount)}</h3>
          <p className="text-sm text-slate-500">
            {schedule.academic_year_name}, {schedule.period_name} · {schedule.class_name || 'All classes'} · Cutoff {schedule.enrollment_date} · Due {schedule.due_date}
          </p>
          <p className="text-sm text-slate-500">{schedule.invoice_count} invoices generated</p>
        </div>
        <button type="button" className={button} disabled={busy} onClick={() => runAction(
          () => generateFeeInvoices(schedule.id),
          ({ created, eligible }) => `Created ${created} of ${eligible} eligible invoices. ${eligible - created} already existed.`
        )}>Generate invoices</button>
      </article>
    ))}
  </section>;
}

function InvoiceCard({ fee, isAdmin, busy, runAction }) {
  const [reviewNote, setReviewNote] = useState('');
  const pending = fee.payments.find((payment) => payment.status === 'pending');
  const label = status[fee.status];
  const period = fee.period_name ? `${fee.academic_year_name}, ${fee.period_name}` : fee.semester_name || 'General fee';
  const review = async (result) => {
    const reviewed = await runAction(
      () => reviewFeeTransfer(fee.id, pending.id, result, reviewNote),
      () => result === 'paid' ? 'Payment verified.' : 'Payment rejected. The invoice is due again.'
    );
    if (reviewed) setReviewNote('');
  };
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const reference = new FormData(form).get('reference');
    const submitted = await runAction(() => submitFeeTransfer(fee.id, reference), () => 'Transfer reference submitted for review.');
    if (submitted) form.reset();
  };

  return <article className="grid gap-4 border-t border-slate-100 py-4 lg:grid-cols-[minmax(0,1fr)_auto]">
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-slate-900">{fee.title}</h3>
        {label && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${label[1]}`}>{label[0]}</span>}
      </div>
      {isAdmin && <p className="text-sm text-slate-500">{fee.student_name} · {fee.student_email}</p>}
      <p className="text-sm text-slate-600">{period} · {fee.due_date ? `Due ${fee.due_date}` : 'No due date'} · <strong>{formatMoney(fee.amount)}</strong></p>
      {fee.description && <p className="text-sm text-slate-600">{fee.description}</p>}
      {pending && <p className="break-all text-sm text-slate-600">Transfer reference <strong>{pending.reference || '—'}</strong></p>}
      {fee.payments.length > 0 && (
        <details className="text-sm text-slate-700">
          <summary className="cursor-pointer font-medium">Payment history</summary>
          <ul className="mt-2 space-y-2">
            {fee.payments.map((payment) => (
              <li key={payment.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <span className="break-all font-medium">{payment.reference || 'Reference unavailable'}</span>
                {' · '}{formatMoney(payment.amount)}{' · '}{paymentStatus[payment.status]}
                <div className="text-xs text-slate-600">Submitted {formatDate(payment.submitted_at)}
                  {payment.reviewed_at && ` · Reviewed ${formatDate(payment.reviewed_at)}`}
                </div>
                {payment.review_note && <p className="mt-1">{payment.review_note}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
    {isAdmin && pending && <div className="space-y-2">
      <label className="text-sm font-medium">Review note
        <input className={input} maxLength={300} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />
      </label>
      <div className="flex gap-2">
        <button type="button" className={button} disabled={busy} onClick={() => review('paid')}>Verify payment</button>
        <button type="button" className={secondary} disabled={busy} onClick={() => review('due')}>Reject</button>
      </div>
    </div>}
    {!isAdmin && fee.status === 'due' && <form className="space-y-2" onSubmit={submit}>
      <label className="text-sm font-medium">Transfer reference
        <input className={input} name="reference" minLength={4} maxLength={120} required />
      </label>
      <button className={button} disabled={busy}>Submit reference</button>
    </form>}
  </article>;
}

export function Fees() {
  const { isAdmin } = useAuth();
  const [fees, setFees] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [adminData, setAdminData] = useState({ classes: [], students: [], periods: [], years: [] });
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    listFeeInvoices(controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setFees(rows || []); })
      .catch((failure) => { if (!controller.signal.aborted) setError(requestError(failure, 'Could not load invoices.')); });
    if (isAdmin) {
      Promise.all([listFeeSchedules(controller.signal), getAcademicYears(controller.signal), getAcademicPeriods(controller.signal),
        getUsersApi('student'), getClassesApi({ include_archived: true })])
        .then(([saved, years, periods, students, classes]) => {
          if (controller.signal.aborted) return;
          setSchedules(saved || []);
          setAdminData({ years: years || [], periods: periods || [], students: students || [], classes: classes || [] });
        })
        .catch((failure) => { if (!controller.signal.aborted) setError(requestError(failure, 'Could not load fee management data.')); });
    }
    return () => controller.abort();
  }, [isAdmin]);

  const runAction = async (action, successMessage) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      setNotice(successMessage(result));
      try {
        const [rows, saved] = await Promise.all([listFeeInvoices(), isAdmin ? listFeeSchedules() : Promise.resolve([])]);
        setFees(rows || []);
        setSchedules(saved || []);
      } catch (failure) {
        setError(requestError(failure, 'Changes were saved, but the list could not be refreshed.'));
      }
      return true;
    } catch (failure) {
      setError(requestError(failure, 'The fee request could not be completed.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const totals = (fees || []).reduce((current, fee) => {
    const cents = Math.round(fee.amount * 100);
    current.total += cents;
    current[fee.status === 'paid' ? 'paid' : 'outstanding'] += cents;
    return current;
  }, { total: 0, paid: 0, outstanding: 0 });
  const visible = (fees || []).filter((fee) => !filter || fee.status === filter);

  return <div className="space-y-6">
    <h1 className="text-2xl font-bold text-slate-900">{isAdmin ? 'Fees and payments' : 'My fees and payments'}</h1>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {fees !== null && <div className="grid gap-4 sm:grid-cols-3">
      {[['Total invoiced', totals.total], ['Paid', totals.paid], ['Outstanding across all periods', totals.outstanding]].map(([label, cents]) => (
        <div key={label} className={panel}>
          <span className="text-sm text-slate-600">{label}</span>
          <p className="text-2xl font-semibold text-slate-900">{formatMoney(cents / 100)}</p>
        </div>
      ))}
    </div>}
    {isAdmin ? <>
      <InvoiceCreation {...adminData} busy={busy} runAction={runAction} />
      <ScheduleManager {...adminData} schedules={schedules} busy={busy} runAction={runAction} />
    </> : <section className={panel}>
      <h2 className="font-semibold text-slate-900">Pay by transfer</h2>
      <p className="whitespace-pre-wrap text-sm text-slate-600">{transferInstructions}</p>
      <p className="text-sm text-slate-600">Submit the reference after making the transfer. The school reviews it before marking the invoice paid.</p>
    </section>}
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Invoices</h2>
        <label className="text-sm font-medium">Payment status
          <select className={input} value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">All invoices</option>
            {Object.entries(status).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      {fees === null && !error && <p role="status" className="text-sm text-slate-500">Loading invoices…</p>}
      {fees !== null && !visible.length && <p className="text-sm text-slate-500">No invoices match this view.</p>}
      {visible.map((fee) => <InvoiceCard key={fee.id} fee={fee} isAdmin={isAdmin} busy={busy} runAction={runAction} />)}
    </section>
  </div>;
}
