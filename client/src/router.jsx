import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import BookBrowsePage from './pages/BookBrowsePage';
import BookDetailPage from './pages/BookDetailPage';
import ReaderPage from './pages/ReaderPage';
import ProfilePage from './pages/ProfilePage';
import FavoritesPage from './pages/FavoritesPage';
import PurchaseHistoryPage from './pages/PurchaseHistoryPage';
import PricingPage from './pages/PricingPage';
import SubscriptionManagePage from './pages/SubscriptionManagePage';
import WishlistPage from './pages/WishlistPage';
import ReferralPage from './pages/ReferralPage';
import ChallengesPage from './pages/ChallengesPage';
import FeedPage from './pages/FeedPage';
import PublicProfilePage from './pages/PublicProfilePage';
import NotFoundPage from './pages/NotFoundPage';
import StudentDashboardPage from './pages/StudentDashboardPage';

// Admin
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminBooksPage from './pages/admin/AdminBooksPage';
import AdminBookCreatePage from './pages/admin/AdminBookCreatePage';
import AdminBookEditPage from './pages/admin/AdminBookEditPage';
import AdminCategoriesPage from './pages/admin/AdminCategoriesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminReviewsPage from './pages/admin/AdminReviewsPage';
import AdminSubscriptionPlansPage from './pages/admin/AdminSubscriptionPlansPage';
import AdminCouponsPage from './pages/admin/AdminCouponsPage';
import AdminVendorsPage from './pages/admin/AdminVendorsPage';
import AdminQAPage from './pages/admin/AdminQAPage';

// Vendor
import VendorLoginPage from './pages/vendor/VendorLoginPage';
import VendorRegisterPage from './pages/vendor/VendorRegisterPage';
import VendorDashboardPage from './pages/vendor/VendorDashboardPage';
import VendorBooksPage from './pages/vendor/VendorBooksPage';
import VendorUploadPage from './pages/vendor/VendorUploadPage';
import VendorAnalyticsPage from './pages/vendor/VendorAnalyticsPage';
import VendorPromotionsPage from './pages/vendor/VendorPromotionsPage';
import VendorProfilePage from './pages/vendor/VendorProfilePage';
import VendorQAPage from './pages/vendor/VendorQAPage';
import VendorLayout from './layouts/VendorLayout';

// University (under vendor)
import UniversityCurriculumPage from './pages/vendor/UniversityCurriculumPage';
import UniversityTeachersPage from './pages/vendor/UniversityTeachersPage';
import UniversityInviteCodesPage from './pages/vendor/UniversityInviteCodesPage';

// Teacher
import TeacherLoginPage from './pages/teacher/TeacherLoginPage';
import TeacherSetPasswordPage from './pages/teacher/TeacherSetPasswordPage';
import TeacherDashboardPage from './pages/teacher/TeacherDashboardPage';
import TeacherBooksPage from './pages/teacher/TeacherBooksPage';
import TeacherUploadPage from './pages/teacher/TeacherUploadPage';
import TeacherAnalyticsPage from './pages/teacher/TeacherAnalyticsPage';
import TeacherProfilePage from './pages/teacher/TeacherProfilePage';
import TeacherQAPage from './pages/teacher/TeacherQAPage';
import TeacherLayout from './layouts/TeacherLayout';
import TeacherRoute from './components/common/TeacherRoute';

// Student University
import UniversityJoinPage from './pages/UniversityJoinPage';
import MyUniversitiesPage from './pages/MyUniversitiesPage';

