import useSWR from 'swr';
import { HOST } from './constants';
import fetchJson from './fetch-json';

async function fetchPost(url: string) {
  const post = await fetchJson(url);
  if (!post?.block || !Object.keys(post.block).length) throw new Error('Invalid post');
  return post;
}

export default function usePostDetail(postId: string) {
  return useSWR(`${HOST}/post-detail/${encodeURIComponent(postId)}`, fetchPost, { shouldRetryOnError: false });
}
