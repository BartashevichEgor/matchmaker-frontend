import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './providers/ProtectedRoute';
import { OnboardingRedirect } from './providers/OnboardingRedirect';
import { AppLayout } from '../layouts/AppLayout/AppLayout';
import { HomePage } from '../pages/home/HomePage';
import { LoginPage } from '../pages/login/LoginPage';
import { RegisterPage } from '../pages/register/RegisterPage';
import { VerifyEmailPage } from '../pages/verify-email/VerifyEmailPage';
import { NotFoundPage } from '../pages/not-found/NotFoundPage';
import { CatalogPage } from '../pages/catalog/CatalogPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { CreateProfilePage } from '../pages/profile/CreateProfilePage';
import { ChatPage } from '../pages/chat/ChatPage';
import { ChatsPage } from '../pages/chats/ChatsPage';
import { OnlineBroadcastPage } from '../pages/broadcast/OnlineBroadcastPage';
import { ProjectBroadcastPage } from '../pages/broadcast/ProjectBroadcastPage';
import { ProjectsPage } from '../pages/projects/ProjectsPage';
import { CreateProjectPage } from '../pages/projects/CreateProjectPage';
import { FavoritesPage } from '../pages/favorites/FavoritesPage';
import { MatchesPage } from '../pages/matches/MatchesPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { ForgotPasswordPage } from '../pages/forgot-password/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/reset-password/ResetPasswordPage';
import { SessionsPage } from '../pages/sessions/SessionsPage';
import { ProfileCardDetailPage } from '../pages/card-detail/ProfileCardDetailPage';
import { ProjectCardDetailPage } from '../pages/card-detail/ProjectCardDetailPage';

export function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      
      {/* All authenticated pages share one layout and one header. */}
      <Route
        element={
          <ProtectedRoute>
            <OnboardingRedirect><AppLayout /></OnboardingRedirect>
          </ProtectedRoute>
        }
      >
        <Route path="/feed">
          <Route index element={<CatalogPage />} />
        </Route>

        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/create" element={<CreateProjectPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/profiles/:userId" element={<ProfileCardDetailPage />} />
        <Route path="/projects/:projectId" element={<ProjectCardDetailPage />} />

        <Route path="/profile">
          <Route index element={<ProfilePage />} />
          <Route path="create" element={<CreateProfilePage />} />
        </Route>

        <Route path="/matches" element={<MatchesPage />} />
        <Route path="/chats" element={<ChatsPage />} />
        <Route path="/chats/broadcast" element={<OnlineBroadcastPage />} />
        <Route path="/chats/broadcast/participants" element={<ProjectBroadcastPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/sessions" element={<SessionsPage />} />

        <Route path="/chat/:matchId">
          <Route index element={<ChatPage />} />
        </Route>
      </Route>
      
      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
