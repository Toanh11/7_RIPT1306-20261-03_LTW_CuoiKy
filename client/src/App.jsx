import { Link, Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import MainLayout from "./layouts/MainLayout";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import MyTicketsPage from "./pages/MyTicketsPage";
import MovieDetailPage from "./pages/MovieDetailPage";
import RegisterPage from "./pages/RegisterPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import AdminHomePage from "./pages/admin/AdminHomePage";
import MovieFormPage from "./pages/admin/MovieFormPage";
import MovieListPage from "./pages/admin/MovieListPage";
import RoomFormPage from "./pages/admin/RoomFormPage";
import RoomListPage from "./pages/admin/RoomListPage";
import VoucherFormPage from "./pages/admin/VoucherFormPage";
import VoucherListPage from "./pages/admin/VoucherListPage";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminShowtimesPage from "./pages/AdminShowtimesPage";
import SeatSelectionPage from "./pages/SeatSelectionPage";
import BookingCheckoutPage from "./pages/BookingCheckoutPage";
import AdminStatsPage from "./pages/AdminStatsPage";
import { useAuth } from "./context/AuthContext";
import AdminCombosPage from "./pages/AdminCombosPage";
import AdminCheckInPage from "./pages/AdminCheckInPage";
import SchedulePage from "./pages/SchedulePage";
import PromotionsPage from "./pages/PromotionsPage";
import TicketPricePage from "./pages/TicketPricePage";
import ProfilePage from "./pages/ProfilePage";


const NotFoundPage = () => (
  <section className="not-found page-container">
    <span className="eyebrow">404 KHÔNG TÌM THẤY</span>
    <h1>Trang này đã rời rạp</h1>
    <p>Đường dẫn bạn truy cập không tồn tại / đã được thay đổi</p>
    <Link className="button button--primary" to="/">Về trang chủ</Link>
  </section>
);

const BlockAdmin = ({ children }) => {
  const { user } = useAuth();
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  return children;
};

const App = () => (
  <Routes>
    <Route element={<MainLayout />}>
      <Route index element={<HomePage />} />
      <Route path="movies/:id" element={<BlockAdmin><MovieDetailPage /></BlockAdmin>} />
      <Route path="/schedule" element={<SchedulePage />} />
      <Route path="/promotions" element={<PromotionsPage />} />
      <Route path="/ticket-prices" element={<TicketPricePage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="verify-email" element={<VerifyEmailPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="my-tickets" element={<ProtectedRoute customerOnly><MyTicketsPage /></ProtectedRoute>} />
      <Route path="profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route
        path="showtimes/:showtimeId/seats"
        element={<ProtectedRoute customerOnly><SeatSelectionPage /></ProtectedRoute>}
      />
      <Route
        path="booking/:bookingId/:step"
        element={<ProtectedRoute customerOnly><BookingCheckoutPage /></ProtectedRoute>}
      />
      <Route
        path="admin"
        element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}
      >
        <Route index element={<AdminHomePage />} />
        <Route path="movies" element={<MovieListPage />} />
        
        <Route path="movies/new" element={<MovieFormPage />} />
        <Route path="movies/:id/edit" element={<MovieFormPage />} />
        <Route path="rooms" element={<RoomListPage />} />
        <Route path="rooms/new" element={<RoomFormPage />} />
        <Route path="rooms/:id/edit" element={<RoomFormPage />} />
        <Route path="combos" element={<AdminCombosPage />} />
        <Route path="check-in" element={<AdminCheckInPage />} />
        <Route path="showtimes" element={<AdminShowtimesPage />} />
        <Route path="stats" element={<AdminStatsPage />} />
        <Route path="vouchers" element={<VoucherListPage />} />
        <Route path="vouchers/new" element={<VoucherFormPage />} />
        <Route path="vouchers/:id/edit" element={<VoucherFormPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
        
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);

export default App;
