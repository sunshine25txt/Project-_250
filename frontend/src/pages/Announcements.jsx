import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { operationMessage, saveOperation, useOperationAction, useOperationQuery } from '../api/operations';
import { announcementsChanged } from '../components/Navbar';
import { Modal } from '../components/UI';
import { Feedback, Field, inputClass, PageHeading, panelClass, primaryClass, secondaryClass } from '../components/OperationsUI';

const audienceLabels = { all: 'Everyone', admin: 'Administrators', teacher: 'Teachers', student: 'Students', class: 'Students in one class' };
const pageSize = 20;

export function Announcements({ selection }) {
  const { user, isAdmin, isTeacher } = useAuth();
  const selectedID = selection?.kind === 'announcement' ? selection.id : 0;
  const [focus, setFocus] = useState(selectedID);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState(null);
  const [archive, setArchive] = useState(null);
  const [readError, setReadError] = useState('');
  const rows = useOperationQuery('/announcements', { limit: pageSize, offset, id: focus || '' }, revision);
  const classAudience = draft?.audience === 'class';
  const classes = useOperationQuery(classAudience ? '/announcements/classes' : '');
  const classSelected = classes.data?.some((item) => item.id === draft?.class_id);
  const action = useOperationAction(() => {
    setDraft(null);
    setArchive(null);
    setRevision((value) => value + 1);
    announcementsChanged();
  });

  useEffect(() => {
    setFocus(selectedID);
    setOffset(0);
  }, [selectedID]);

  useEffect(() => {
    if (!focus) return;
    let active = true;
    setReadError('');
    saveOperation('put', '/announcements/' + focus + '/read').then(() => {
      if (active) {
        setRevision((value) => value + 1);
        announcementsChanged();
      }
    }).catch((error) => {
      if (active && error.response?.status !== 404) setReadError(operationMessage(error));
    });
    return () => { active = false; };
  }, [focus]);

  function submit(event) {
    event.preventDefault();
    const { title, content, category, audience } = draft;
    const notice = { title, content, category, audience };
    if (classAudience) {
      if (!classSelected) return;
      notice.class_id = draft.class_id;
    }
    action.submit(() => saveOperation(draft.id ? 'put' : 'post', draft.id ? '/announcements/' + draft.id : '/announcements', notice),
      'Announcement saved.');
  }

  return <div className="space-y-4">
    <PageHeading title="Announcements">
      <div className="flex flex-wrap gap-2">
        {focus > 0 && <button type="button" className={secondaryClass} onClick={() => setFocus(0)}>All announcements</button>}
        {(isAdmin || isTeacher) && <button type="button" className={primaryClass} onClick={() => setDraft({ title: '', content: '', category: 'General', audience: isAdmin ? 'all' : 'class' })}>New announcement</button>}
      </div>
    </PageHeading>
    <Feedback error={rows.error || readError || (!draft && !archive && action.error)} loading={rows.loading} success={action.success} />
    {rows.data?.length === 0 && <p className={panelClass + ' text-sm text-slate-500'}>{focus ? 'This announcement is no longer available.' : 'No announcements have been published for this audience.'}</p>}
    {rows.data?.map((row) => {
      const canEdit = isAdmin || isTeacher && row.author_id === user.id && ['teacher', 'class'].includes(row.audience);
      return <article className={panelClass + ' space-y-2'} key={row.id}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-800">{row.title}</h2>
          <div className="flex gap-2">
            {!row.read && !focus && <button type="button" className={secondaryClass} onClick={() => setFocus(row.id)}>Mark read</button>}
            {canEdit && <>
              <button type="button" className={secondaryClass} onClick={() => setDraft(row)}>Edit</button>
              <button type="button" className={secondaryClass} onClick={() => setArchive(row)}>Archive</button>
            </>}
          </div>
        </div>
        <div className="text-xs text-slate-500">{[row.category, row.audience === 'class' ? row.class_name : audienceLabels[row.audience], row.author_name, new Date(row.created_at).toLocaleDateString('en-BD')].filter(Boolean).join(' · ')}</div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{row.content}</p>
      </article>;
    })}
    {!focus && (offset > 0 || rows.data?.length === pageSize) && <div className="flex gap-2">
      <button type="button" className={secondaryClass} disabled={!offset} onClick={() => setOffset((value) => value - pageSize)}>Previous</button>
      <button type="button" className={secondaryClass} disabled={rows.data?.length !== pageSize} onClick={() => setOffset((value) => value + pageSize)}>Next</button>
    </div>}
    {draft && <Modal isOpen onClose={() => !action.busy && setDraft(null)} title={draft.id ? 'Edit announcement' : 'New announcement'}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Title"><input className={inputClass} required maxLength={200} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category"><input className={inputClass} required maxLength={50} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></Field>
          <Field label="Audience"><select className={inputClass} value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value, class_id: null })}>
            {Object.entries(audienceLabels).filter(([id]) => isAdmin || id === 'teacher' || id === 'class').map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></Field>
        </div>
        {classAudience && <Field label="Class">
          <select className={inputClass} required disabled={!classes.data?.length} value={classSelected ? draft.class_id : ''} onChange={(e) => setDraft({ ...draft, class_id: Number(e.target.value) })}>
            <option value="">{classes.loading ? 'Loading classes…' : 'Choose a class'}</option>
            {classes.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {classes.data?.length === 0 && <span className="text-sm text-slate-600">{isTeacher ? 'You have no current class assignments.' : 'There are no current classes.'}</span>}
        </Field>}
        <Field label="Message"><textarea className={inputClass} rows={6} required maxLength={5000} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} /></Field>
        <Feedback error={action.error || classes.error} />
        <button type="submit" className={primaryClass} disabled={action.busy || (classAudience && !classSelected)}>Save announcement</button>
      </form>
    </Modal>}
    {archive && <Modal isOpen onClose={() => !action.busy && setArchive(null)} title="Archive announcement">
      <div className="space-y-3">
        <p className="text-sm text-slate-700">Archive “{archive.title}”?</p>
        <Feedback error={action.error} />
        <button type="button" className={primaryClass} disabled={action.busy} onClick={() => action.submit(() => saveOperation('delete', '/announcements/' + archive.id), 'Announcement archived.')}>Archive</button>
      </div>
    </Modal>}
  </div>;
}
