import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getClassesApi } from '../api/classes';
import { 
  getClassAttendanceApi, 
  saveAttendanceApi, 
  getMyAttendanceApi 
} from '../api/attendance';
import { Badge } from '../components/Badge';
import { 
  CalendarCheck, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  HelpCircle, 
  Save, 
  Calendar, 
  Loader2,
  Check
} from 'lucide-react';

export const Attendance = () => {
  const { user, isStudent } = useAuth();
  
  // Faculty/Admin State
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Student Personal State
  const [studentHistory, setStudentHistory] = useState([]);
  const [studentLoading, setStudentLoading] = useState(false);

  // Load student personal attendance
  useEffect(() => {
    if (isStudent) {
      setStudentLoading(true);
      getMyAttendanceApi()
        .then((data) => setStudentHistory(data))
        .catch((err) => console.error('Failed to load attendance:', err))
        .finally(() => setStudentLoading(false));
    } else {
      // Load classes for teacher/admin
      getClassesApi().then((data) => {
        setClasses(data);
        if (data.length > 0) {
          setSelectedClassId(data[0].id.toString());
        }
      });
    }
  }, [isStudent]);

  // Load class attendance sheet whenever class or date changes
  useEffect(() => {
    if (!isStudent && selectedClassId) {
      setLoading(true);
      getClassAttendanceApi(selectedClassId, date)
        .then((records) => {
          setAttendanceRecords(records);
          setSaveSuccess(false);
        })
        .catch((err) => console.error('Failed to load class attendance:', err))
        .finally(() => setLoading(false));
    }
  }, [isStudent, selectedClassId, date]);

  const handleStatusChange = (studentId, status) => {
    setAttendanceRecords((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, status } : r))
    );
  };

  const handleRemarksChange = (studentId, remarks) => {
    setAttendanceRecords((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, remarks } : r))
    );
  };

  const handleMarkAll = (status) => {
    setAttendanceRecords((prev) =>
      prev.map((r) => ({ ...r, status }))
    );
  };

  const handleSaveAttendance = async () => {
    if (!selectedClassId || attendanceRecords.length === 0) return;
    setSaving(true);
    try {
      const recordsToSave = attendanceRecords.map((r) => ({
        student_id: r.student_id,
        status: r.status,
        remarks: r.remarks || '',
      }));
      await saveAttendanceApi(selectedClassId, date, recordsToSave);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  // Student Personal View
  if (isStudent) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">My Attendance History</h2>
          <p className="text-sm text-slate-500">Track your daily class attendance and attendance status</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          {studentLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
            </div>
          ) : studentHistory.length === 0 ? (
            <div className="text-center py-12">
              <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">No attendance records found yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-4 px-6">Date</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {studentHistory.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6 font-medium text-slate-800">{rec.date}</td>
                      <td className="py-4 px-6">
                        <Badge variant={rec.status}>{rec.status}</Badge>
                      </td>
                      <td className="py-4 px-6 text-slate-500">{rec.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Teacher / Admin Sheet View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Class Attendance</h2>
          <p className="text-sm text-slate-500">Select class and date to take and update daily roll call</p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200 animate-in fade-in">
              <Check className="w-4 h-4" />
              <span>Saved successfully!</span>
            </div>
          )}
          <button
            onClick={handleSaveAttendance}
            disabled={saving || attendanceRecords.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-500 shadow-md shadow-brand-600/20 disabled:opacity-50 transition-all"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Attendance</span>
          </button>
        </div>
      </div>

      {/* Class & Date Selector Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Select Class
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

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Attendance Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Quick Batch Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => handleMarkAll('present')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
          >
            All Present
          </button>
          <button
            type="button"
            onClick={() => handleMarkAll('absent')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors"
          >
            All Absent
          </button>
        </div>
      </div>

      {/* Roster Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : attendanceRecords.length === 0 ? (
          <div className="text-center py-16">
            <CalendarCheck className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-700 text-base">No students enrolled in this class</h3>
            <p className="text-slate-500 text-sm mt-1">Enroll students under Classes to take attendance.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-6">Student Name</th>
                  <th className="py-4 px-6 text-center">Status</th>
                  <th className="py-4 px-6">Remarks / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {attendanceRecords.map((rec) => {
                  return (
                    <tr key={rec.student_id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs">
                            {rec.student_name?.[0] || 'S'}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">{rec.student_name}</p>
                            <p className="text-xs text-slate-400">ID: #{rec.student_id}</p>
                          </div>
                        </div>
                      </td>

                      {/* Status Buttons */}
                      <td className="py-4 px-6">
                        <div className="flex items-center justify-center gap-1.5">
                          {[
                            { id: 'present', label: 'Present', color: 'bg-emerald-600 text-white' },
                            { id: 'late', label: 'Late', color: 'bg-amber-500 text-white' },
                            { id: 'absent', label: 'Absent', color: 'bg-rose-600 text-white' },
                            { id: 'excused', label: 'Excused', color: 'bg-sky-600 text-white' },
                          ].map((s) => {
                            const isSelected = rec.status === s.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => handleStatusChange(rec.student_id, s.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                  isSelected
                                    ? `${s.color} shadow-sm font-bold`
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {s.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      {/* Remarks Input */}
                      <td className="py-4 px-6">
                        <input
                          type="text"
                          placeholder="Optional notes (e.g. excused doctor note)..."
                          value={rec.remarks || ''}
                          onChange={(e) => handleRemarksChange(rec.student_id, e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-brand-500 focus:outline-none"
                        />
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
};
