import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { BackHandler } from 'react-native';
import { setActiveNavigationPath } from '../api/client';

const RouterContext = createContext(null);

function parsePathAndQuery(rawTarget = '/login') {
  const str = String(rawTarget || '/login').trim() || '/login';
  const qIndex = str.indexOf('?');
  if (qIndex === -1) {
    return { pathname: str.startsWith('/') ? str : `/${str}`, search: '' };
  }
  const pathname = str.slice(0, qIndex) || '/login';
  const search = str.slice(qIndex);
  return {
    pathname: pathname.startsWith('/') ? pathname : `/${pathname}`,
    search,
  };
}

export function RouterProvider({ initialPath = '/login', children }) {
  const [history, setHistory] = useState(() => {
    const parsed = parsePathAndQuery(initialPath);
    return [{ pathname: parsed.pathname, search: parsed.search, state: null }];
  });

  const currentEntry = history[history.length - 1] || {
    pathname: '/login',
    search: '',
    state: null,
  };

  useEffect(() => {
    setActiveNavigationPath(currentEntry.pathname);
  }, [currentEntry.pathname]);

  const navigate = useCallback((to, options = {}) => {
    if (typeof to === 'number') {
      if (to < 0) {
        setHistory((prev) => (prev.length > 1 ? prev.slice(0, prev.length + to) : prev));
      }
      return;
    }
    const { pathname, search } = parsePathAndQuery(to);
    const nextEntry = {
      pathname,
      search,
      state: options?.state ?? null,
    };
    setHistory((prev) => {
      if (options?.replace) {
        const base = prev.slice(0, -1);
        return [...base, nextEntry];
      }
      return [...prev, nextEntry];
    });
  }, []);

  const setSearchParams = useCallback((nextInit) => {
    setHistory((prev) => {
      const last = prev[prev.length - 1] || { pathname: '/login', search: '', state: null };
      const curParams = new URLSearchParams(last.search || '');
      const resolved =
        typeof nextInit === 'function' ? nextInit(curParams) : nextInit;
      const nextParams =
        resolved instanceof URLSearchParams
          ? resolved
          : new URLSearchParams(resolved || {});
      const qs = nextParams.toString();
      const updated = { ...last, search: qs ? `?${qs}` : '' };
      return [...prev.slice(0, -1), updated];
    });
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (history.length > 1) {
        setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [history.length]);

  const searchParams = useMemo(
    () => new URLSearchParams(currentEntry.search || ''),
    [currentEntry.search]
  );

  const value = useMemo(
    () => ({
      location: currentEntry,
      navigate,
      searchParams,
      setSearchParams,
      canGoBack: history.length > 1,
    }),
    [currentEntry, navigate, searchParams, setSearchParams, history.length]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useNavigate() {
  const ctx = useContext(RouterContext);
  return ctx?.navigate || (() => {});
}

export function useLocation() {
  const ctx = useContext(RouterContext);
  return ctx?.location || { pathname: '/login', search: '', state: null };
}

export function useSearchParams() {
  const ctx = useContext(RouterContext);
  return [ctx?.searchParams || new URLSearchParams(), ctx?.setSearchParams || (() => {})];
}

export function NavigateRedirect({ to, replace = true }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace });
  }, [navigate, to, replace]);
  return null;
}

export function useOutletContextCompat(ctxValue = null) {
  return ctxValue;
}
