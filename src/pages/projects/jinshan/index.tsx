import React from 'react';
import { useLocation } from 'react-router-dom';
import Style from './index.module.css';

export default () => {
  const { hash } = useLocation();
  const src = `/projects/jinshan-app/index.html${hash}`;

  return (
    <iframe
      className={Style.frame}
      src={src}
      title="潮州市金山中学 · 桥东校区 | 3D 校园"
      allow="fullscreen"
    />
  );
};
