import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function ProtectedImage({ src, alt, className = '' }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    setError(false);
    setBlobUrl(null);

    api
      .get(src, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-slate-200 text-slate-500 text-xs ${className}`}>
        Foto tidak tersedia
      </div>
    );
  }

  if (!blobUrl) {
    return <div className={`animate-pulse bg-slate-200 ${className}`} />;
  }

  return <img src={blobUrl} alt={alt} className={className} />;
}
