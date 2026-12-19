/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PortalProvider, usePortal } from './context/PortalContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { StudentProfileDrawer, StudentsModule } from './components/StudentsModule';
import { HODDashboard } from './components/HODDashboard';
import { BatchesModule } from './components/BatchesModule';
import { FacultyModule } from './components/FacultyModule';
import { AttendanceModule } from './components/AttendanceModule';
import { AcademicsModule } from './components/AcademicsModule';
import { MentoringModule } from './components/MentoringModule';
import { CoursesModule } from './components/CoursesModule';
import { NBAModule } from './components/NBAModule';
import { PlacementsModule } from './components/PlacementsModule';
import { ProjectsModule } from './components/ProjectsModule';
import { AchievementsModule } from './components/AchievementsModule';
import { DocumentsModule } from './components/DocumentsModule';
import { ReportsModule } from './components/ReportsModule';
import { BulkImportModule } from './components/BulkImportModule';
import { CircularsCalendarModule } from './components/CircularsCalendarModule';
import { SystemSettingsModule } from './components/SystemSettingsModule';

class PortalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected portal error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E6ED] rounded-lg p-6 space-y-3">
            <h1 className="text-lg font-bold text-[#0B1F3A]">ACT Portal Error</h1>
            <p className="text-xs text-slate-600 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-md cursor-pointer"
            >
              Reload Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function PortalRouter() {
  const { currentUser, authReady, activeModule } = usePortal();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <p className="text-sm font-medium text-[#0B1F3A]">Initializing ACT Mechanical LMS...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <HODDashboard />;
      case 'students':
        return <StudentsModule />;
      case 'batches':
        return <BatchesModule />;
      case 'faculty':
        return <FacultyModule />;
      case 'attendance':
        return <AttendanceModule />;
      case 'academics':
        return <AcademicsModule />;
      case 'mentoring':
        return <MentoringModule />;
      case 'courses':
        return <CoursesModule />;
      case 'nba':
        return <NBAModule />;
      case 'placements':
        return <PlacementsModule />;
      case 'projects':
        return <ProjectsModule />;
      case 'achievements':
        return <AchievementsModule />;
      case 'documents':
        return <DocumentsModule />;
      case 'reports':
        return <ReportsModule />;
      case 'bulk-import':
        return <BulkImportModule />;
      case 'circulars':
        return <CircularsCalendarModule />;
      case 'settings':
        return <SystemSettingsModule />;
      default:
        return <HODDashboard />;
    }
  };

  return (
    <AppShell>
      {renderModule()}
      <StudentProfileDrawer />
    </AppShell>
  );
}

export default function App() {
  return (
    <PortalErrorBoundary>
      <PortalProvider>
        <PortalRouter />
      </PortalProvider>
    </PortalErrorBoundary>
  );
}
