import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import PostCard from '../components/PostCard.jsx';

export default function Journal() {
  const [posts, setPosts] = useState(null);
  const [params, setParams] = useSearchParams();
  useEffect(() => { api.get('/posts').then(setPosts).catch(() => setPosts([])); }, []);

  const cats = useMemo(() => [...new Set((posts || []).map((p) => p.category || 'General'))].sort(), [posts]);
  const cat = params.get('category') || '';
  const shown = (posts || []).filter((p) => !cat || (p.category || 'General') === cat);
  const [first, ...rest] = shown;
  const pick = (c) => (c ? setParams({ category: c }) : setParams({}));

  return (
    <section className="wrap section">
      <h1 className="page-title">Journal</h1>
      {posts === null && <p className="muted">Loading…</p>}
      {posts?.length === 0 && <p className="muted">No posts published yet.</p>}
      {cats.length > 1 && (
        <div className="chips" role="group" aria-label="Filter by category">
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => pick('')}>All</button>
          {cats.map((c) => <button type="button" key={c} className="chip" aria-pressed={cat === c} onClick={() => pick(c)}>{c}</button>)}
        </div>
      )}
      {first && <PostCard post={first} featured />}
      {rest.length > 0 && <div className="post-grid">{rest.map((p) => <PostCard key={p.id} post={p} />)}</div>}
    </section>
  );
}
