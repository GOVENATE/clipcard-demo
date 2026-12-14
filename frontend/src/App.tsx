import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthLayout } from './layouts/AuthLayout'
import { GuestOnly, RequireAuth } from './auth/RequireAuth'
import ScanLanding from './pages/public/ScanLanding'
import ForceChangePassword from './pages/auth/ForceChangePassword'
import SecurityPage from './pages/auth/SecurityPage'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import { ClientLayout } from './layouts/ClientLayout'
import ClientHome from './pages/app/Home'
import MyCards from './pages/app/MyCards'
import MyCardDetail from './pages/app/MyCardDetail'
import Program from './pages/app/Program'
import ActivateCard from './pages/app/ActivateCard'
import Welcome from './pages/app/Welcome'
import ClientSettings from './pages/app/Settings'
import MyPage from './pages/app/MyPage'
import ClientFeedback from './pages/app/Feedback'
import MenuPage from './pages/app/Menu'
import MenuView from './pages/public/MenuView'
import LoyaltyPage from './pages/app/Loyalty'
import LoyaltyCard from './pages/public/LoyaltyCard'
import DemoHome from './demo/DemoHome'
import { isDemoBuild } from './demo/isDemo'

export default function App() {
  return (
    <Routes>
      {/* demo.test: la portada es la entrada de un clic. */}
      {isDemoBuild() && <Route path="/" element={<DemoHome />} />}
      <Route element={<GuestOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/crear-cuenta" element={<Register />} />
          <Route path="/recuperar" element={<ForgotPassword />} />
        </Route>
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="/restablecer" element={<ResetPassword />} />
      </Route>
      <Route path="/crear-contrasena" element={<ForceChangePassword />} />
      <Route path="/r/:publicId" element={<ScanLanding />} />
      <Route path="/r/:publicId/menu" element={<MenuView />} />
      <Route path="/r/:publicId/lealtad/:token" element={<LoyaltyCard />} />
      <Route element={<RequireAuth role="client" />}>
        <Route path="/app" element={<ClientLayout />}>
          <Route index element={<ClientHome />} />
          <Route path="tarjetas" element={<MyCards />} />
          <Route path="tarjetas/:publicId" element={<MyCardDetail />} />
          <Route path="programar" element={<Program />} />
          <Route path="activar/:publicId" element={<ActivateCard />} />
          <Route path="bienvenida" element={<Welcome />} />
          <Route path="pagina" element={<MyPage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="lealtad" element={<LoyaltyPage />} />
          <Route path="opiniones" element={<ClientFeedback />} />
          <Route path="seguridad" element={<SecurityPage />} />
          <Route path="ajustes" element={<ClientSettings />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={isDemoBuild() ? '/' : '/login'} replace />} />
    </Routes>
  )
}

