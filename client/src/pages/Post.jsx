import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, assetUrl } from '../lib/api.js';
import PostCard from '../components/PostCard.jsx';

export default function Post() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [others, setOthers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setPost(null); setError('');
    api.get(`/posts/${slug}`).then(setPost).catch((e) => setError(e.message));
    api.get('/posts').then(setOthers).catch(() => setOthers([]));
  }, [slug]);

  if (error) return <section className="wrap section narrow"><h1>{error}</h1><Link to="/journal">Back to journal</Link></section>;
  if (!post) return <section className="wrap section narrow"><p className="muted">Loading…</p></section>;

  const mins = Math.max(1, Math.round(post.body.trim().split(/\s+/).length / 220));
  const date = new Date(post.created_at + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const more = others.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <>
      <article className="wrap section narrow prose">
        <Link to="/journal">Back to journal</Link>
        <p style={{ margin: '1.4rem 0 .6rem' }}><Link className="post-cat" to={`/journal?category=${encodeURIComponent(post.category || 'General')}`}>{post.category || 'General'}</Link></p>
        <h1 className="page-title">{post.title}</h1>
        <p className="muted">{date}, {mins} min read</p>
        {post.cover_image && <img className="post-hero" src={assetUrl(post.cover_image)} alt="" />}
        {post.body.split(/\n{2,}/).map((para, i) => <p key={i} style={{ whiteSpace: 'pre-wrap' }}>{para}</p>)}
        <p><Link className="btn" to="/contact?demo=1">Book a demo</Link></p>
      </article>
      {more.length > 0 && (
        <section className="wrap section">
          <div className="head"><h2>More from the journal</h2><Link to="/journal">All posts</Link></div>
          <div className="post-grid">{more.map((p) => <PostCard key={p.id} post={p} />)}</div>
        </section>
      )}
    </>
  );
}
