import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import UploadPage from './components/UploadPage';
import ViewPage from './components/ViewPage';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';

function App() {
  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans">
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/view/:id" element={<ViewPage />} />
          <Route path="/login" element={<Auth type="login" />} />
          <Route path="/register" element={<Auth type="register" />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}
export default App;