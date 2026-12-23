import React, { useContext, useEffect, useRef, useState } from 'react';
import { Layout } from 'tdesign-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  MoonIcon,
  SunRisingIcon,
  Translate1Icon,
  LogoGithubFilledIcon,
  MenuFoldIcon,
  MenuUnfoldIcon,
} from 'tdesign-icons-react';

import routes from '@/routes/index';
import { EThemes } from '@/hooks/useMode';
import { ELang } from '@/hooks/useLang';
import RootContext from '@/layouts/rootContext';
import { ReactComponent as UyarnProfile } from '@/assets/uyarn.svg';

const menuRoutes = routes.filter((route) => route.visibility !== false);

export default () => {
  const { setLang, lang, currentLang, mode, setMode } = useContext(RootContext);
  const { navigation } = currentLang;
  const dark = mode === EThemes.dark;
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <Layout.Header>
      <div className="site-header" ref={header}>
        <Link className="site-logo" to="/posts" aria-label={navigation.posts} onClick={() => setOpen(false)}>
          <UyarnProfile />
        </Link>
        <button
          type="button"
          className="menu-toggle"
          ref={menuButton}
          aria-label={navigation.menu}
          aria-controls="site-nav"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <MenuFoldIcon /> : <MenuUnfoldIcon />}
        </button>
        <nav id="site-nav" className={open ? 'is-open' : ''} aria-label={navigation.menu}>
          {menuRoutes.map(({ path, titleKey }) => (
            <NavLink key={path} to={path} onClick={() => setOpen(false)}>
              {titleKey && navigation[titleKey]}
            </NavLink>
          ))}
        </nav>
        <div className="site-actions">
          <a
            href="https://github.com/uyarn"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={navigation.github}
            title={navigation.github}
          >
            <LogoGithubFilledIcon />
          </a>
          <button
            type="button"
            aria-label={navigation.switchLanguage}
            title={navigation.switchLanguage}
            onClick={() => setLang(lang === ELang.enUS ? ELang.zhCN : ELang.enUS)}
          >
            <Translate1Icon />
          </button>
          <button
            type="button"
            aria-label={navigation.theme}
            title={navigation.theme}
            aria-pressed={dark}
            onClick={() => setMode(dark ? EThemes.light : EThemes.dark)}
          >
            {dark ? <MoonIcon /> : <SunRisingIcon />}
          </button>
        </div>
      </div>
    </Layout.Header>
  );
};
