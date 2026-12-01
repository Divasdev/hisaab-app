import { useEffect, useState } from 'react';

/**
 * A UPI payment link drawn as a QR code, for laptops: UPI apps live on phones, so the person scans this
 * with GPay, PhonePe or Paytm and the payee and amount are already filled in.
 * The QR library is loaded only when this is shown, so phones never download it.
 * Always dark squares on a white plate (also in dark mode): scanners need that contrast.
 */
export function UpiQr({ link, size = 176 }) {
  const [cells, setCells] = useState(null);

  useEffect(() => {
    let alive = true;
    import('qrcode-generator').then(({ default: qrcode }) => {
      if (!alive) return;
      const qr = qrcode(0, 'M'); // 0 = pick the smallest size that fits the link
      qr.addData(link);
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      setCells({ n, d });
    });
    return () => {
      alive = false;
    };
  }, [link]);

  const quiet = 3; // blank margin around the code, in cells
  return (
    <div className="grid shrink-0 place-items-center rounded-lg bg-white" style={{ width: size, height: size }}>
      {cells && (
        <svg
          role="img"
          aria-label="QR code for this UPI payment"
          width={size}
          height={size}
          viewBox={`${-quiet} ${-quiet} ${cells.n + quiet * 2} ${cells.n + quiet * 2}`}
          shapeRendering="crispEdges"
        >
          <path d={cells.d} fill="#1b1c1f" />
        </svg>
      )}
    </div>
  );
}
