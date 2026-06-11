import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { AppLayout } from './components/layout/AppLayout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Venues } from './pages/Venues';
import { Events } from './pages/Events';
import { EventDetail } from './pages/EventDetail';
import { Inventory } from './pages/Inventory';
import { Staff } from './pages/Staff';
import { Performance } from './pages/Performance';
import { Issues } from './pages/Issues';
import { Settings } from './pages/Settings';
import { Profile } from './pages/Profile';
import { StaffDetail } from './pages/StaffDetail';
import { WeeklyPlan } from './pages/manager/WeeklyPlan';
import { ShiftTemplates } from './pages/manager/ShiftTemplates';
import { ManagerArea } from './pages/manager/ManagerArea';
import { MyShift } from './pages/staff/MyShift';
import { DigitalOpsDashboard } from './pages/digital-ops/Dashboard';
import { DigitalOpsVideos } from './pages/digital-ops/Videos';
import { DigitalOpsPlaylists } from './pages/digital-ops/Playlists';
import { DigitalOpsScreens } from './pages/digital-ops/Screens';
import { DigitalOpsZones } from './pages/digital-ops/Zones';
import { DigitalOpsMacros } from './pages/digital-ops/Macros';
import { DigitalOpsScheduler } from './pages/digital-ops/Scheduler';
import { WatchPlayer } from './pages/WatchPlayer';
import { Projects } from './pages/Projects';
import { PastOperations } from './pages/PastOperations';
import { SendNotification } from './pages/SendNotification';

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<AppLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/venues" element={<Venues />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/:id" element={<EventDetail />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/staff" element={<Staff />} />
              <Route path="/staff/:id" element={<StaffDetail />} />
              <Route path="/performance" element={<Performance />} />
              <Route path="/issues" element={<Issues />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/weekly-plan" element={<WeeklyPlan />} />
              <Route path="/send-notification" element={<SendNotification />} />
              <Route path="/templates" element={<ShiftTemplates />} />
              <Route path="/manager-area" element={<ManagerArea />} />
              <Route path="/my-shift" element={<MyShift />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/past-operations" element={<PastOperations />} />
              
              {/* Digital Ops Routes */}
              <Route path="/digital-ops" element={<DigitalOpsDashboard />} />
              <Route path="/digital-ops/videos" element={<DigitalOpsVideos />} />
              <Route path="/digital-ops/playlists" element={<DigitalOpsPlaylists />} />
              <Route path="/digital-ops/screens" element={<DigitalOpsScreens />} />
              <Route path="/digital-ops/zones" element={<DigitalOpsZones />} />
              <Route path="/digital-ops/macros" element={<DigitalOpsMacros />} />
              <Route path="/digital-ops/scheduler" element={<DigitalOpsScheduler />} />
            </Route>
            
            <Route path="/watch/:slug" element={<WatchPlayer />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
