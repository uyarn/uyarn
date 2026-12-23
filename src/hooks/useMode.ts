import { useLayoutEffect, useState } from 'react';

const THEME_MODE = 'theme-mode';

// eslint-disable-next-line no-shadow
export enum EThemes {
  dark = 'dark',
  light = 'light',
}

function useMode() {
  const [mode, setMode] = useState(() =>
    localStorage.getItem(THEME_MODE) === EThemes.light ? EThemes.light : EThemes.dark,
  );

  useLayoutEffect(() => {
    document.documentElement.setAttribute(THEME_MODE, mode);
    localStorage.setItem(THEME_MODE, mode);
  }, [mode]);

  return { mode, setMode };
}

export default useMode;
export type TModeType = ReturnType<typeof useMode>;
