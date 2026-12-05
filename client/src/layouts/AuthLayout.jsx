import React from 'react';
import { Outlet } from 'react-router-dom';
import SeoHead from '../components/seo/SeoHead';

/**
 * Clean Authentication Flow Outlet
 * Enforces noindex/nofollow so login/reset routes stay strictly excluded from search engines.
 */
export const AuthLayout = () => {
  return (
    <>
      <SeoHead forceNoIndex seoMeta={{ title: 'Portal Login | College Portal', isPrivate: true }} />
      <Outlet />
    </>
  );
};

export default AuthLayout;
