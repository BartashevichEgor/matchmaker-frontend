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
import { ProjectsPage } from '../pages/projects/ProjectsPage';
import { CreateProjectPage } from '../pages/projects/CreateProjectPage';
import { FavoritesPage } from '../pages/favorites/FavoritesPage';
import { SectionPlaceholder } from '../shared/ui/SectionPlaceholder';

export function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      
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

        <Route path="/profile">
          <Route index element={<ProfilePage />} />
          <Route path="create" element={<CreateProfilePage />} />
        </Route>

        <Route path="/matches">
          <Route
            index
            element={<SectionPlaceholder title="Мэтчи" description="Список мэтчей будет доступен позже." />}
          />
        </Route>

        <Route path="/chat/:matchId">
          <Route index element={<ChatPage />} />
        </Route>
      </Route>
      
      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
