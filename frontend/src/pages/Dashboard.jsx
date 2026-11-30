import React from 'react';
import { useAuth } from '../context/AuthContext';
import { AdminDashboard } from '../components/dashboard/AdminDashboard';
import { TeacherDashboard } from '../components/dashboard/TeacherDashboard';
import { StudentDashboard } from '../components/dashboard/StudentDashboard';

export const Dashboard = ({ onNavigate }) => {
  const { user, isTeacher, isStudent } = useAuth();

  if (isTeacher || user?.role === 'teacher') {
    return <TeacherDashboard onNavigate={onNavigate} />;
  }

  if (isStudent || user?.role === 'student') {
    return <StudentDashboard onNavigate={onNavigate} />;
  }

  // Default to Admin Dashboard
  return <AdminDashboard onNavigate={onNavigate} />;
};

export default Dashboard;
