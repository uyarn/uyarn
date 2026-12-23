import React, { useContext } from 'react';
import { ImageViewer, Image } from 'tdesign-react';
import { ChevronLeftIcon } from 'tdesign-icons-react';
import { Link, useParams } from 'react-router-dom';

import RootContext from '@/layouts/rootContext';
import PageState from '@/layouts/PageState';
import useAlbums from '@/requests/query-albums';
import styles from '@/pages/albums/index.module.css';

export default () => {
  const { id = '' } = useParams();
  const { currentLang } = useContext(RootContext);
  const { albums } = currentLang;
  const { data, isLoading, error, mutate } = useAlbums();
  const album = data?.find(({ name }) => name.toLowerCase() === id.toLowerCase());
  const items = album?.children ?? [];
  const images = items.flatMap((item) => (item.type === 'file' && item.originPath ? [item.originPath] : []));
  const folders = items.filter((item) => item.type === 'directory');

  return (
    <div className={styles.detail}>
      <div className={styles.heading}>
        <Link className="back-link" to="/albums">
          <ChevronLeftIcon />
          {albums.title}
        </Link>
        <h1>{album?.name || id}</h1>
      </div>
      {isLoading && <PageState />}
      {!isLoading && !album && (
        <PageState message={albums.contentLoadError} retry={error ? () => mutate() : undefined} />
      )}
      {album && !items.length && <PageState message={albums.noPhotos} />}
      <div className={styles.gallery}>
        {!!images.length && (
          <ImageViewer
            images={images}
            closeOnOverlay
            trigger={({ open }) => (
              <>
                {images.map((src, index) => (
                  <button type="button" key={src} className={styles.tile} onClick={() => open(index)}>
                    <Image src={src} alt={`${album?.name} ${index + 1}`} fit="cover" lazy />
                  </button>
                ))}
              </>
            )}
          />
        )}
        {folders.map((folder) => (
          <ImageViewer
            key={folder.name}
            images={folder.children?.flatMap((file) => (file.originPath ? [file.originPath] : []))}
            closeOnOverlay
            trigger={({ open }) => (
              <button type="button" className={styles.tile} disabled={!folder.children?.length} onClick={() => open()}>
                <Image src={folder.Preview} alt="" fit="cover" lazy />
                <span>{folder.name}</span>
              </button>
            )}
          />
        ))}
      </div>
    </div>
  );
};
