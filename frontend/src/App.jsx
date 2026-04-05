import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import ProtectedRoute from '@/components/common/ProtectedRoute'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const JoinClassPage = lazy(() => import('@/pages/JoinClassPage'))
const NewClassPage = lazy(() => import('@/pages/NewClassPage'))
const ClassDetailPage = lazy(() => import('@/pages/ClassDetailPage'))
const ClassLeaderboardPage = lazy(() => import('@/pages/ClassLeaderboardPage'))
const NewProblemPage = lazy(() => import('@/pages/NewProblemPage'))
const ProblemPage = lazy(() => import('@/pages/ProblemPage'))
const SubmissionsPage = lazy(() => import('@/pages/SubmissionsPage'))
const TeacherSubmissionsPage = lazy(() => import('@/pages/TeacherSubmissionsPage'))
const EditTestCasesPage = lazy(() => import('@/pages/EditTestCasesPage'))
const AdminPage = lazy(() => import('@/pages/AdminPage'))

const Fallback = () => (
  <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
    <LoadingSpinner />
  </div>
)

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Suspense fallback={<Fallback />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute allowedRoles={['teacher', 'student']}>
        <Suspense fallback={<Fallback />}>
          <DashboardPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/join',
    element: (
      <ProtectedRoute allowedRoles={['student']}>
        <Suspense fallback={<Fallback />}>
          <JoinClassPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/classes/new',
    element: (
      <ProtectedRoute allowedRoles={['teacher']}>
        <Suspense fallback={<Fallback />}>
          <NewClassPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/classes/:id',
    element: (
      <ProtectedRoute allowedRoles={['teacher', 'student']}>
        <Suspense fallback={<Fallback />}>
          <ClassDetailPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/classes/:id/leaderboard',
    element: (
      <ProtectedRoute allowedRoles={['teacher', 'student']}>
        <Suspense fallback={<Fallback />}>
          <ClassLeaderboardPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/classes/:id/problems/new',
    element: (
      <ProtectedRoute allowedRoles={['teacher']}>
        <Suspense fallback={<Fallback />}>
          <NewProblemPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/problems/:id',
    element: (
      <ProtectedRoute allowedRoles={['teacher', 'student']}>
        <Suspense fallback={<Fallback />}>
          <ProblemPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/problems/:id/submissions',
    element: (
      <ProtectedRoute allowedRoles={['student']}>
        <Suspense fallback={<Fallback />}>
          <SubmissionsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/problems/:id/test-cases/edit',
    element: (
      <ProtectedRoute allowedRoles={['teacher']}>
        <Suspense fallback={<Fallback />}>
          <EditTestCasesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/problems/:id/student-submissions',
    element: (
      <ProtectedRoute allowedRoles={['teacher']}>
        <Suspense fallback={<Fallback />}>
          <TeacherSubmissionsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['superadmin']}>
        <Suspense fallback={<Fallback />}>
          <AdminPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
])
