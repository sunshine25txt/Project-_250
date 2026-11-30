import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUsersApi, createUserApi, deleteUserApi } from '../api/users';
import { getStudentAttendanceApi } from '../api/attendance';
import { getGradesApi } from '../api/grades';
import { Modal } from '../components/Modal';
import { Badge } from '../components/Badge';
import { 
  Users, 
  UserPlus, 
  Search, 
  Trash2, 
  Eye, 
  Mail, 
  Phone, 
  Award, 
  CalendarCheck,
  Loader2 
} from 'lucide-react';

export const Students = () => {
  const { isAdmin, isTeacher } = useAuth();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Add Student Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [newStudent, setNewStudent] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });

  // Student Profile Detail Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentGrades, setStudentGrades] = useState([]);
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchStudents = async () => {
    try {
      const data = await getUsersApi('student');
      setStudents(data);
    } catch (err) {
      console.error('Failed to fetch students:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setAddError('');
    if (!newStudent.name.trim() || !newStudent.email.trim() || !newStudent.password) {
      setAddError('Full name, email, and password are required');
      return;
    }
    if (newStudent.password.length < 4) {
      setAddError('Password must be at least 4 characters long');
      return;
    }
    setAddLoading(true);
    try {
      await createUserApi({
        ...newStudent,
        name: newStudent.name.trim(),
        email: newStudent.email.trim().toLowerCase(),
        phone: newStudent.phone.trim(),
        role: 'student',
      });
      setNewStudent({ name: '', email: '', password: '', phone: '' });
      setAddModalOpen(false);
      await fetchStudents();
    } catch (err) {
      setAddError(err.response?.data?.error || 'Failed to add student');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteStudent = async (id) => {
    if (!window.confirm('Are you sure you want to delete this student?')) return;
    try {
      await deleteUserApi(id);
      await fetchStudents();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete student');
    }
  };

  const handleViewStudent = async (student) => {
    setSelectedStudent(student);
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const [grades, attendance] = await Promise.all([
        getGradesApi({ student_id: student.id }),
        getStudentAttendanceApi(student.id),
      ]);
      setStudentGrades(grades);
      setStudentAttendance(attendance);
    } catch (err) {
      console.error('Failed to load student details:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Student Directory</h2>
          <p className="text-sm text-slate-500">Track and manage student records, performance, and attendance</p>
        </div>

        {(isAdmin || isTeacher) && (
          <button
            onClick={() => {
              setAddError('');
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-md shadow-brand-600/20 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Student</span>
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search students by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/80 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all shadow-sm"
        />
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No students found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-6">Student</th>
                  <th className="py-4 px-6">Email</th>
                  <th className="py-4 px-6">Phone</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm">
                          {st.name[0]}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{st.name}</p>
                          <p className="text-xs text-slate-400">ID: #{st.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{st.email}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-slate-600">
                      {st.phone ? (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{st.phone}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleViewStudent(st)}
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                          title="View Records"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => handleDeleteStudent(st.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Student"
      >
        <form onSubmit={handleAddStudent} className="space-y-4">
          {addError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
              {addError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Liam Wilson"
              value={newStudent.name}
              onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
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
              placeholder="e.g. liam.wilson@school.com"
              value={newStudent.email}
              onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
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
              value={newStudent.password}
              onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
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
              value={newStudent.phone}
              onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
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
              <span>{addLoading ? 'Saving...' : 'Save Student'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Academic & Attendance Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedStudent ? `${selectedStudent.name}'s Profile` : 'Student Details'}
        maxWidth="max-w-2xl"
      >
        {detailLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-800 text-base">{selectedStudent?.name}</h4>
                <p className="text-xs text-slate-500">{selectedStudent?.email}</p>
              </div>
              <Badge variant="student">Student</Badge>
            </div>

            {/* Grades Overview */}
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-brand-500" />
                <span>Recorded Grades</span>
              </h5>
              {studentGrades.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No grades recorded yet.</p>
              ) : (
                <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100">
                  {studentGrades.map((g) => (
                    <div key={g.id} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{g.assignment_name}</p>
                        <p className="text-slate-400">{g.class_name}</p>
                      </div>
                      <span className="font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                        {g.score} / {g.max_score}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attendance Overview */}
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-emerald-500" />
                <span>Recent Attendance</span>
              </h5>
              {studentAttendance.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No attendance records found.</p>
              ) : (
                <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {studentAttendance.slice(0, 8).map((a) => (
                    <div key={a.id} className="p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-slate-700">{a.date}</span>
                        {a.remarks && <span className="text-slate-400 ml-2">({a.remarks})</span>}
                      </div>
                      <Badge variant={a.status}>{a.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
