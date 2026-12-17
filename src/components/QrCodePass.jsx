import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

// Generates a genuine scannable ISO QR Code via `qrcode`
export default function QrCodePass({ code, payload, subtitle, size = 140 }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    const qrText = payload
      ? typeof payload === 'string'
        ? payload
        : JSON.stringify(payload)
      : String(code || 'AC-0000');

    QRCode.toDataURL(qrText, {
      width: size * 2,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setDataUrl)
      .catch(() => {});
  }, [code, payload, size]);

  return (
    <div className="inline-flex flex-col items-center p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Scannable QR Pass ${code}`}
          width={size}
          height={size}
          className="rounded-lg"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="bg-slate-100 rounded-lg animate-pulse"
        />
      )}
      <div className="mt-2 text-xs font-mono font-extrabold text-teal-800 tracking-wider">{code}</div>
      {subtitle && <div className="text-[10px] text-slate-500 mt-0.5 text-center max-w-[140px] truncate">{subtitle}</div>}
    </div>
  );
}
