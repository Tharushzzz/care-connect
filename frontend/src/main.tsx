import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './index.css'
import App from './App.tsx'
import Home from './pages/Home.tsx';
import ProtectedRoute from './components/common/ProtectedRoute.tsx';

const FindCaregivers = lazy(() => import('./pages/FindCaregivers.tsx'));
const CaregiverProfile = lazy(() => import('./pages/CaregiverProfile.tsx'));
const Login = lazy(() => import('./pages/Login.tsx'));
const BookCare = lazy(() => import('./pages/BookCare.tsx'));
const PaymentResult = lazy(() => import('./pages/PaymentResult.tsx'));
const Signup = lazy(() => import('./pages/Signup.tsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.tsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.tsx'));

const ClientDashboardLayout = lazy(() => import('./pages/ClientDashboard.tsx'));
const Booking = lazy(() => import('./components/ClientDashboard/Booking.tsx'));
const Message = lazy(() => import('./components/ClientDashboard/Message.tsx'));
const Profile = lazy(() => import('./components/ClientDashboard/Profile.tsx'));
const Settings = lazy(() => import('./components/ClientDashboard/Settings.tsx'));

const CaregiverDashboardLayout = lazy(() => import('./pages/CaregiverDashboard.tsx'));
const CaregiverDashboard = lazy(() => import('./components/CaregiverDashboard/Dashboard.tsx'));
const CaregiverSchedule = lazy(() => import('./components/CaregiverDashboard/Schedule.tsx'));
const CaregiverEarnings = lazy(() => import('./components/CaregiverDashboard/Earnings.tsx'));
const CaregiverMessages = lazy(() => import('./components/CaregiverDashboard/Messages.tsx'));
const CaregiverProfileSettings = lazy(() => import('./components/CaregiverDashboard/Profile.tsx'));
const CaregiverVerification = lazy(() => import('./components/CaregiverDashboard/Verification.tsx'));
const CaregiverNotifications = lazy(() => import('./components/CaregiverDashboard/Notifications.tsx'));
const CaregiverSettings = lazy(() => import('./components/CaregiverDashboard/Settings.tsx'));

const DashboardLayout = lazy(() => import('./pages/FamilyDashbord.tsx'));
const FamilyBooking = lazy(() => import('./components/FamilyDashbord/Booking.tsx'));
const FamilyMessage = lazy(() => import('./components/FamilyDashbord/Message.tsx'));
const FamilyProfile = lazy(() => import('./components/FamilyDashbord/Profile.tsx'));
const FamilySettings = lazy(() => import('./components/FamilyDashbord/Settings.tsx'));
const SavedCaregivers = lazy(() => import('./components/FamilyDashbord/SavedCaregivers.tsx'));

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      // 1. Fully Public Pages
      { index: true, element: <Home /> },
      { path: '/find-caregivers', element: <FindCaregivers /> },
      { path: '/find-caregivers/:id', element: <CaregiverProfile /> },
      { path: '/payment/success', element: <PaymentResult /> },
      { path: '/payment/cancel', element: <PaymentResult cancelled /> },

      // 2. Public-Only Auth Pages (redirects authenticated users away from /login & /signup)
      {
        element: <ProtectedRoute publicOnly />,
        children: [
          { path: '/login', element: <Login /> },
          { path: '/signup', element: <Signup /> },
          { path: '/forgot-password', element: <ResetPassword /> },
        ],
      },

      // 3. Family Booking Routes (redirects unauthenticated users directly to /signup)
      {
        element: <ProtectedRoute allowedRoles={['family']} unauthenticatedRedirect="/signup" />,
        children: [
          { path: '/book-care', element: <BookCare /> },
          { path: '/book-care/:id', element: <BookCare /> },
        ],
      },

      // 4. Family Dashboard Pages
      {
        element: <ProtectedRoute allowedRoles={['family']} />,
        children: [
          {
            element: <ClientDashboardLayout />,
            children: [
              { path: '/bookings', element: <Booking /> },
              { path: '/saved-caregivers', element: <SavedCaregivers /> },
              { path: '/messages', element: <Message /> },
              { path: '/profile', element: <Profile /> },
              { path: '/settings', element: <Settings /> },
            ],
          },
          {
            path: '/family',
            element: <DashboardLayout />,
            children: [
              { path: 'bookings', element: <FamilyBooking /> },
              { path: 'messages', element: <FamilyMessage /> },
              { path: 'profile', element: <FamilyProfile /> },
              { path: 'settings', element: <FamilySettings /> },
            ],
          },
        ],
      },

      // 4. Caregiver-Only Protected Pages
      {
        element: <ProtectedRoute allowedRoles={['caregiver']} />,
        children: [
          {
            path: '/caregiver',
            element: <CaregiverDashboardLayout />,
            children: [
              { index: true, element: <CaregiverDashboard /> },
              { path: 'schedule', element: <CaregiverSchedule /> },
              { path: 'earnings', element: <CaregiverEarnings /> },
              { path: 'messages', element: <CaregiverMessages /> },
              { path: 'profile', element: <CaregiverProfileSettings /> },
              { path: 'verification', element: <CaregiverVerification /> },
              { path: 'notifications', element: <CaregiverNotifications /> },
              { path: 'settings', element: <CaregiverSettings /> },
            ],
          },
        ],
      },

      // 5. Admin & Staff Management Pages
      {
        element: <ProtectedRoute allowedRoles={['admin', 'staff']} />,
        children: [
          { path: '/admin', element: <AdminDashboard /> },
          { path: '/admin/users', element: <AdminDashboard /> },
          { path: '/admin/verifications', element: <AdminDashboard /> },
          { path: '/admin/bookings', element: <AdminDashboard /> },
          { path: '/admin/transactions', element: <AdminDashboard /> },
          { path: '/staff', element: <AdminDashboard /> },
          { path: '/staff/users', element: <AdminDashboard /> },
          { path: '/staff/verifications', element: <AdminDashboard /> },
          { path: '/staff/bookings', element: <AdminDashboard /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
