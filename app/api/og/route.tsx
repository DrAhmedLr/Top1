import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export async function GET() {
  try {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: '#000000',
            color: '#F5F7FA',
            padding: '54px 64px',
            fontFamily: 'sans-serif',
            backgroundImage:
              'radial-gradient(circle at 82% 38%, rgba(10,132,255,0.28), transparent 46%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', fontSize: 34, fontWeight: 900, fontStyle: 'italic', letterSpacing: -1.5 }}>
              <span>TOP</span>
              <span style={{ color: '#0A84FF' }}>1</span>
            </div>
            <div
              style={{
                display: 'flex',
                border: '1px solid rgba(255,255,255,0.18)',
                borderRadius: 999,
                padding: '9px 20px',
                fontSize: 16,
                color: '#C8D1DC',
              }}
            >
              Edition 01 · Ain Diab, Casablanca
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 820 }}>
            <span style={{ fontSize: 22, color: '#0A84FF', fontWeight: 700 }}>
              Sunday, Jan 3, 2027 · 08:00 · 50 men · Free Edition 01
            </span>
            <span style={{ fontSize: 68, fontWeight: 800, letterSpacing: -2.6, lineHeight: 1.02 }}>
              Find out who is actually Top 1.
            </span>
            <span style={{ fontSize: 24, color: '#8E97A8', lineHeight: 1.4 }}>
              Five park stations, 400m sprint heats &amp; podium prizes. Filmed live in Ain Diab.
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid rgba(255,255,255,0.12)',
              paddingTop: 22,
              fontSize: 18,
              color: '#8E97A8',
            }}
          >
            <span>nootropic.ma   ·   scorpionx.ma   ·   fluent.ma</span>
            <span style={{ color: '#0A84FF', fontWeight: 700 }}>top1.fit</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600' } },
    );
  } catch {
    return new Response('Unable to render card', {
      status: 503,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
}
