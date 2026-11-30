import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getClassesApi, getClassDetailsApi } from '../api/classes';
import { getGradesApi, recordGradeApi, deleteGradeApi } from '../api/grades';
import { Modal } from '../components/Modal';
import { Badge } from '../components/Badge';
import { 
  Award, 
  Plus, 
  Trash2, 
  BookOpen, 
  TrendingUp, 
  CheckCircle2, 
  Loader2 
} from 'lucide-react';

export const Grades = () => {
  const { user, isStudent, isAdmin, isTeacher } = useAuth();

  // Teacher / Admin State
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(false);
  const [enrolledStudents, setEnrolledStudents] = useState([]);

  // Record Grade Modal
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [newGrade, setNewGrade] = useState({
    student_id: '',
    assignment_name: '',
    score: '',
    max_score: '100',
  });

  // Student Personal State
  const [studentGrades, setStudentGrades] = useState([]);
  const [studentLoading, setStudentLoading] = useState(false);

  // Load Initial Data
  useEffect(() => {
    if (isStudent) {
      setStudentLoading(true);
      getGradesApi()
        .then((data) => setStudentGrades(data))
        .catch((err) => console.error('Failed to load grades:', err))
        .finally(() => setStudentLoading(false));
    } else {
      getClassesApi().then((data) => {
        setClasses(data);
        if (data.length > 0) {
          setSelectedClassId(data[0].id.toString());
        }
      });
    }
  }, [isStudent]);

  // Load class grades & enrolled students when class changes
  useEffect(() => {
    if (!isStudent && selectedClassId) {
      setLoading(true);
      Promise.all([
        getGradesApi({ class_id: selectedClassId }),
        getClassDetailsApi(selectedClassId),
      ])
        .then(([gradesData, classDetails]) => {
          setGrades(gradesData);
          setEnrolledStudents(classDetails.students || []);
        })
        .catch((err) => console.error('Failed to load class grades:', err))
        .finally(() => setLoading(false));
    }
  }, [isStudent, selectedClassId]);

  const handleRecordGrade = async (e) => {
    e.preventDefault();
    if (!selectedClassId || !newGrade.student_id || !newGrade.assignment_name || !newGrade.score) return;

    try {
      await recordGradeApi({
        class_id: parseInt(selectedClassId, 10),
        student_id: parseInt(newGrade.student_id, 10),
        assignment_name: newGrade.assignment_name,
        score: parseFloat(newGrade.score),
        max_score: parseFloat(newGrade.max_score || '100'),
      });
      setNewGrade({
        student_id: '',
        assignment_name: '',
        score: '',
        max_score: '100',
      });
      setRecordModalOpen(false);
      // Refresh
      const updated = await getGradesApi({ class_id: selectedClassId });
      setGrades(updated);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to record grade');
    }
  };

  const handleDeleteGrade = async (id) => {
    if (!window.confirm('Delete this grade entry?')) return;
    try {
      await deleteGradeApi(id);
      const updated = await getGradesApi({ class_id: selectedClassId });
      setGrades(updated);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete grade');
    }
  };

  const calculateGradeBadge = (score, max) => {
    const pct = (score / max) * 100;
    if (pct >= 90) return { letter: 'A', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
    if (pct >= 80) return { letter: 'B', color: 'bg-blue-100 text-blue-800 border-blue-300' };
    if (pct >= 70) return { letter: 'C', color: 'bg-amber-100 text-amber-800 border-amber-300' };
    if (pct >= 60) return { letter: 'D', color: 'bg-orange-100 text-orange-800 border-orange-300' };
    return { letter: 'F', color: 'bg-rose-100 text-rose-800 border-rose-300' };
  };

  // Student Report Card View
  if (isStudent) {
    const totalScore = studentGrades.reduce((acc, g) => acc + g.score, 0);
    const totalMax = studentGrades.reduce((acc, g) => acc + g.max_score, 0);
    const overallPct = totalMax > 0 ? ((totalScore / totalMax) * 100).toFixed(1) : '100.0';

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Academic Report Card</h2>
          <p className="text-sm text-slate-500">Your examination, test, and quiz results</p>
        </div>

        {/* Overall summary card */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-xl flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100 mb-1">
              Overall Academic Average
            </p>
            <h3 className="text-3xl font-extrabold">{overallPct}%</h3>
            <p className="text-xs text-indigo-200 mt-1">Based on {studentGrades.length} graded assignments</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
            <Award className="w-8 h-8" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          {studentLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
            </div>
          ) : studentGrades.length === 0 ? (
            <div className="text-center py-12">
              <Award className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">No grades recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-4 px-6">Class / Course</th>
                    <th className="py-4 px-6">Assessment</th>
                    <th className="py-4 px-6 text-center">Score</th>
                    <th className="py-4 px-6 text-center">Grade</th>
                    <th className="py-4 px-6 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {studentGrades.map((g) => {
                    const gradeInfo = calculateGradeBadge(g.score, g.max_score);
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-4 px-6 font-semibold text-slate-900">{g.class_name}</td>
                        <td className="py-4 px-6 text-slate-700">{g.assignment_name}</td>
                        <td className="py-4 px-6 text-center font-bold text-slate-800">
                          {g.score} <span className="text-slate-400 font-normal">/ {g.max_score}</span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${gradeInfo.color}`}>
                            {gradeInfo.letter}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right text-xs text-slate-400">
                          {new Date(g.graded_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Teacher / Admin Gradebook View
  const classAvg =
    grades.length > 0
      ? (
          grades.reduce((acc, g) => acc + (g.score / g.max_score) * 100, 0) / grades.length
        ).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Academic Gradebook</h2>
          <p className="text-sm text-slate-500">Manage assignment evaluations, test scores, and student marks</p>
        </div>

        {(isAdmin || isTeacher) && (
          <button
            onClick={() => setRecordModalOpen(true)}
            disabled={!selectedClassId || enrolledStudents.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-md shadow-brand-600/20 disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Record Grade</span>
          </button>
        )}
      </div>

      {/* Class Selector & Class Average */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-auto">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Selected Class
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.section})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Class Average</span>
            <span className="text-lg font-bold text-slate-900">{classAvg}%</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Grades Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : grades.length === 0 ? (
          <div className="text-center py-16">
            <Award className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-700 text-base">No grades recorded yet</h3>
            <p className="text-slate-500 text-sm mt-1">Click "Record Grade" to add test or assignment scores.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-6">Student</th>
                  <th className="py-4 px-6">Assessment Name</th>
                  <th className="py-4 px-6 text-center">Score</th>
                  <th className="py-4 px-6 text-center">Grade</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {grades.map((g) => {
                  const gradeInfo = calculateGradeBadge(g.score, g.max_score);
                  return (
                    <tr key={g.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-6 font-semibold text-slate-900">
                        {g.student_name}
                      </td>
                      <td className="py-4 px-6 text-slate-700">
                        {g.assignment_name}
                      </td>
                      <td className="py-4 px-6 text-center font-bold text-slate-800">
                        {g.score} <span className="text-slate-400 font-normal">/ {g.max_score}</span>
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${gradeInfo.color}`}>
                          {gradeInfo.letter}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        {(isAdmin || isTeacher) && (
                          <button
                            onClick={() => handleDeleteGrade(g.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Grade"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Grade Modal */}
      <Modal
        isOpen={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title="Record Student Grade"
      >
        <form onSubmit={handleRecordGrade} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Select Student
            </label>
            <select
              required
              value={newGrade.student_id}
              onChange={(e) => setNewGrade({ ...newGrade, student_id: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              <option value="">Select enrolled student...</option>
              {enrolledStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Assessment / Assignment Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Midterm Examination, Quiz 1, Project"
              value={newGrade.assignment_name}
              onChange={(e) => setNewGrade({ ...newGrade, assignment_name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Score Obtained
              </label>
              <input
                type="number"
                step="0.5"
                required
                min="0"
                placeholder="e.g. 92.5"
                value={newGrade.score}
                onChange={(e) => setNewGrade({ ...newGrade, score: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Max Score
              </label>
              <input
                type="number"
                step="0.5"
                required
                min="1"
                placeholder="100"
                value={newGrade.max_score}
                onChange={(e) => setNewGrade({ ...newGrade, max_score: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setRecordModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-500 shadow-sm"
            >
              Save Grade
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
