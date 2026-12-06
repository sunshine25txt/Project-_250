import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { schoolDate, useOperationQuery } from '../api/operations';
import {
  classLabel, Feedback, Field, inputClass, PageHeading, panelClass, RecordsTable, secondaryClass, statusLabel,
} from '../components/OperationsUI';

const currency = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' });
const attendanceHeaders = ['Class', 'Present', 'Absent', 'Late', 'Excused', 'Recorded', 'Attendance rate'];
const statuses = ['draft', 'submitted', 'approved', 'published'];

function initialFilters(summary) {
  const start = new Date();
  if (!summary) start.setDate(start.getDate() - 29);
  return { from: schoolDate(start), until: schoolDate(), class_id: '', academic_period_id: '' };
}

function percentage({ present, late, excused, total }) {
  return total > excused ? ((present + late) * 100 / (total - excused)).toFixed(1) + '%' : '0.0%';
}

function csvValue(value) {
  const text = String(value);
  const safe = typeof value === 'string' && /^[\s]*[=+\-@]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function exportAttendance(rows, filters) {
  const csv = [attendanceHeaders, ...rows.map((row) => [
    row.name, row.present, row.absent, row.late, row.excused, row.total, percentage(row),
  ])].map((row) => row.map(csvValue).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'attendance-' + filters.from + '-to-' + filters.until + '.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SchoolReports({ mode }) {
  const summary = mode === 'summary';
  const school = mode === 'school';
  const { isAdmin } = useAuth();
  const [draft, setDraft] = useState(() => initialFilters(summary));
  const [filters, setFilters] = useState(() => initialFilters(summary));
  const periods = useOperationQuery('/academic/periods');
  const classes = useOperationQuery('/classes', isAdmin ? { include_archived: true } : {});
  const report = useOperationQuery(school ? '/school-report' : '/attendance-report', filters);
  const attendance = report.data?.attendance || [];
  const attendanceTotals = attendance.reduce((result, row) => ({
    total: result.total + row.total, present: result.present + row.present, late: result.late + row.late,
    absent: result.absent + row.absent, excused: result.excused + row.excused,
  }), { total: 0, present: 0, late: 0, absent: 0, excused: 0 });

  function setPeriod(value) {
    const period = periods.data?.find(({ id }) => String(id) === value);
    setDraft((current) => {
      if (!period) return { ...current, academic_period_id: '', class_id: '' };
      const until = period.ends_on < schoolDate() ? period.ends_on : schoolDate();
      const from = period.starts_on;
      return { ...current, academic_period_id: value, class_id: '', from, until: until >= from ? until : from };
    });
  }

  return <div className="space-y-5">
    <PageHeading title={summary ? 'Attendance summary' : school ? 'School reports' : 'Attendance reports'}>
      <button type="button" className={secondaryClass} disabled={!attendance.length} onClick={() => exportAttendance(attendance, filters)}>Download attendance CSV</button>
    </PageHeading>
    <form className={panelClass + ' grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-5'} onSubmit={(event) => {
      event.preventDefault();
      setFilters(draft);
    }}>
      <Field label="Academic period"><select className={inputClass} value={draft.academic_period_id} onChange={(e) => setPeriod(e.target.value)}>
        <option value="">All periods</option>
        {periods.data?.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.starts_on}</option>)}
      </select></Field>
      <Field label="Class"><select className={inputClass} value={draft.class_id} onChange={(e) => setDraft({ ...draft, class_id: e.target.value })}>
        <option value="">All visible classes</option>
        {classes.data?.filter((row) => !draft.academic_period_id || String(row.academic_period_id) === draft.academic_period_id)
          .map((row) => <option key={row.id} value={row.id}>{classLabel(row)}</option>)}
      </select></Field>
      <Field label="From"><input type="date" required value={draft.from} className={inputClass} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></Field>
      <Field label="Through"><input type="date" required min={draft.from} value={draft.until} className={inputClass} onChange={(e) => setDraft({ ...draft, until: e.target.value })} /></Field>
      <button type="submit" className={secondaryClass}>Apply filters</button>
    </form>
    <Feedback error={report.error || classes.error || periods.error} loading={report.loading} />
    {report.data && <>
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
        <strong>{percentage(attendanceTotals)} attendance</strong>
        <span>{attendanceTotals.total} recorded entries from {filters.from} through {filters.until}</span>
      </div>
      <RecordsTable columns={attendanceHeaders} hasRows={attendance.length > 0} empty="No attendance was recorded for these filters.">
        {attendance.map((row) => <tr key={row.id}>
          <td>{row.name}</td><td>{row.present}</td><td>{row.absent}</td><td>{row.late}</td>
          <td>{row.excused}</td><td>{row.total}</td><td>{percentage(row)}</td>
        </tr>)}
      </RecordsTable>
      {school && <div className="grid gap-4 lg:grid-cols-2">
        <section className={panelClass}>
          <h2 className="mb-3 text-lg font-bold text-slate-800">Examinations</h2>
          <dl className="space-y-2">
            {statuses.map((status) => <div className="flex justify-between text-sm" key={status}>
              <dt>{statusLabel(status)}</dt><dd>{report.data.exam_counts[status] || 0}</dd>
            </div>)}
          </dl>
        </section>
        <section className={panelClass}>
          <h2 className="mb-1 text-lg font-bold text-slate-800">Fees</h2>
          <p className="mb-3 text-xs text-slate-500">Invoices issued in the selected date range and their verified payments.</p>
          <dl className="space-y-2">
            <div className="flex justify-between text-sm"><dt>Invoices issued</dt><dd>{report.data.invoices}</dd></div>
            <div className="flex justify-between text-sm"><dt>Billed</dt><dd>{currency.format(report.data.billed)}</dd></div>
            <div className="flex justify-between text-sm"><dt>Verified payments</dt><dd>{currency.format(report.data.collected)}</dd></div>
            <div className="flex justify-between text-sm"><dt>Outstanding</dt><dd>{currency.format(report.data.outstanding)}</dd></div>
          </dl>
        </section>
      </div>}
    </>}
  </div>;
}
