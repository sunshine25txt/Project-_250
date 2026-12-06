import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Modal } from '../components/UI';
import { useAuth } from '../context/AuthContext';

const roleLabels = { admin: 'Administrator', teacher: 'Teacher', student: 'Student' };
const pageSize = 50;
const fieldClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const buttonClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-50';
const primaryClass = 'rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';

function accountStatus(account) {
  if (account.archived_at) return 'Archived';
  if (account.teacher_requested_at || account.student_requested_at) return 'Approval pending';
  return account.is_active ? 'Active' : 'Deactivated';
}

export function Accounts() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ query: '', status: '', offset: 0 });
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [listError, setListError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [role, setRole] = useState('');
  const [active, setActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setListError('');
    setResult(null);
    api.get('/accounts', { params: filters, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch((error) => {
        if (!controller.signal.aborted) setListError(error.response?.data?.error || 'Could not load accounts.');
      });
    return () => controller.abort();
  }, [filters, revision]);

  function edit(account) {
    setEditing(account);
    setRole(account.role);
    setActive(account.is_active);
    setSaveError('');
    setNotice('');
  }

  async function save(change, message) {
    if (saving) return;
    setSaving(true);
    setSaveError('');
    try {
      await api.patch('/accounts/' + editing.id, change);
      setEditing(null);
      setNotice(message);
      setRevision((version) => version + 1);
    } catch (error) {
      setSaveError(error.response?.data?.error || 'Could not save account changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Accounts</h1>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters((current) => ({ ...current, query: search, offset: 0 }));
        }}
      >
        <label className="grid gap-1 text-sm text-slate-700">
          Name or email
          <input className={fieldClass} value={search} maxLength={150} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm text-slate-700">
          Status
          <select
            className={fieldClass}
            value={filters.status}
            onChange={(event) => setFilters({ query: search, status: event.target.value, offset: 0 })}
          >
            <option value="">All accounts</option>
            <option value="pending">Pending registrations</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <button className={buttonClass} type="submit">Search</button>
      </form>

      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {listError ? (
        <p role="alert" className="text-sm text-red-700">{listError}</p>
      ) : !result ? (
        <p role="status" className="text-sm text-slate-600">Loading accounts…</p>
      ) : result.items.length === 0 ? (
        <p className="text-sm text-slate-600">No accounts match these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th scope="col" className="p-3">Account</th>
                <th scope="col" className="p-3">Role</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((account) => (
                <tr key={account.id} className="border-t border-slate-200">
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{account.name}</div>
                    <div className="break-all text-slate-600">{account.email}</div>
                  </td>
                  <td className="p-3">{account.teacher_requested_at ? 'Teacher applicant' : roleLabels[account.role]}</td>
                  <td className="p-3">{accountStatus(account)}</td>
                  <td className="p-3 text-right">
                    {!account.archived_at && account.id !== user.id && (
                      <button className={buttonClass} type="button" onClick={() => edit(account)}>
                        {account.teacher_requested_at || account.student_requested_at ? 'Review' : 'Manage'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(filters.offset > 0 || result?.has_more) && (
        <nav aria-label="Account pages" className="flex gap-3">
          <button
            type="button"
            className={buttonClass}
            disabled={filters.offset === 0 || !result}
            onClick={() => setFilters({ ...filters, offset: filters.offset - pageSize })}
          >
            Previous
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={!result?.has_more}
            onClick={() => setFilters({ ...filters, offset: filters.offset + pageSize })}
          >
            Next
          </button>
        </nav>
      )}

      <Modal isOpen={!!editing} onClose={() => { if (!saving) setEditing(null); }} title={editing?.name}>
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (editing.teacher_requested_at) {
                save({ approve_teacher: true }, 'Teacher request approved.');
              } else if (editing.student_requested_at) {
                save({ approve_student: true }, 'Student account approved.');
              } else {
                save({ role, is_active: active }, 'Account updated.');
              }
            }}
          >
            <p className="break-all text-sm text-slate-600">{editing.email}</p>
            {editing.teacher_requested_at ? (
              <p className="text-sm text-slate-700">Approve this account to grant teacher access. Assign its classes from the Teachers page.</p>
            ) : editing.student_requested_at ? (
              <p className="text-sm text-slate-700">Enroll the student in a class before approving sign-in.</p>
            ) : (
              <>
                <label className="grid gap-1 text-sm text-slate-700">
                  Role
                  <select className={fieldClass} value={role} onChange={(event) => setRole(event.target.value)}>
                    {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
                  Account can sign in
                </label>
              </>
            )}
            {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
            <div className="flex justify-end gap-2">
              {editing.teacher_requested_at && (
                <button
                  className={buttonClass}
                  type="button"
                  disabled={saving}
                  onClick={() => save({ is_active: false }, 'Teacher request declined.')}
                >
                  Decline
                </button>
              )}
              <button className={primaryClass} type="submit" disabled={saving}>
                {saving ? 'Saving…' : editing.teacher_requested_at || editing.student_requested_at ? 'Approve account' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}

export default Accounts;
