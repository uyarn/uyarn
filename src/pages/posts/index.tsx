import React, { useContext } from 'react';
import { Image } from 'tdesign-react';
import { ChevronRightIcon } from 'tdesign-icons-react';
import { Link } from 'react-router-dom';

import usePostList from '@/requests/query-post-list';
import RootContext from '@/layouts/rootContext';
import PageState from '@/layouts/PageState';
import styles from './index.module.css';

export default () => {
  const { data, error, isLoading, mutate } = usePostList();
  const { currentLang } = useContext(RootContext);
  const { posts } = currentLang;

  if (isLoading) return <PageState />;
  if (error && !data) return <PageState message={posts.loadError} retry={() => mutate()} />;
  if (!data?.length) return <PageState message={posts.empty} />;

  return (
    <div className={styles.pagePosts}>
      {data.map(({ id, cover, properties }) => {
        const src = cover?.file?.url || cover?.external?.url;
        const date = properties.PostDate?.date?.start;
        const tags = properties.Tags?.multi_select;
        return (
          <Link className={styles.card} key={id} to={`/posts/${id.replace(/-/g, '')}`}>
            {src && <Image className={styles.cover} src={src} fit="cover" lazy alt="" />}
            <div className={styles.body}>
              {!!tags?.length && (
                <div className={styles.tags}>
                  {tags.map(({ name, color }) => (
                    <span key={name}>
                      <i style={{ backgroundColor: color }} />
                      {name}
                    </span>
                  ))}
                </div>
              )}
              <h2>{properties.Name?.title.map((part) => part.plain_text).join('')}</h2>
              <div className={styles.meta}>
                <time dateTime={date}>{date}</time>
                <span>
                  {posts.viewDetail}
                  <ChevronRightIcon />
                </span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
};
