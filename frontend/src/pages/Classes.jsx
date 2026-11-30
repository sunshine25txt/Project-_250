import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  getClassesApi, 
  getClassDetailsApi, 
  createClassApi, 
  deleteClassApi, 
  enrollStudentApi, 
  removeStudentApi 
} from '../api/classes';
import { getUsersApi } from '../api/users';
import { Modal } from '../components/Modal';
import { Badge } from '../components/Badge';
import { 
  BookOpen, 
  Plus, 
  Users, 
  Calendar, 
  MapPin, 
  Trash2, 
  UserPlus, 
  UserMinus, 
  Loader2,
  GraduationCap
} from 'lucide-react';

export const Classes = () => {
  const { isAdmin, isTeacher } = useAuth();
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create Class Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newClass, setNewClass] = useState({
    name: '',
    section: '',
    teacher_id: '',
    room: '',
    schedule: '',
  });

  // Details & Enrollment Modal
  const [selectedClass, setSelectedClass] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedStudentToEnroll, setSelectedStudentToEnroll] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  const fetchClasses = async () => {
    try {
      const data = await getClassesApi();
      setClasses(data);
    } catch (err) {
      console.error('Error fetching classes:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      if (isAdmin || isTeacher) {
        const [teachersData, studentsData] = await Promise.all([
          getUsersApi('teacher'),
          getUsersApi('student'),
        ]);
        setTeachers(teachersData);
        setAllStudents(studentsData);
      }
    } catch (err) {
      console.error('Error fetching teachers/students:', err);
    }
  };

  useEffect(() => {
    fetchClasses();
    loadDependencies();
  }, []);

  const handleCreateClass = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: newClass.name,
        section: newClass.section,
        room: newClass.room,
        schedule: newClass.schedule,
        teacher_id: newClass.teacher_id ? parseInt(newClass.teacher_id, 10) : null,
      };
      await createClassApi(payload);
      setNewClass({ name: '', section: '', teacher_id: '', room: '', schedule: '' });
      setCreateModalOpen(false);
      await fetchClasses();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to create class');
    }
  };

  const handleDeleteClass = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this class? This will also remove all enrollments and attendance records.')) return;
    try {
      await deleteClassApi(id);
      await fetchClasses();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete class');
    }
  };

  const handleOpenDetails = async (classItem) => {
    setModalLoading(true);
    setDetailsModalOpen(true);
    try {
      const details = await getClassDetailsApi(classItem.id);
      setSelectedClass(details);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to load class details');
      setDetailsModalOpen(false);
    } finally {
      setModalLoading(false);
    }
  };

  const handleEnrollStudent = async (e) => {
    e.preventDefault();
    if (!selectedStudentToEnroll || !selectedClass) return;
    try {
      await enrollStudentApi(selectedClass.id, parseInt(selectedStudentToEnroll, 10));
      setSelectedStudentToEnroll('');
      const updated = await getClassDetailsApi(selectedClass.id);
      setSelectedClass(updated);
      await fetchClasses();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to enroll student');
    }
  };

  const handleRemoveStudent = async (studentId) => {
    if (!window.confirm('Remove this student from the class?')) return;
    try {
      await removeStudentApi(selectedClass.id, studentId);
      const updated = await getClassDetailsApi(selectedClass.id);
      setSelectedClass(updated);
      await fetchClasses();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to remove student');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Academic Classes</h2>
          <p className="text-sm text-slate-500">Manage courses, schedules, and student enrollments</p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-md shadow-brand-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create Class</span>
          </button>
        )}
      </div>

      {/* Classes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {classes.map((c) => (
          <div
            key={c.id}
            onClick={() => handleOpenDetails(c)}
            className="group relative bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-xl hover:border-brand-200 transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider bg-brand-50 text-brand-700 border border-brand-200">
                  {c.section}
                </span>

                {isAdmin && (
                  <button
                    onClick={(e) => handleDeleteClass(c.id, e)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete Class"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <h3 className="text-lg font-bold text-slate-900 group-hover:text-brand-600 transition-colors mb-2">
                {c.name}
              </h3>

              <div className="space-y-2 text-xs text-slate-500 mb-6">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-700">
                    {c.teacher_name || 'No teacher assigned'}
                  </span>
                </div>
                {c.room && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <span>{c.room}</span>
                  </div>
                )}
                {c.schedule && (
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span>{c.schedule}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Users className="w-4 h-4 text-brand-500" />
                <span>{c.student_count || 0} Students Enrolled</span>
              </div>
              <span className="text-xs font-bold text-brand-600 group-hover:translate-x-0.5 transition-transform">
                View Roster &rarr;
              </span>
            </div>
          </div>
        ))}
      </div>

      {classes.length === 0 && (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200/80">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-700 text-lg">No classes found</h3>
          <p className="text-slate-500 text-sm mt-1">Get started by creating your first academic class.</p>
        </div>
      )}

      {/* Create Class Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add New Academic Class"
      >
        <form onSubmit={handleCreateClass} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Course / Class Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Advanced Calculus"
              value={newClass.name}
              onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Section / Grade
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Grade 10 - Section A"
              value={newClass.section}
              onChange={(e) => setNewClass({ ...newClass, section: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Assigned Teacher
            </label>
            <select
              value={newClass.teacher_id}
              onChange={(e) => setNewClass({ ...newClass, teacher_id: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
            >
              <option value="">Select a teacher (Optional)</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Room / Lab
              </label>
              <input
                type="text"
                placeholder="e.g. Science Lab 2"
                value={newClass.room}
                onChange={(e) => setNewClass({ ...newClass, room: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Schedule
              </label>
              <input
                type="text"
                placeholder="e.g. Mon, Wed 10:00 AM"
                value={newClass.schedule}
                onChange={(e) => setNewClass({ ...newClass, schedule: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-500 shadow-sm"
            >
              Create Class
            </button>
          </div>
        </form>
      </Modal>

      {/* Class Details & Roster Modal */}
      <Modal
        isOpen={detailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        title={selectedClass ? `${selectedClass.name} (${selectedClass.section})` : 'Class Details'}
        maxWidth="max-w-2xl"
      >
        {modalLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : selectedClass ? (
          <div className="space-y-6">
            {/* Class Info Box */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">Instructor:</span>
                <span className="font-bold text-slate-800">{selectedClass.teacher_name || 'None'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Room:</span>
                <span className="font-bold text-slate-800">{selectedClass.room || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Schedule:</span>
                <span className="font-bold text-slate-800">{selectedClass.schedule || 'N/A'}</span>
              </div>
            </div>

            {/* Enroll Student Form (for Admin or Teacher) */}
            {(isAdmin || isTeacher) && (
              <form onSubmit={handleEnrollStudent} className="flex gap-2">
                <select
                  required
                  value={selectedStudentToEnroll}
                  onChange={(e) => setSelectedStudentToEnroll(e.target.value)}
                  className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
                >
                  <option value="">Enroll a student to this class...</option>
                  {allStudents
                    .filter((s) => !selectedClass.students?.some((enrolled) => enrolled.id === s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.email})
                      </option>
                    ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Enroll</span>
                </button>
              </form>
            )}

            {/* Student Roster Table */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-slate-800">
                  Enrolled Students ({selectedClass.students?.length || 0})
                </h4>
              </div>

              {selectedClass.students?.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6 bg-slate-50/50 rounded-xl">
                  No students currently enrolled in this class.
                </p>
              ) : (
                <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100">
                  {selectedClass.students?.map((student) => (
                    <div
                      key={student.id}
                      className="p-3 flex items-center justify-between hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center font-bold text-xs">
                          {student.name[0]}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{student.name}</p>
                          <p className="text-xs text-slate-400">{student.email}</p>
                        </div>
                      </div>

                      {(isAdmin || isTeacher) && (
                        <button
                          onClick={() => handleRemoveStudent(student.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Remove from class"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
