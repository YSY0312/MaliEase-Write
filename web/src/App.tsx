import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import UnitsPage from './pages/UnitsPage'
import WritingPage from './pages/WritingPage'
import ColorfulActivityPage from './pages/ColorfulActivityPage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/student/units" replace />} />
        <Route path="/student/units" element={<UnitsPage />} />
        <Route path="/student/units/colorful-activity" element={<ColorfulActivityPage />} />
        <Route path="/student/units/:unitId" element={<WritingPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
