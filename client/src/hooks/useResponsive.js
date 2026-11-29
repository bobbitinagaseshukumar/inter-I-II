import { useState, useEffect } from 'react';

/**
 * Custom hook for reactive viewport breakpoints.
 */
export const useResponsive = () => {
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let timeoutId = null;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setWindowWidth(window.innerWidth);
      }, 100);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return {
    width: windowWidth,
    isExtraSmallMobile: windowWidth < 360,
    isMobile: windowWidth < 600,
    isSmallTablet: windowWidth >= 600 && windowWidth < 768,
    isTablet: windowWidth >= 768 && windowWidth < 1024,
    isLaptop: windowWidth >= 1024 && windowWidth < 1280,
    isDesktop: windowWidth >= 1280,
    isLargeDesktop: windowWidth >= 1440,
    isWide: windowWidth >= 1920,
    isUltraWide: windowWidth >= 2560,
    // Device classification helpers
    isTouchDevice: typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0),
  };
};

export default useResponsive;
