import React from 'react';
import { Outlet } from 'react-router-dom';

/**
 * Clean Authentication Flow Outlet
 * Allows auth views (LoginPage, ForgotPasswordPage, ResetPasswordPage)
 * to render full-bleed, responsive layouts with their own dedicated design surfaces.
 */
export const AuthLayout = () => {
  return <Outlet />;
};

export default AuthLayout;
