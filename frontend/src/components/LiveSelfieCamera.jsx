import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function LiveSelfieCamera({
  studentName,
  studentNis,
  coords,
  serverTimeText,
  onCapture,
  onCancel,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraError, setCameraError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [capturedFile, setCapturedFile] = useState(null);
  const [fileSizeKb, setFileSizeKb] = useState(0);
  const [ready, setReady] = useState(false);

  const startCamera = async () => {
    setCameraError('');
    setReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          setReady(true);
        };
      }
    } catch (err) {
      setCameraError(
        'Kamera tidak dapat diakses. Pastikan izin kamera diaktifkan (hanya kamera langsung yang diizinkan, galeri dinonaktifkan).'
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const takePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const vw = video.videoWidth || 600;
    const vh = video.videoHeight || 800;

    // Max width 600px, preserve 3:4 or video aspect
    const targetW = Math.min(600, vw);
    const targetH = Math.round((targetW * vh) / vw);

    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    // Mirror horizontally for natural selfie view
    ctx.save();
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.restore();

    // Watermark overlay bar at bottom
    const barH = 82;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, targetH - barH, targetW, barH);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${studentName} (NIS: ${studentNis})`, 12, targetH - barH + 22);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#cbd5e1';
    const timeStr = serverTimeText || new Date().toLocaleString('id-ID');
    ctx.fillText(`Waktu: ${timeStr}`, 12, targetH - barH + 43);

    const latStr = coords ? `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}` : '-';
    const accStr = coords ? `${Math.round(coords.accuracy)}m` : '-';
    ctx.fillText(`GPS: ${latStr} | Akurasi: ${accStr}`, 12, targetH - barH + 63);

    // Compress to WebP ~70% (target 50-100 KB), fallback JPEG
    const mime = 'image/webp';
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const ext = blob.type.includes('webp') ? 'webp' : 'jpg';
        const file = new File([blob], `selfie_${studentNis}.${ext}`, { type: blob.type });
        setCapturedFile(file);
        setFileSizeKb(Math.round(file.size / 1024));
        setPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      mime,
      0.7
    );
  };

  const retake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCapturedFile(null);
    startCamera();
  };

  return (
    <div className="space-y-3">
      <div className="relative w-full max-w-xs mx-auto aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 border border-slate-300 shadow-inner">
        {cameraError ? (
          <div className="h-full flex flex-col items-center justify-center p-5 text-center text-rose-200 gap-2">
            <AlertTriangle className="w-10 h-10 text-rose-400" />
            <p className="text-xs leading-relaxed">{cameraError}</p>
          </div>
        ) : previewUrl ? (
          <img src={previewUrl} alt="Preview Selfie" className="w-full h-full object-cover" />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {previewUrl ? (
        <div className="space-y-2">
          <p className="text-center text-xs text-slate-500">
            Watermark terpasang &bull; Ukuran terkompresi: <strong>{fileSizeKb} KB</strong>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={retake}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
              Ulangi
            </button>
            <button
              type="button"
              onClick={() => onCapture(capturedFile)}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Kirim Absen
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onCancel();
              }}
              className="py-3.5 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm"
            >
              Batal
            </button>
          )}
          <button
            type="button"
            disabled={!ready || !!cameraError}
            onClick={takePhoto}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-blue-600 text-white font-semibold text-base disabled:opacity-50 hover:bg-blue-700 shadow-sm"
          >
            <Camera className="w-5 h-5" />
            Ambil Foto Selfie
          </button>
        </div>
      )}
    </div>
  );
}
