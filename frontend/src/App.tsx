import './App.css'
import { Navigate, Route, Routes } from 'react-router-dom'
import ScrollManager from './components/ScrollManager'
import MainLayout from './layouts/MainLayout'
import BranchesPage from './pages/BranchesPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import RepositoryPage from './pages/RepositoryPage'
import SemestersPage from './pages/SemestersPage'
import SubjectDetailPage from './pages/SubjectDetailPage'
import SubjectsPage from './pages/SubjectsPage'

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
          <Route path="/subjects/:subjectId" element={<SubjectDetailPage />} />
          <Route path="/repository" element={<RepositoryPage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
