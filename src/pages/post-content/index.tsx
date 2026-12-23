import React, { useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import { NotionRenderer } from 'react-notion-x';
import { Code } from 'react-notion-x/build/third-party/code';
import { Collection } from 'react-notion-x/build/third-party/collection';
import { Equation } from 'react-notion-x/build/third-party/equation';
import { Modal } from 'react-notion-x/build/third-party/modal';
import { Pdf } from 'react-notion-x/build/third-party/pdf';

import { ChevronLeftIcon } from 'tdesign-icons-react';
import PageState from '@/layouts/PageState';
import usePostDetail from '@/requests/query-post-detail';
import RootContext from '@/layouts/rootContext';
import { EThemes } from '@/hooks/useMode';

import Style from './index.module.css';

import 'react-notion-x/src/styles.css';
import 'prismjs/themes/prism-tomorrow.css';

export default () => {
  const { id = '' } = useParams();
  const { mode, currentLang } = useContext(RootContext);
  const { data, error, isLoading, mutate } = usePostDetail(id);

  return (
    <div className={Style.pagePostContent}>
      <Link className="back-link" to="/posts">
        <ChevronLeftIcon />
        {currentLang.common.back}
      </Link>
      {isLoading && <PageState />}
      {error && !data && !isLoading && (
        <PageState message={currentLang.posts.contentLoadError} retry={() => mutate()} />
      )}
      {data && (
        <NotionRenderer
          recordMap={data}
          fullPage
          disableHeader
          darkMode={mode === EThemes.dark}
          components={{ Code, Collection, Equation, Pdf, Modal }}
        />
      )}
    </div>
  );
};
