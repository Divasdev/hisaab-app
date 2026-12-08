import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { SPENDING } from './lib/features';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import WelcomePage from './pages/WelcomePage';
import HomePage from './pages/HomePage';
import NewGroupPage from './pages/NewGroupPage';
import GroupPage from './pages/group/GroupPage';
import ExpenseFormPage from './pages/ExpenseFormPage';
import ExpenseDetailPage from './pages/ExpenseDetailPage';
import SettleUpPage from './pages/SettleUpPage';
import MembersPage from './pages/MembersPage';
import JoinPage from './pages/JoinPage';
import AccountPage from './pages/AccountPage';
import DesignPage from './pages/DesignPage';
import NotFoundPage from './pages/NotFoundPage';

// The spending half of the app is downloaded the first time someone opens it.
const SpendingPage = lazy(() => import('./pages/spending/SpendingPage'));
const LinesPage = lazy(() => import('./pages/spending/LinesPage'));
const TransactionPage = lazy(() => import('./pages/spending/TransactionPage'));
const TransactionFormPage = lazy(() => import('./pages/spending/TransactionFormPage'));
const ReviewPage = lazy(() => import('./pages/spending/ReviewPage'));
const ImportPage = lazy(() => import('./pages/spending/ImportPage'));
const SourcesPage = lazy(() => import('./pages/spending/SourcesPage'));

const SpendingOutlet = () => (
  <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
    <Outlet />
  </Suspense>
);

// Frontend URLs never start with /api, so they can't clash with the backend later.
export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot" element={<ForgotPasswordPage />} />
      </Route>
      {/* Open whether or not you are logged in: a reset link logs you in as the account it belongs to. */}
      <Route path="/reset/:token" element={<ResetPasswordPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/join/:token" element={<JoinPage />} />
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="/groups" element={<Navigate to="/" replace />} />
          <Route path="/groups/new" element={<NewGroupPage />} />
          <Route path="/groups/:groupId" element={<GroupPage />} />
          <Route path="/groups/:groupId/add" element={<ExpenseFormPage />} />
          <Route path="/groups/:groupId/expenses/:expenseId" element={<ExpenseDetailPage />} />
          <Route path="/groups/:groupId/expenses/:expenseId/edit" element={<ExpenseFormPage />} />
          <Route path="/groups/:groupId/settle" element={<SettleUpPage />} />
          <Route path="/groups/:groupId/members" element={<MembersPage />} />
          <Route element={SPENDING ? <SpendingOutlet /> : <Navigate to="/" replace />}>
            <Route path="/spending" element={<SpendingPage />} />
            <Route path="/spending/all" element={<LinesPage />} />
            <Route path="/spending/review" element={<ReviewPage />} />
            <Route path="/spending/import" element={<ImportPage />} />
            <Route path="/spending/sources" element={<SourcesPage />} />
            <Route path="/spending/new" element={<TransactionFormPage />} />
            <Route path="/spending/:paymentId" element={<TransactionPage />} />
            <Route path="/spending/:paymentId/edit" element={<TransactionFormPage />} />
          </Route>
          <Route path="/account" element={<AccountPage />} />
        </Route>
      </Route>

      <Route path="/design" element={<DesignPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
