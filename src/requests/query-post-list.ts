import useSWR from 'swr';
import { HOST } from './constants';
import fetchJson from './fetch-json';

type Post = {
  id: string;
  cover?: { file?: { url: string }; external?: { url: string } };
  properties: {
    PostDate?: { date?: { start: string } };
    Name?: { title: { plain_text: string }[] };
    Tags?: { multi_select: { name: string; color: string }[] };
  };
};

async function fetchPosts(url: string): Promise<Post[]> {
  const posts = await fetchJson(url);
  if (!Array.isArray(posts)) throw new Error('Invalid post list');
  return posts.sort((a, b) =>
    (b.properties.PostDate?.date?.start ?? '').localeCompare(a.properties.PostDate?.date?.start ?? ''),
  );
}

export default function usePostList() {
  return useSWR(`${HOST}/post-list`, fetchPosts, { shouldRetryOnError: false });
}
