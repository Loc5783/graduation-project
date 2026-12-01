import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * Hook quản lý vòng đời trạng thái UI shell (sidebar mobile, user menu, focus a11y và logout).
 */
export function useLayoutShell({ logout }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const menuToggleRef = useRef(null);
  const closeBtnRef = useRef(null);
  const wasOpenedRef = useRef(false);
  const userMenuBtnRef = useRef(null);
  const userMenuContainerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (userMenuContainerRef.current && !userMenuContainerRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isUserMenuOpen) {
        setIsUserMenuOpen(false);
        userMenuBtnRef.current?.focus();
      }
    };
    if (isUserMenuOpen) {
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      wasOpenedRef.current = true;
      closeBtnRef.current?.focus();
    } else if (wasOpenedRef.current) {
      menuToggleRef.current?.focus();
      wasOpenedRef.current = false;
    }
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const handleLogout = useCallback(async () => {
    setLogoutNotice(null);
    setIsLoggingOut(true);
    try {
      const res = await logout();
      if (res && res.success) {
        navigate('/login', { replace: true });
      } else {
        setLogoutNotice(res?.code || { code: 'LOGOUT_FAILED', message: res?.message });
      }
    } catch (err) {
      setLogoutNotice({ code: 'LOGOUT_FAILED', message: err.message });
    } finally {
      setIsLoggingOut(false);
    }
  }, [logout, navigate]);

  return {
    location,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    logoutNotice,
    isLoggingOut,
    isUserMenuOpen,
    setIsUserMenuOpen,
    menuToggleRef,
    closeBtnRef,
    userMenuBtnRef,
    userMenuContainerRef,
    handleLogout
  };
}
