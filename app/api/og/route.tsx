import { ImageResponse } from 'next/og';
import { pillars } from '@/lib/registry';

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
            color: '#FAFAFA',
            padding: '44px 56px',
            fontFamily: 'sans-serif',
            backgroundImage:
              'radial-gradient(ellipse at top left, rgba(10,132,255,.22), transparent 55%), radial-gradient(ellipse at bottom right, rgba(10,132,255,.12), transparent 55%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', fontSize: 28, fontWeight: 900, letterSpacing: 3, color: '#0A84FF' }}>
              TOP1% · PERFORMANCE OS
            </div>
            <div
              style={{
                display: 'flex',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 30,
                padding: '10px 22px',
                fontSize: 17,
                color: '#C8D1DC',
              }}
            >
              SCIENTIFIC FITNESS &amp; COACHING
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 50 }}>
            <div style={{ display: 'flex', flexDirection: 'column', width: 580, gap: 18 }}>
              <span style={{ fontSize: 16, color: '#9CA3AF', letterSpacing: 2 }}>
                SCIENCE-BACKED BENCHMARKS &amp; ADAPTIVE COACHING
              </span>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  borderLeft: '5px solid #0A84FF',
                  paddingLeft: 24,
                }}
              >
                <span style={{ fontSize: 18, color: '#0A84FF', letterSpacing: 2, fontWeight: 800 }}>
                  TOP1% PERFORMANCE INDEX
                </span>
                <span style={{ fontSize: 56, fontWeight: 900, letterSpacing: -2 }}>
                  Train smarter. Rank higher.
                </span>
              </div>
              <span style={{ fontSize: 21, color: '#C8D1DC' }}>
                BodyMarkers · Strength · Recovery · 19-Muscle Physiology
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', width: 410, gap: 27 }}>
              {pillars.map((p) => (
                <div key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22 }}>
                    <span>{p.name}</span>
                    <span style={{ color: p.color }}>Ready</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      width: '100%',
                      height: 11,
                      borderRadius: 7,
                      background: 'rgba(255,255,255,0.1)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        width: '78%',
                        height: '100%',
                        borderRadius: 7,
                        background:
                          p.id === 'bodymarkers'
                            ? 'linear-gradient(90deg,#0A84FF,#5AC8FA)'
                            : p.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '1px solid rgba(255,255,255,0.12)',
              paddingTop: 20,
              fontSize: 15,
              color: '#9CA3AF',
            }}
          >
            <span>Self-reported benchmarks · Transparent scientific model · top1.fit</span>
            <span style={{ color: '#0A84FF', fontWeight: 700 }}>top1.fit →</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600' } }
    );
  } catch {
    return new Response('Unable to render card', {
      status: 503,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
}
