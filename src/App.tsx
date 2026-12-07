import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { missingConfig } from './lib/config';
import { MeProvider, useMe } from './lib/me';
import { Artists } from './pages/Artists';
import { Callback } from './pages/Callback';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Room } from './pages/Room';
import { Share } from './pages/Share';
import { Twin } from './pages/Twin';

const Gate = () => {
  const { ready, user } = useMe();
  if (!ready) return <div className="page center-page muted">Tuning in…</div>;
  return (
    <Routes>
      <Route path="/callback" element={<Callback />} />
      <Route path="/m/:messageId" element={<Share />} />
      {!user ? (
        <Route path="*" element={<Login />} />
      ) : (
        <>
          <Route path="/" element={<Home />} />
          <Route path="/room/:source/:id" element={<Room />} />
          <Route path="/twin" element={<Twin />} />
          <Route path="/artists" element={<Artists />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      )}
    </Routes>
  );
};

export default function App() {
  if (missingConfig.length)
    return (
      <div className="page center-page">
        <h1>Almost there</h1>
        <p>Add these to <code>.env.local</code> (see SETUP.md): {missingConfig.join(', ')}</p>
      </div>
    );
  return (
    <BrowserRouter>
      <MeProvider>
        <div className="shell">
          <Gate />
        </div>
      </MeProvider>
    </BrowserRouter>
  );
}