import ProtectedRoute from './components/common/ProtectedRoute';
import AdminRoute from './components/common/AdminRoute';
import VendorRoute from './components/common/VendorRoute';
import AdminLayout from './layouts/AdminLayout';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'books', element: <BookBrowsePage /> },
      { path: 'books/:slug', element: <BookDetailPage /> },
      { path: 'read/:bookSlug', element: <ProtectedRoute><ReaderPage /></ProtectedRoute> },
      {
        path: 'profile',
        element: <ProtectedRoute><ProfilePage /></ProtectedRoute>,
      },
      {
        path: 'dashboard',
        element: <ProtectedRoute><StudentDashboardPage /></ProtectedRoute>,
      },
      {
        path: 'favorites',
        element: <ProtectedRoute><FavoritesPage /></ProtectedRoute>,
      },
      {
        path: 'purchases',
        element: <ProtectedRoute><PurchaseHistoryPage /></ProtectedRoute>,
      },
      { path: 'pricing', element: <PricingPage /> },
      { path: 'sell-books', element: <VendorRegisterPage /> },
      { path: 'university-onboarding', element: <VendorRegisterPage /> },
      {
        path: 'subscription',
        element: <ProtectedRoute><SubscriptionManagePage /></ProtectedRoute>,
      },
      {
        path: 'wishlist',
        element: <ProtectedRoute><WishlistPage /></ProtectedRoute>,
      },
      {
        path: 'referrals',
        element: <ProtectedRoute><ReferralPage /></ProtectedRoute>,
      },
      {
        path: 'challenges',
        element: <ProtectedRoute><ChallengesPage /></ProtectedRoute>,
      },
      {
        path: 'feed',
        element: <ProtectedRoute><FeedPage /></ProtectedRoute>,
      },
      { path: 'user/:userId', element: <PublicProfilePage /> },

      // Admin
      { path: 'admin/login', element: <AdminLoginPage /> },
      {
        path: 'admin',
        element: <AdminRoute><AdminLayout /></AdminRoute>,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'books', element: <AdminBooksPage /> },
          { path: 'books/create', element: <AdminBookCreatePage /> },
          { path: 'books/:id/edit', element: <AdminBookEditPage /> },
          { path: 'categories', element: <AdminCategoriesPage /> },
          { path: 'users', element: <AdminUsersPage /> },
          { path: 'orders', element: <AdminOrdersPage /> },
          { path: 'qa', element: <AdminQAPage /> },
          { path: 'reviews', element: <AdminReviewsPage /> },
          { path: 'subscription-plans', element: <AdminSubscriptionPlansPage /> },
          { path: 'coupons', element: <AdminCouponsPage /> },
          { path: 'vendors', element: <AdminVendorsPage /> },
        ],
      },

      // Vendor portal
      { path: 'vendor/login', element: <VendorLoginPage /> },
      { path: 'vendor/register', element: <VendorRegisterPage /> },
      {
        path: 'vendor',
        element: <VendorRoute><VendorLayout /></VendorRoute>,
        children: [
          { index: true, element: <VendorDashboardPage /> },
          { path: 'books', element: <VendorBooksPage /> },
          { path: 'books/upload', element: <VendorUploadPage /> },
          { path: 'analytics', element: <VendorAnalyticsPage /> },
          { path: 'qa', element: <VendorQAPage /> },
          { path: 'promotions', element: <VendorPromotionsPage /> },
          { path: 'profile', element: <VendorProfilePage /> },
          // University-specific pages (shown only for institution vendors)
          { path: 'curriculum', element: <UniversityCurriculumPage /> },
          { path: 'teachers', element: <UniversityTeachersPage /> },
          { path: 'invite-codes', element: <UniversityInviteCodesPage /> },
        ],
      },

      // Teacher portal
      { path: 'teacher/login', element: <TeacherLoginPage /> },
      { path: 'teacher/set-password', element: <TeacherSetPasswordPage /> },
      { path: 'teacher/setup', element: <TeacherSetPasswordPage /> },
      {
        path: 'teacher',
        element: <TeacherRoute><TeacherLayout /></TeacherRoute>,
        children: [
          { index: true, element: <TeacherDashboardPage /> },
          { path: 'books', element: <TeacherBooksPage /> },
          { path: 'books/upload', element: <TeacherUploadPage /> },
          { path: 'analytics', element: <TeacherAnalyticsPage /> },
          { path: 'qa', element: <TeacherQAPage /> },
          { path: 'profile', element: <TeacherProfilePage /> },
        ],
      },

      // Student university access
      { path: 'join-university', element: <ProtectedRoute><UniversityJoinPage /></ProtectedRoute> },
      { path: 'my-universities', element: <ProtectedRoute><MyUniversitiesPage /></ProtectedRoute> },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default router;
