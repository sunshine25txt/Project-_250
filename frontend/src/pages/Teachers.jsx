import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUsersApi, createUserApi, deleteUserApi, getClassesApi, assignClassTeacherApi } from '../api';
import { Modal } from '../components/UI';
import { 
  GraduationCap, 
  UserPlus, 
  Search, 
  Trash2, 
  Mail, 
  Phone, 
  BookOpen, 
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Printer,
  X,
  Loader2 
} from 'lucide-react';

const TEACHER_RANKS = [
  'Headmaster',
  'Assistant Headmaster',
  'Senior Teacher',
  'Assistant Teacher',
];

const TEACHER_GROUPS = [...TEACHER_RANKS, 'Unspecified'];

const getTeacherRank = (teacher) => {
  const title = (teacher.designation || teacher.rank || teacher.name || '').toLowerCase();
  return TEACHER_RANKS.find((rank) => title.startsWith(rank.toLowerCase())) || 'Unspecified';
};

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => htmlEntities[character]);
export const Teachers = ({ selection }) => {
  const { isAdmin } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState('');
  const [collapsedRanks, setCollapsedRanks] = useState({
    Headmaster: true,
    'Assistant Headmaster': true,
    'Senior Teacher': true,
    'Assistant Teacher': true,
    Unspecified: true,
  });
  const [loading, setLoading] = useState(true);
  const selectedID = selection?.kind === 'teacher' ? selection.id : null;

  useEffect(() => {
    const selected = teachers.find((teacher) => teacher.id === selectedID);
    if (!selected) return;
    setSearch(selected.email || selected.name);
    setCollapsedRanks((previous) => ({ ...previous, [getTeacherRank(selected)]: false }));
  }, [selectedID, teachers]);
  const [loadError, setLoadError] = useState('');

  const allRanksCollapsed = TEACHER_GROUPS.every((r) => collapsedRanks[r]);
  const toggleRank = (rank) => {
    setCollapsedRanks((prev) => ({ ...prev, [rank]: !prev[rank] }));
  };
  const toggleAllRanks = () => {
    if (allRanksCollapsed) {
      setCollapsedRanks({});
    } else {
      const next = {};
      TEACHER_GROUPS.forEach((r) => { next[r] = true; });
      setCollapsedRanks(next);
    }
  };

  // Course Assign / Edit Modal
  const [courseModalTeacher, setCourseModalTeacher] = useState(null);
  const [courseBusyId, setCourseBusyId] = useState(null);
  const [printSemester, setPrintSemester] = useState('all');

  const handlePrintSemesterWise = () => {
    const teacherMap = new Map((Array.isArray(teachers) ? teachers : []).map((t) => [t.id, t]));
    const grouped = {};
    (Array.isArray(classes) ? classes : []).forEach((cls) => {
      const semKey = cls.name || 'General';
      if (!grouped[semKey]) grouped[semKey] = [];
      grouped[semKey].push(cls);
    });
    const sortedSemesters = Object.keys(grouped)
      .sort()
      .filter((sem) => printSemester === 'all' || sem === printSemester);

    const sectionsHtml = sortedSemesters
      .map((sem) => {
        const rows = grouped[sem]
          .map((cls) => {
            const t = teacherMap.get(cls.teacher_id);
            return `<tr>
              <td>${escapeText(cls.name)}</td>
              <td>${escapeText(cls.room || '—')}</td>
              <td>${t ? escapeText(t.name) : '<em>Unassigned</em>'}</td>
              <td>${escapeText(t?.email || '—')}</td>
              <td>${escapeText(t?.phone || '—')}</td>
            </tr>`;
          })
          .join('');
        return `
          <h3>${escapeText(sem)} (${grouped[sem].length} courses)</h3>
          <table>
            <thead>
              <tr><th>Course</th><th>Room</th><th>Teacher</th><th>Email</th><th>Phone</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        `;
      })
      .join('');

    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) return;
    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>Teacher Class Assignments</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1 { font-size: 20px; margin-bottom: 4px; }
            p.sub { color: #64748b; font-size: 12px; margin-bottom: 20px; }
            h3 { font-size: 14px; margin: 20px 0 8px; text-transform: uppercase; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #f8fafc; font-weight: 600; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h1>Teacher Class Assignments</h1>
          <p class="sub">Generated on ${new Date().toLocaleString()}</p>
          ${sectionsHtml || '<p>No classes found.</p>'}
        </body>
      </html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleToggleCourse = async (classId, teacherId) => {
    setCourseBusyId(classId);
    try {
      await assignClassTeacherApi(classId, teacherId);
      await fetchData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update course assignment');
    } finally {
      setCourseBusyId(null);
    }
  };

  // Add Teacher Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [newTeacher, setNewTeacher] = useState({
    name: '',
    rank: 'Assistant Teacher',
    email: '',
    password: '',
    phone: '',
  });

  const fetchData = async () => {
    setLoadError('');
    try {
      const [teachersData, classesData] = await Promise.all([
        getUsersApi('teacher'),
        getClassesApi(),
      ]);
      setTeachers(teachersData);
      setClasses(classesData);
    } catch (err) {
      setLoadError(err.response?.data?.error || 'Could not load teacher records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddTeacher = async (e) => {
    e.preventDefault();
    setAddError('');
    if (!newTeacher.name.trim() || !newTeacher.email.trim() || !newTeacher.password) {
      setAddError('Full name, email, and password are required');
      return;
    }
    if ([...newTeacher.password].length < 12 || new TextEncoder().encode(newTeacher.password).length > 72) {
      setAddError('Use at least 12 characters and at most 72 UTF-8 bytes');
      return;
    }
    setAddLoading(true);
    try {
      const cleanName = newTeacher.name.trim();
      const hasRankPrefix = TEACHER_RANKS.some((r) =>
        cleanName.toLowerCase().startsWith(r.toLowerCase())
      );
      const finalName = hasRankPrefix ? cleanName : `${newTeacher.rank} ${cleanName}`;
      await createUserApi({
        name: finalName,
        email: newTeacher.email.trim().toLowerCase(),
        password: newTeacher.password,
        phone: newTeacher.phone.trim(),
        role: 'teacher',
      });
      setNewTeacher({ name: '', rank: 'Assistant Teacher', email: '', password: '', phone: '' });
      setAddModalOpen(false);
      await fetchData();
    } catch (err) {
      setAddError(err.response?.data?.error || 'Failed to add faculty member');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteTeacher = async (id) => {
    if (!window.confirm('Archive this teacher account? Its academic records will be retained.')) return;
    try {
      await deleteUserApi(id);
      await fetchData();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not archive the teacher account');
    }
  };

  const filteredTeachers = teachers.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Faculty & Teachers</h2>
          <p className="text-sm text-slate-500">Manage instructors and course teaching allocations</p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={printSemester}
              onChange={(e) => setPrintSemester(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All classes</option>
              {[...new Set(classes.map((item) => item.name))].sort().map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handlePrintSemesterWise}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={() => {
                setAddError('');
                setAddModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-md shadow-brand-600/20 transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Faculty</span>
            </button>
          </div>
        )}
      </div>

      {/* Search Bar & Collapse All */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search teachers by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/80 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all shadow-sm"
          />
        </div>
        <button
          type="button"
          onClick={toggleAllRanks}
          className="px-3.5 py-2.5 bg-white border border-slate-200/80 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-sm self-start sm:self-auto"
        >
          {allRanksCollapsed ? 'Expand All' : 'Collapse All'}
        </button>
      </div>

      {/* Teachers Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        </div>
      ) : loadError ? (
        <p role="alert" className="text-sm text-rose-700">{loadError}</p>
      ) : filteredTeachers.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-slate-200">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">No teachers found</p>
        </div>
      ) : (
        <div className="space-y-8">
          {TEACHER_GROUPS.map((rank) => {
            const groupTeachers = filteredTeachers.filter(
              (t) => getTeacherRank(t) === rank
            );
            const isCollapsed = !!collapsedRanks[rank];
            return (
              <section key={rank} className="space-y-4">
                <button
                  type="button"
                  onClick={() => toggleRank(rank)}
                  className="w-full flex items-center justify-between border-b border-slate-200 pb-2 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="flex items-center gap-2">
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                      {rank}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                    {groupTeachers.length} {groupTeachers.length === 1 ? 'teacher' : 'teachers'}
                  </span>
                </button>
                {!isCollapsed && (groupTeachers.length === 0 ? (
                  <p className="text-xs text-slate-400">No teachers in this group.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {groupTeachers.map((t) => {
            const assignedClasses = classes.filter((c) => c.teacher_id === t.id);
            return (
              <div
                key={t.id}
                className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
                      {t.name[0]}
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteTeacher(t.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Archive teacher"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <h3 className="font-bold text-slate-900 text-lg">{t.name}</h3>
                  <div className="space-y-1.5 mt-2 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.email}</span>
                    </div>
                    {t.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Assigned Classes ({assignedClasses.length})
                      </p>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setCourseModalTeacher(t)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Assign / Edit</span>
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {assignedClasses.length === 0 ? (
                        <span className="text-xs text-slate-400">No classes assigned</span>
                      ) : (
                        assignedClasses.map((cls) => (
                          <span
                            key={cls.id}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700"
                          >
                            {cls.name}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}

      {/* Assign / Edit Courses Modal */}
      <Modal
        isOpen={!!courseModalTeacher}
        onClose={() => setCourseModalTeacher(null)}
        title={courseModalTeacher ? `Courses · ${courseModalTeacher.name}` : 'Assign Courses'}
        maxWidth="max-w-lg"
      >
        {courseModalTeacher && (() => {
          const teacherCourses = classes.filter((c) => c.teacher_id === courseModalTeacher.id);
          const availableCourses = classes.filter((c) => !c.teacher_id);
          return (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Assigned to {courseModalTeacher.name} ({teacherCourses.length})
                </h4>
                {teacherCourses.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No courses assigned yet.</p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {teacherCourses.map((cls) => (
                      <div key={cls.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
                        <div>
                          <p className="font-medium text-slate-800">{cls.name}</p>
                          <p className="text-xs text-slate-400">{cls.section}</p>
                        </div>
                        <button
                          type="button"
                          disabled={courseBusyId === cls.id}
                          onClick={() => handleToggleCourse(cls.id, null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Unassign</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-2">
                  Available Courses — Not Assigned ({availableCourses.length})
                </h4>
                {availableCourses.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">All courses are currently assigned to teachers.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {availableCourses.map((cls) => (
                      <div key={cls.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/40 border border-emerald-200/70 text-sm">
                        <div>
                          <p className="font-medium text-slate-800">{cls.name}</p>
                          <p className="text-xs text-slate-400">{cls.section}</p>
                        </div>
                        <button
                          type="button"
                          disabled={courseBusyId === cls.id}
                          onClick={() => handleToggleCourse(cls.id, courseModalTeacher.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-500 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Assign</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Add Teacher Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Faculty Member"
      >
        <form onSubmit={handleAddTeacher} className="space-y-4">
          {addError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
              {addError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Designation / Rank *
            </label>
            <select
              value={newTeacher.rank}
              onChange={(e) => setNewTeacher({ ...newTeacher, rank: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              {TEACHER_RANKS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Md. Habibur Rahman"
              value={newTeacher.name}
              onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Email Address *
            </label>
            <input
              type="email"
              required
              placeholder="e.g. habibur.rahman@school.com"
              value={newTeacher.email}
              onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Password (minimum 12 characters)
            </label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={newTeacher.password}
              onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Phone Number (Optional)
            </label>
            <input
              type="text"
              placeholder="+880 1711-000000"
              value={newTeacher.phone}
              onChange={(e) => setNewTeacher({ ...newTeacher, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addLoading}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-500 shadow-sm disabled:opacity-50 flex items-center gap-2"
            >
              {addLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{addLoading ? 'Saving...' : 'Save Teacher'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
