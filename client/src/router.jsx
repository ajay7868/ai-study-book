import { createBrowserRouter } from 'react-router-dom';
import lazyWithRetry from './utils/lazyWithRetry';
import App from './App';
import HomePage from './pages/HomePage';
import ProtectedRoute from './components/common/ProtectedRoute';
import AdminRoute from './components/common/AdminRoute';
import VendorRoute from './components/common/VendorRoute';
import TeacherRoute from './components/common/TeacherRoute';

const LoginPage = lazyWithRetry(() => import('./pages/LoginPage'));
const BookBrowsePage = lazyWithRetry(() => import('./pages/BookBrowsePage'));
const BookDetailPage = lazyWithRetry(() => import('./pages/BookDetailPage'));
const ReaderPage = lazyWithRetry(() => import('./pages/ReaderPage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const FavoritesPage = lazyWithRetry(() => import('./pages/FavoritesPage'));
const PurchaseHistoryPage = lazyWithRetry(() => import('./pages/PurchaseHistoryPage'));
const OrderStatusPage = lazyWithRetry(() => import('./pages/OrderStatusPage'));
const PricingPage = lazyWithRetry(() => import('./pages/PricingPage'));
const SubscriptionManagePage = lazyWithRetry(() => import('./pages/SubscriptionManagePage'));
const WishlistPage = lazyWithRetry(() => import('./pages/WishlistPage'));
const ReferralPage = lazyWithRetry(() => import('./pages/ReferralPage'));
const ChallengesPage = lazyWithRetry(() => import('./pages/ChallengesPage'));
const FeedPage = lazyWithRetry(() => import('./pages/FeedPage'));
const PublicProfilePage = lazyWithRetry(() => import('./pages/PublicProfilePage'));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));
const StudentDashboardPage = lazyWithRetry(() => import('./pages/StudentDashboardPage'));

// Admin
const AdminLoginPage = lazyWithRetry(() => import('./pages/admin/AdminLoginPage'));
const AdminDashboardPage = lazyWithRetry(() => import('./pages/admin/AdminDashboardPage'));
const AdminBooksPage = lazyWithRetry(() => import('./pages/admin/AdminBooksPage'));
const AdminBookCreatePage = lazyWithRetry(() => import('./pages/admin/AdminBookCreatePage'));
const AdminBookEditPage = lazyWithRetry(() => import('./pages/admin/AdminBookEditPage'));
const AdminCategoriesPage = lazyWithRetry(() => import('./pages/admin/AdminCategoriesPage'));
const AdminUsersPage = lazyWithRetry(() => import('./pages/admin/AdminUsersPage'));
const AdminOrdersPage = lazyWithRetry(() => import('./pages/admin/AdminOrdersPage'));
const AdminReviewsPage = lazyWithRetry(() => import('./pages/admin/AdminReviewsPage'));
const AdminSubscriptionPlansPage = lazyWithRetry(() => import('./pages/admin/AdminSubscriptionPlansPage'));
const AdminCouponsPage = lazyWithRetry(() => import('./pages/admin/AdminCouponsPage'));
const AdminVendorsPage = lazyWithRetry(() => import('./pages/admin/AdminVendorsPage'));
const AdminQAPage = lazyWithRetry(() => import('./pages/admin/AdminQAPage'));
const AdminLayout = lazyWithRetry(() => import('./layouts/AdminLayout'));

// Vendor
const VendorLoginPage = lazyWithRetry(() => import('./pages/vendor/VendorLoginPage'));
const VendorRegisterPage = lazyWithRetry(() => import('./pages/vendor/VendorRegisterPage'));
const VendorDashboardPage = lazyWithRetry(() => import('./pages/vendor/VendorDashboardPage'));
const VendorBooksPage = lazyWithRetry(() => import('./pages/vendor/VendorBooksPage'));
const VendorUploadPage = lazyWithRetry(() => import('./pages/vendor/VendorUploadPage'));
const VendorAnalyticsPage = lazyWithRetry(() => import('./pages/vendor/VendorAnalyticsPage'));
const VendorPromotionsPage = lazyWithRetry(() => import('./pages/vendor/VendorPromotionsPage'));
const VendorProfilePage = lazyWithRetry(() => import('./pages/vendor/VendorProfilePage'));
const VendorQAPage = lazyWithRetry(() => import('./pages/vendor/VendorQAPage'));
const VendorLayout = lazyWithRetry(() => import('./layouts/VendorLayout'));

// University (under vendor)
const UniversityCurriculumPage = lazyWithRetry(() => import('./pages/vendor/UniversityCurriculumPage'));
const UniversityTeachersPage = lazyWithRetry(() => import('./pages/vendor/UniversityTeachersPage'));
const UniversityInviteCodesPage = lazyWithRetry(() => import('./pages/vendor/UniversityInviteCodesPage'));

// Teacher
const TeacherLoginPage = lazyWithRetry(() => import('./pages/teacher/TeacherLoginPage'));
const TeacherSetPasswordPage = lazyWithRetry(() => import('./pages/teacher/TeacherSetPasswordPage'));
const TeacherDashboardPage = lazyWithRetry(() => import('./pages/teacher/TeacherDashboardPage'));
const TeacherBooksPage = lazyWithRetry(() => import('./pages/teacher/TeacherBooksPage'));
const TeacherUploadPage = lazyWithRetry(() => import('./pages/teacher/TeacherUploadPage'));
const TeacherAnalyticsPage = lazyWithRetry(() => import('./pages/teacher/TeacherAnalyticsPage'));
const TeacherProfilePage = lazyWithRetry(() => import('./pages/teacher/TeacherProfilePage'));
const TeacherQAPage = lazyWithRetry(() => import('./pages/teacher/TeacherQAPage'));
const TeacherLayout = lazyWithRetry(() => import('./layouts/TeacherLayout'));

// Student University
const UniversityJoinPage = lazyWithRetry(() => import('./pages/UniversityJoinPage'));
const MyUniversitiesPage = lazyWithRetry(() => import('./pages/MyUniversitiesPage'));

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
      {
        path: 'purchases/:orderId',
        element: <ProtectedRoute><OrderStatusPage /></ProtectedRoute>,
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
