import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { GraduationCap, Menu, X, LogIn, ArrowRight } from 'lucide-react';
import { publicNavigation } from '../../config/navigation.config';
import { Button } from '../ui/Button/Button';
import { IconButton } from '../ui/Button/IconButton';

/**
 * Public Website Header
 * Accessible, responsive, with desktop horizontal menu and mobile slide drawer.
 */
export const PublicHeader = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  // Close drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Lock body scroll and listen for Escape key when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') setMobileMenuOpen(false);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-[1100] bg-white/95 backdrop-blur-md border-b border-[#E1E7EC] shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18">
          {/* Institution Logo & Identity */}
          <Link
            to="/"
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#183B56] rounded-md"
          >
            <div className="w-10 h-10 rounded-lg bg-[#183B56] flex items-center justify-center text-white shadow-xs group-hover:bg-[#102A43] transition-colors">
              <GraduationCap className="w-6 h-6 text-[#C49A45]" />
            </div>
            <div>
              <span className="font-bold text-[#172B3A] text-base sm:text-lg block leading-tight tracking-tight">
                Intermediate College Portal
              </span>
              <span className="text-2xs font-semibold uppercase tracking-wider text-[#627386] block">
                MPC • BiPC • MA Streams
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Public website navigation"
            className="hidden lg:flex items-center space-x-1 xl:space-x-2 text-sm font-medium text-[#627386]"
          >
            {publicNavigation.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    px-3 py-2 rounded-md transition-colors text-xs font-semibold uppercase tracking-wider
                    ${isActive
                      ? 'text-[#183B56] bg-[#EEF5FA]'
                      : 'hover:text-[#183B56] hover:bg-[#F0F3F6]'
                    }
                  `}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Action CTAs: Admissions & Login */}
          <div className="hidden sm:flex items-center gap-3">
            <Link to="/login">
              <Button size="sm" variant="ghost" leftIcon={LogIn}>
                Portal Login
              </Button>
            </Link>
            <Link to="/login?redirect=/admissions">
              <Button size="sm" variant="primary" rightIcon={ArrowRight}>
                Admissions 2026-27
              </Button>
            </Link>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link to="/login" className="sm:hidden">
              <IconButton icon={LogIn} variant="ghost" size="sm" ariaLabel="Portal Login" />
            </Link>
            <IconButton
              icon={Menu}
              variant="ghost"
              size="md"
              ariaLabel="Open main navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            />
          </div>
        </div>
      </div>

      {/* Mobile Slide-in Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[1400] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#102A43]/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Surface */}
          <div className="fixed inset-y-0 right-0 max-w-xs w-full bg-white shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[#EEF2F6]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-md bg-[#183B56] flex items-center justify-center text-[#C49A45]">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-bold text-sm text-[#172B3A]">Navigation Menu</span>
              </div>
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                ariaLabel="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              />
            </div>

            {/* Nav Links */}
            <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
              {publicNavigation.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`
                      flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors
                      ${isActive
                        ? 'bg-[#EEF5FA] text-[#183B56] font-semibold'
                        : 'text-[#627386] hover:bg-[#F0F3F6] hover:text-[#172B3A]'
                      }
                    `}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-[#EEF2F6] space-y-2 bg-[#F7F8FA]">
              <Link to="/login" className="block w-full">
                <Button variant="secondary" size="md" fullWidth leftIcon={LogIn}>
                  Portal Sign In
                </Button>
              </Link>
              <Link to="/login?redirect=/admissions" className="block w-full">
                <Button variant="primary" size="md" fullWidth rightIcon={ArrowRight}>
                  Apply for Admission
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default PublicHeader;
