import React, { Suspense, memo, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { Layout } from 'tdesign-react';
import routers from '@/routes/index';
import type { TRenderRoutes } from '@/types/routes';
import RootContext from './rootContext';
import PageState from './PageState';

const { Content } = Layout;

const renderRoutes: TRenderRoutes = (routes) =>
  routes.map((route, index: number) => {
    const { Component, children, redirect } = route;
    const currentPath = route.path;

    if (redirect) return <Route key={index} path={currentPath} element={<Navigate to={redirect} replace />} />;

    if (Component) {
      // 有路由菜单
      return <Route key={index} path={currentPath} element={<Component />} />;
    }
    return children ? renderRoutes(children, currentPath) : null;
  });

class PageBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <RootContext.Consumer>
        {({ currentLang }) => (
          <PageState message={currentLang.common.unavailable} retry={() => window.location.reload()} />
        )}
      </RootContext.Consumer>
    );
  }
}

const AppRouter = () => {
  const { pathname, hash } = useLocation();
  const action = useNavigationType();
  useLayoutEffect(() => {
    if (action !== 'POP' && !hash) window.scrollTo(0, 0);
  }, [pathname, action, hash]);

  return (
    <Content>
      <PageBoundary key={pathname}>
        <Suspense fallback={<PageState />}>
          <Routes>{renderRoutes(routers)}</Routes>
        </Suspense>
      </PageBoundary>
    </Content>
  );
};

export default memo(AppRouter);
