import useSWR from 'swr';
import fetchJson from './fetch-json';

export interface AlbumNode {
  name: string;
  type: string;
  Preview?: string;
  originPath?: string;
  children?: AlbumNode[];
}

const endpoint = 'https://1251590861-3vml8627u8.ap-shanghai.tencentscf.com/images';

async function fetchAlbums(url: string): Promise<AlbumNode[]> {
  const albums = await fetchJson(url);
  if (!Array.isArray(albums)) throw new Error('Invalid album list');
  return albums;
}

export default function useAlbums() {
  return useSWR(endpoint, fetchAlbums, { shouldRetryOnError: false, dedupingInterval: 60000 });
}
