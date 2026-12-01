import { useState } from 'react';
import { uploadImage, assetUrl } from '../../lib/api.js';

export default function ImageField({ value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setErr('');
    try { onChange(await uploadImage(file)); }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); e.target.value = ''; }
  }

  return (
    <div className="imgfield">
      {value && <img src={assetUrl(value)} alt="Current image" />}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pick} disabled={busy} />
      {busy && <span className="muted">Uploading…</span>}
      {err && <span className="notice err" role="alert">{err}</span>}
      {value && <button type="button" className="btn ghost sm" onClick={() => onChange('')}>Remove image</button>}
    </div>
  );
}
