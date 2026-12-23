import React, { useContext } from 'react';
import { Image } from 'tdesign-react';
import { Link } from 'react-router-dom';
import RootContext from '@/layouts/rootContext';
import PageState from '@/layouts/PageState';
import useAlbums from '@/requests/query-albums';
import styles from './index.module.css';

export default () => {
  const { data, isLoading, error, mutate } = useAlbums();
  const { currentLang } = useContext(RootContext);
  const albums = data?.filter(({ name }) => name.toLowerCase() !== 'travel');

  if (isLoading) return <PageState />;
  if (error && !data) return <PageState message={currentLang.albums.loadError} retry={() => mutate()} />;
  if (!albums?.length) return <PageState message={currentLang.albums.empty} />;

  return (
    <div className={`${styles.gallery} ${styles.overview}`}>
      {albums.map((album) => (
        <Link className={styles.tile} key={album.name} to={`/albums/${encodeURIComponent(album.name)}`}>
          <Image src={album.Preview} alt="" fit="cover" />
          <span>{album.name}</span>
        </Link>
      ))}
    </div>
  );
};
