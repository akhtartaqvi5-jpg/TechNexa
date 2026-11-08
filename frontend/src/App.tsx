import './App.css'
import { Navigate, Route, Routes } from 'react-router-dom'
import RequireAuth from './components/RequireAuth'
import ScrollManager from './components/ScrollManager'
import MainLayout from './layouts/MainLayout'
import AdminModerationPage from './pages/AdminModerationPage'
import BranchesPage from './pages/BranchesPage'
import DocumentDetailPage from './pages/DocumentDetailPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MyContributionsPage from './pages/MyContributionsPage'
import PrivateLibraryPage from './pages/PrivateLibraryPage'
import RegisterPage from './pages/RegisterPage'
import RepositoryPage from './pages/RepositoryPage'
import SemestersPage from './pages/SemestersPage'
import SubjectDetailPage from './pages/SubjectDetailPage'
import SubjectSearchPage from './pages/SubjectSearchPage'
import SubjectsPage from './pages/SubjectsPage'
import UploadResourcePage from './pages/UploadResourcePage'

function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/branches" element={<BranchesPage />} />
          <Route path="/branches/:branchId" element={<SemestersPage />} />
          <Route
            path="/branches/:branchId/semesters/:semesterId"
            element={<SubjectsPage />}
          />
          <Route path="/subjects" element={<SubjectSearchPage />} />
          <Route path="/subjects/:subjectId" element={<SubjectDetailPage />} />
          <Route path="/repository" element={<RepositoryPage />} />
          <Route path="/documents/:documentId" element={<DocumentDetailPage />} />
          <Route
            path="/upload"
            element={
              <RequireAuth reason="Sign in to upload a study resource.">
                <UploadResourcePage />
              </RequireAuth>
            }
          />
          <Route
            path="/my-contributions"
            element={
              <RequireAuth reason="Sign in to view your shared contributions.">
                <MyContributionsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/my-library"
            element={
              <RequireAuth reason="Sign in to open your private library.">
                <PrivateLibraryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin/moderation"
            element={
              <RequireAuth admin reason="Administrator sign-in is required.">
                <AdminModerationPage />
              </RequireAuth>
            }
          />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
