import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";

import { RequireAuth } from "@/components/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { NotFound } from "@/components/ui/MessagePage";
import { IN_POPUP, tellSite } from "@/lib/embed";
import { AdminHubPage } from "@/pages/admin/AdminHubPage";
import { MessagesPage } from "@/pages/admin/MessagesPage";
import { GalleryPage } from "@/pages/admin/GalleryPage";
import { AuditLogPage } from "@/pages/admin/AuditLogPage";
import { DisciplinesPage } from "@/pages/admin/DisciplinesPage";
import { ExportPage } from "@/pages/admin/ExportPage";
import { LevelsPage } from "@/pages/admin/LevelsPage";
import { GroupPage } from "@/pages/admin/groups/GroupPage";
import { GroupsPage } from "@/pages/admin/groups/GroupsPage";
import { NewGroupPage } from "@/pages/admin/groups/NewGroupPage";
import { NewPersonPage } from "@/pages/admin/people/NewPersonPage";
import { PeoplePage } from "@/pages/admin/people/PeoplePage";
import { PersonPage } from "@/pages/admin/people/PersonPage";
import { SessionPage } from "@/pages/admin/sessions/SessionPage";
import { SessionsPage } from "@/pages/admin/sessions/SessionsPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { PrivacyPage } from "@/pages/auth/PrivacyPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { SignUpDonePage } from "@/pages/auth/SignUpDonePage";
import { SignUpPage } from "@/pages/auth/SignUpPage";
import { CalendarPage } from "@/pages/calendar/CalendarPage";
import { ClassesPage } from "@/pages/member/ClassesPage";
import { NotificationsPage } from "@/pages/notifications/NotificationsPage";
import { ProfilePage } from "@/pages/profile/ProfilePage";
import { ParticipantsPage } from "@/pages/teaching/ParticipantsPage";
import { TeachingPage } from "@/pages/teaching/TeachingPage";
import { AttendanceSessionsPage } from "@/pages/teaching/AttendanceSessionsPage";
import { AttendancePage } from "@/pages/teaching/AttendancePage";

/**
 * All pages. Who may open a page is checked here for the UI only; the API checks
 * permissions again on every request.
 */
export function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignUpPage />} />
        <Route path="signup/done" element={<SignUpDonePage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
      </Route>

      {IN_POPUP ? (
        // Inside the website's login pop-up (lib/embed.js) only the pages above open.
        // Any other page, e.g. the calendar after logging in, opens in the whole window.
        <Route path="*" element={<LeavePopup />} />
      ) : (
        <>
          {/* The calendar is the home page. It sends visitors who aren't logged in to /login. */}
          <Route index element={<Navigate to="/calendar" replace />} />

          {/* Pages that require login */}
          <Route
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route element={<RequireAuth roles={["MEMBER", "INSTRUCTOR"]} />}>
              <Route path="classes" element={<ClassesPage />} />
            </Route>
            <Route element={<RequireAuth roles={["INSTRUCTOR"]} />}>
              <Route path="teaching" element={<TeachingPage />} />

              <Route
                path="teaching/groups/:groupId/attendance"
                element={<AttendanceSessionsPage />}
              />

              <Route
                path="teaching/groups/:groupId/attendance/:sessionId"
                element={<AttendancePage />}
              />
            </Route>
            <Route element={<RequireAuth roles={["INSTRUCTOR", "ADMIN"]} />}>
              <Route path="teaching/:groupId" element={<ParticipantsPage />} />
            </Route>
            <Route path="admin" element={<RequireAuth roles={["ADMIN"]} />}>
              <Route index element={<AdminHubPage />} />
              <Route path="people" element={<PeoplePage />} />
              <Route path="people/new" element={<NewPersonPage />} />
              <Route path="people/:id" element={<PersonPage />} />
              <Route path="groups" element={<GroupsPage />} />
              <Route path="groups/new" element={<NewGroupPage />} />
              <Route path="groups/:id" element={<GroupPage />} />
              <Route path="sessions" element={<SessionsPage />} />
              <Route path="sessions/:id" element={<SessionPage />} />
              <Route path="disciplines" element={<DisciplinesPage />} />
              <Route path="levels" element={<LevelsPage />} />
              <Route path="export" element={<ExportPage />} />
              <Route path="audit-log" element={<AuditLogPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="gallery" element={<GalleryPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </>
      )}
    </Routes>
  );
}

/** Pop-up mode: asks the website to open this page of the Dashboard in the whole window. */
function LeavePopup() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    tellSite({ type: "open", path: pathname + search + hash });
  }, [pathname, search, hash]);
  return null;
}
