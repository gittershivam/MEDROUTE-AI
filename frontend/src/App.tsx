import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DispatcherDashboard from './pages/DispatcherDashboard'
import HospitalDashboard from './pages/HospitalDashboard'
import FamilyTracking from './pages/FamilyTracking'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DispatcherDashboard />} />
        <Route path="/hospital/:id" element={<HospitalDashboard />} />
        <Route path="/track/:requestId" element={<FamilyTracking />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App