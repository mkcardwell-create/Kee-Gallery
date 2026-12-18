import { ImageResponse } from 'next/og'

// The picture that shows when a kee.gallery link is shared (texts, Instagram
// stories, Facebook). Essays with a cover photo use that photo instead.
export const revalidate = 86400

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#ffffff',
          color: '#111111',
          padding: '64px 72px',
          borderTop: '12px solid #111111',
          borderBottom: '12px solid #111111',
        }}
      >
        <div style={{ display: 'flex', fontSize: 26, letterSpacing: 6, textTransform: 'uppercase', color: '#6b6b6b' }}>
          Memphis, Tennessee
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ fontSize: 120, fontWeight: 400, letterSpacing: -2 }}>Kee Gallery</div>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              background: '#d6303d',
              marginLeft: 22,
              marginTop: 40,
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '3px solid #111111',
            paddingTop: 24,
            fontSize: 32,
          }}
        >
          <span>Photographs and the stories behind them.</span>
          <span style={{ color: '#6b6b6b' }}>kee.gallery</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}
