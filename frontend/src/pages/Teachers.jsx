import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUsersApi, createUserApi, deleteUserApi } from '../api/users';
import { getClassesApi } from '../api/classes';
import { Modal } from '../components/Modal';
import { Badge } from '../components/Badge';
import { 
  GraduationCap, 
  UserPlus, 
  Search, 
  Trash2, 
  Mail, 
  Phone, 
  BookOpen, 
  Loader2 
} from 'lucide-react';

export const Teachers = () => {
  const { isAdmin } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Add Teacher Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [newTeacher, setNewTeacher] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });

  const fetchData = async () => {
    try {
      const [teachersData, classesData] = await Promise.all([
        getUsersApi('teacher'),
        getClassesApi(),
      ]);
      setTeachers(teachersData);
      setClasses(classesData);
    } catch (err) {
      console.error('Failed to fetch teachers:', err);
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
    if (newTeacher.password.length < 4) {
      setAddError('Password must be at least 4 characters long');
      return;
    }
    setAddLoading(true);
    try {
      await createUserApi({
        ...newTeacher,
        name: newTeacher.name.trim(),
        email: newTeacher.email.trim().toLowerCase(),
        phone: newTeacher.phone.trim(),
        role: 'teacher',
      });
      setNewTeacher({ name: '', email: '', password: '', phone: '' });
      setAddModalOpen(false);
      await fetchData();
    } catch (err) {
      setAddError(err.response?.data?.error || 'Failed to add faculty member');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteTeacher = async (id) => {
    if (!window.confirm('Are you sure you want to delete this faculty member?')) return;
    try {
      await deleteUserApi(id);
      await fetchData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete faculty member');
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
        )}
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search teachers by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/80 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all shadow-sm"
        />
      </div>

      {/* Teachers Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        </div>
      ) : filteredTeachers.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-slate-200">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">No teachers found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTeachers.map((t) => {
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
                        title="Delete Teacher"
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
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Assigned Classes ({assignedClasses.length})
                    </p>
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
      )}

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
              Full Name & Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Prof. Alan Turing"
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
              placeholder="e.g. alan.turing@school.com"
              value={newTeacher.email}
              onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Password * (min 8 characters)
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
              placeholder="+1 (555) 000-0000"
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
