import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import {
  Camera,
  CalendarClock,
  FilePlus2,
  ClipboardCheck,
  FileCheck2,
  Images,
  BarChart3,
  LayoutDashboard,
  Database,
  Settings,
  HeartHandshake,
  UserCog,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import ProtectedPortal from './components/ProtectedPortal';
import MobilePortalLayout from './components/MobilePortalLayout';
import DashboardLayout from './components/DashboardLayout';

import RoleLoginPage from './pages/RoleLoginPage';
import RoleRegisterPage from './pages/RoleRegisterPage';
import ProfilePage from './pages/ProfilePage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

import SiswaDashboard from './pages/siswa/SiswaDashboard';
import SiswaHistory from './pages/siswa/SiswaHistory';
import SiswaLeaves from './pages/siswa/SiswaLeaves';

import GuruDashboard from './pages/guru/GuruDashboard';
import GuruLeaves from './pages/guru/GuruLeaves';
import GuruSelfieAudit from './pages/guru/GuruSelfieAudit';
import GuruRecap from './pages/guru/GuruRecap';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminMasterData from './pages/admin/AdminMasterData';
import AdminSettings from './pages/admin/AdminSettings';
import AdminAuditRecap from './pages/admin/AdminAuditRecap';

import OrtuDashboard from './pages/ortu/OrtuDashboard';
import OrtuHistory from './pages/ortu/OrtuHistory';

function SiswaPortalShell() {
  return (
    <ProtectedPortal requiredRole="student" loginPath="/siswa/login">
      <MobilePortalLayout
        title="Portal Siswa"
        subtitle="Absensi GPS + Selfie Langsung"
        loginPath="/siswa/login"
        navItems={[
          { to: '/siswa/dashboard', label: 'Absensi', icon: Camera },
          { to: '/siswa/riwayat', label: 'Riwayat', icon: CalendarClock },
          { to: '/siswa/izin', label: 'Izin / Sakit', icon: FilePlus2 },
          { to: '/siswa/profil', label: 'Profil', icon: UserCog },
        ]}
      >
        <Outlet />
      </MobilePortalLayout>
    </ProtectedPortal>
  );
}

function GuruPortalShell() {
  return (
    <ProtectedPortal requiredRole="teacher" loginPath="/guru/login">
      <DashboardLayout
        portalTitle="Portal Guru / Wali Kelas"
        accentColor="bg-emerald-700"
        loginPath="/guru/login"
        navItems={[
          { to: '/guru/dashboard', label: 'Absensi Siswa', icon: ClipboardCheck },
          { to: '/guru/izin', label: 'Verifikasi Izin', icon: FileCheck2 },
          { to: '/guru/audit-selfie', label: 'Galeri Selfie', icon: Images },
          { to: '/guru/rekap', label: 'Rekap Bulanan', icon: BarChart3 },
          { to: '/guru/profil', label: 'Edit Profil', icon: UserCog },
        ]}
      >
        <Outlet />
      </DashboardLayout>
    </ProtectedPortal>
  );
}

function AdminPortalShell() {
  return (
    <ProtectedPortal requiredRole="admin" loginPath="/admin/login">
      <DashboardLayout
        portalTitle="Portal Admin / TU"
        accentColor="bg-slate-900"
        loginPath="/admin/login"
        navItems={[
          { to: '/admin/dashboard', label: 'Dashboard & Anomali', icon: LayoutDashboard },
          { to: '/admin/master-data', label: 'Master Data', icon: Database },
          { to: '/admin/pengaturan', label: 'Geofencing & Jam', icon: Settings },
          { to: '/admin/audit-rekap', label: 'Audit & Ekspor', icon: BarChart3 },
          { to: '/admin/profil', label: 'Edit Profil', icon: UserCog },
        ]}
      >
        <Outlet />
      </DashboardLayout>
    </ProtectedPortal>
  );
}

function OrtuPortalShell() {
  return (
    <ProtectedPortal requiredRole="parent" loginPath="/ortu/login">
      <MobilePortalLayout
        title="Portal Orang Tua"
        subtitle="Pantau Kehadiran Anak"
        loginPath="/ortu/login"
        navItems={[
          { to: '/ortu/dashboard', label: 'Ringkasan', icon: HeartHandshake },
          { to: '/ortu/riwayat', label: 'Riwayat', icon: CalendarClock },
          { to: '/ortu/profil', label: 'Profil', icon: UserCog },
        ]}
      >
        <Outlet />
      </MobilePortalLayout>
    </ProtectedPortal>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/siswa/login" replace />} />
          <Route path="/lupa-password" element={<ForgotPasswordPage />} />

          {/* 4 Separated Role Login Pages & Self-Registration (Non-Admin) */}
          <Route
            path="/siswa/login"
            element={
              <RoleLoginPage
                roleEndpoint="student"
                title="Login Siswa"
                subtitle="Masuk menggunakan NIS atau email siswa untuk melakukan check-in GPS + selfie."
                identifierLabel="NIS atau Email Siswa"
                identifierPlaceholder="20261001 atau andi.siswa@smktb.sch.id"
                accentClass="bg-blue-600 hover:bg-blue-700"
                badgeClass="bg-blue-50 text-blue-700 border-blue-200"
                redirectTo="/siswa/dashboard"
                registerTo="/siswa/register"
                demoAccount={{ identifier: 'andi.siswa@smktb.sch.id', password: 'password' }}
              />
            }
          />
          <Route
            path="/siswa/register"
            element={
              <RoleRegisterPage
                roleEndpoint="student"
                title="Daftar Akun Siswa"
                subtitle="Buat akun siswa baru untuk mengakses absensi GPS + selfie."
                accentClass="bg-blue-600 hover:bg-blue-700"
                badgeClass="bg-blue-50 text-blue-700 border-blue-200"
                loginTo="/siswa/login"
                redirectTo="/siswa/dashboard"
              />
            }
          />
          <Route
            path="/guru/login"
            element={
              <RoleLoginPage
                roleEndpoint="teacher"
                title="Login Guru / Wali Kelas"
                subtitle="Masuk untuk mengelola absensi siswa di kelas & mata pelajaran yang Anda ampu."
                identifierLabel="NIP atau Email Guru"
                identifierPlaceholder="budi.guru@smktb.sch.id"
                accentClass="bg-emerald-600 hover:bg-emerald-700"
                badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200"
                redirectTo="/guru/dashboard"
                registerTo="/guru/register"
                demoAccount={{ identifier: 'budi.guru@smktb.sch.id', password: 'password' }}
              />
            }
          />
          <Route
            path="/guru/register"
            element={
              <RoleRegisterPage
                roleEndpoint="teacher"
                title="Daftar Akun Guru"
                subtitle="Buat akun guru / wali kelas baru untuk mengelola absensi siswa."
                accentClass="bg-emerald-600 hover:bg-emerald-700"
                badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200"
                loginTo="/guru/login"
                redirectTo="/guru/dashboard"
              />
            }
          />
          <Route
            path="/admin/login"
            element={
              <RoleLoginPage
                roleEndpoint="admin"
                title="Login Admin / TU"
                subtitle="Akses terbatas Tata Usaha & Administrator Sistem."
                identifierLabel="Email atau Username Admin"
                identifierPlaceholder="admin@smktb.sch.id"
                accentClass="bg-slate-900 hover:bg-slate-800"
                badgeClass="bg-slate-100 text-slate-800 border-slate-300"
                redirectTo="/admin/dashboard"
                registerTo="/admin/register"
                showBackHome={false}
              />
            }
          />
          <Route
            path="/admin/register"
            element={
              <RoleRegisterPage
                roleEndpoint="admin"
                title="Daftar Akun Admin / TU"
                subtitle="Buat akun Administrator / Tata Usaha baru."
                accentClass="bg-slate-900 hover:bg-slate-800"
                badgeClass="bg-slate-100 text-slate-800 border-slate-300"
                loginTo="/admin/login"
                redirectTo="/admin/dashboard"
              />
            }
          />
          <Route
            path="/ortu/login"
            element={
              <RoleLoginPage
                roleEndpoint="parent"
                title="Login Orang Tua"
                subtitle="Pantau kehadiran masuk/pulang dan notifikasi real-time putra/putri Anda."
                identifierLabel="Email Orang Tua"
                identifierPlaceholder="ortu.andi@smktb.sch.id"
                accentClass="bg-amber-600 hover:bg-amber-700"
                badgeClass="bg-amber-50 text-amber-700 border-amber-200"
                redirectTo="/ortu/dashboard"
                registerTo="/ortu/register"
                demoAccount={{ identifier: 'ortu.andi@smktb.sch.id', password: 'password' }}
              />
            }
          />
          <Route
            path="/ortu/register"
            element={
              <RoleRegisterPage
                roleEndpoint="parent"
                title="Daftar Akun Orang Tua"
                subtitle="Buat akun orang tua dan hubungkan dengan NIS anak Anda."
                accentClass="bg-amber-600 hover:bg-amber-700"
                badgeClass="bg-amber-50 text-amber-700 border-amber-200"
                loginTo="/ortu/login"
                redirectTo="/ortu/dashboard"
              />
            }
          />

          {/* 1. Portal Siswa */}
          <Route path="/siswa" element={<SiswaPortalShell />}>
            <Route index element={<Navigate to="/siswa/dashboard" replace />} />
            <Route path="dashboard" element={<SiswaDashboard />} />
            <Route path="riwayat" element={<SiswaHistory />} />
            <Route path="izin" element={<SiswaLeaves />} />
            <Route path="profil" element={<ProfilePage />} />
          </Route>

          {/* 2. Portal Guru */}
          <Route path="/guru" element={<GuruPortalShell />}>
            <Route index element={<Navigate to="/guru/dashboard" replace />} />
            <Route path="dashboard" element={<GuruDashboard />} />
            <Route path="izin" element={<GuruLeaves />} />
            <Route path="audit-selfie" element={<GuruSelfieAudit />} />
            <Route path="rekap" element={<GuruRecap />} />
            <Route path="profil" element={<ProfilePage />} />
          </Route>

          {/* 3. Portal Admin / TU */}
          <Route path="/admin" element={<AdminPortalShell />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="master-data" element={<AdminMasterData />} />
            <Route path="pengaturan" element={<AdminSettings />} />
            <Route path="audit-rekap" element={<AdminAuditRecap />} />
            <Route path="profil" element={<ProfilePage />} />
          </Route>

          {/* 4. Portal Orang Tua */}
          <Route path="/ortu" element={<OrtuPortalShell />}>
            <Route index element={<Navigate to="/ortu/dashboard" replace />} />
            <Route path="dashboard" element={<OrtuDashboard />} />
            <Route path="riwayat" element={<OrtuHistory />} />
            <Route path="profil" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
