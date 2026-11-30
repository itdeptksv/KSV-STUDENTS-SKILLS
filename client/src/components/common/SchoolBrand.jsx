import logoVideo from '../../assets/kanchi-logo-animation.mp4';

// Video is 1280×720 (16:9). The KANCHI logo content occupies roughly the
// centre 50% of the frame width, with large transparent margins on all sides.
// Strategy: render the video at near-native resolution (sharp), then use
// overflow:hidden to crop away the margins. Scale DOWN from native, not up.
//
// vidW: how wide to render the video element (close to 1280 = sharp)
// cropW/cropH: the visible window cut from the centre of that rendered video
const SIZES = {
  //          vidW   cropW  cropH
  navbar: { vidW: 640, cropW: 200, cropH: 56  },
  hero:   { vidW: 900, cropW: 280, cropH: 78  },
  login:  { vidW: 800, cropW: 250, cropH: 70  },
  footer: { vidW: 640, cropW: 200, cropH: 56  },
  header: { vidW: 500, cropW: 156, cropH: 44  },
  sidebar:{ vidW: 640, cropW: 200, cropH: 56  },
  common: { vidW: 500, cropW: 156, cropH: 44  },
};

export default function SchoolBrand({ size = 'header', align = 'left', className = '' }) {
  const { vidW, cropW, cropH } = SIZES[size] || SIZES.common;
  // maintain 16:9 for the rendered video height
  const vidH = Math.round(vidW * (720 / 1280));

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
      }}
    >
      {/* overflow:hidden crops the scaled-up video to show only the logo content */}
      <div style={{ width: cropW, height: cropH, overflow: 'hidden', position: 'relative', flexShrink: 0 }}>
        <video
          src={logoVideo}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-label="Kanchi Skill Education animated logo"
          style={{
            width: vidW,
            height: vidH,
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'block',
          }}
        >
          Kanchi Skill Education
        </video>
      </div>
    </div>
  );
}
