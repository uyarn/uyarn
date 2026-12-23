import { useEffect, useState } from 'react';

import cn from '../i18n/zh-cn';
import en from '../i18n/en-us';

// eslint-disable-next-line no-shadow
export enum ELang {
  zhCN = 'zh-cn',
  enUS = 'en-us',
}

function useLang() {
  const [lang, setLang] = useState(() => (localStorage.getItem('language') === ELang.zhCN ? ELang.zhCN : ELang.enUS));

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('language', lang);
  }, [lang]);

  const currentLang: Record<string, any> = lang === ELang.zhCN ? cn : en;
  return {
    lang,
    setLang,
    currentLang,
  };
}

export default useLang;

export type TLangType = ReturnType<typeof useLang>;
