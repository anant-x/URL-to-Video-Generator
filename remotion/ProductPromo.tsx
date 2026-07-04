import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig
} from "remotion";
import type { ReactNode } from "react";
import type { ProductPromoProps } from "./types";

const sceneDuration = 180;
const palette = {
  cream: "#f7f8f4",
  dark: "#17201c",
  green: "#1f7a4b",
  inkMuted: "#344139",
  mint: "#ccebdc",
  ochre: "#9a5b13",
  white: "#fffffc"
};

export function ProductPromo(props: ProductPromoProps) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const progress = frame / 899;

  return (
    <AbsoluteFill
      style={{
        background: palette.cream,
        color: palette.dark,
        fontFamily:
          "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        overflow: "hidden"
      }}
    >
      {props.voiceoverSrc ? <Audio src={props.voiceoverSrc} volume={0.95} /> : null}
      <MovingBackdrop />
      <TopBar hostname={props.hostname} progress={progress} />

      <Sequence durationInFrames={sceneDuration} from={0}>
        <HookScene {...props} />
      </Sequence>
      <Sequence durationInFrames={sceneDuration} from={sceneDuration}>
        <ValueScene index={1} label={props.valueProps[0]} />
      </Sequence>
      <Sequence durationInFrames={sceneDuration} from={sceneDuration * 2}>
        <ValueScene index={2} label={props.valueProps[1]} />
      </Sequence>
      <Sequence durationInFrames={sceneDuration} from={sceneDuration * 3}>
        <ValueScene index={3} label={props.valueProps[2]} />
      </Sequence>
      <Sequence durationInFrames={sceneDuration} from={sceneDuration * 4}>
        <CtaScene cta={props.cta} hostname={props.hostname} />
      </Sequence>

      <Transition from={sceneDuration - 16} />
      <Transition from={sceneDuration * 2 - 16} />
      <Transition from={sceneDuration * 3 - 16} />
      <Transition from={sceneDuration * 4 - 16} />
    </AbsoluteFill>
  );
}

function MovingBackdrop() {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 900], [-160, 160], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  return (
    <>
      <div
        style={{
          background: palette.green,
          height: 980,
          left: -260 + drift,
          opacity: 0.12,
          position: "absolute",
          top: -240,
          transform: "rotate(-18deg)",
          width: 520
        }}
      />
      <div
        style={{
          background: palette.ochre,
          bottom: -260,
          height: 760,
          opacity: 0.16,
          position: "absolute",
          right: -180 - drift / 2,
          transform: "rotate(24deg)",
          width: 480
        }}
      />
      <div
        style={{
          border: `2px solid ${palette.mint}`,
          height: 1320,
          left: 110,
          opacity: 0.58,
          position: "absolute",
          top: 300,
          width: 860
        }}
      />
    </>
  );
}

function TopBar({ hostname, progress }: { hostname: string; progress: number }) {
  return (
    <div
      style={{
        left: 76,
        position: "absolute",
        right: 76,
        top: 92
      }}
    >
      <div
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "space-between"
        }}
      >
        <span style={{ color: palette.ochre, fontSize: 30, fontWeight: 800 }}>
          {hostname.toUpperCase()}
        </span>
        <span style={{ color: "#5b675f", fontSize: 24, fontWeight: 700 }}>30s promo</span>
      </div>
      <div
        style={{
          background: "#d5e4d9",
          height: 8,
          marginTop: 28,
          overflow: "hidden",
          width: "100%"
        }}
      >
        <div
          style={{
            background: palette.green,
            height: "100%",
            width: `${Math.max(4, progress * 100)}%`
          }}
        />
      </div>
    </div>
  );
}

function HookScene({
  brandName,
  description,
  heroImage,
  hook
}: ProductPromoProps) {
  const frame = useCurrentFrame();
  const entrance = spring({ fps: 30, frame, config: { damping: 18, stiffness: 120 } });
  const imageScale = interpolate(frame, [0, 180], [1.08, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  return (
    <SceneShell>
      <div style={{ display: "flex", flexDirection: "column", gap: 38 }}>
        <div
          style={{
            color: palette.ochre,
            fontSize: 34,
            fontWeight: 900,
            textTransform: "uppercase",
            transform: `translateY(${interpolate(entrance, [0, 1], [28, 0])}px)`,
            opacity: entrance
          }}
        >
          Launch-ready promo
        </div>
        <FitHeadline maxChars={16} text={brandName} />
        <p
          style={{
            color: palette.inkMuted,
            fontSize: 48,
            fontWeight: 650,
            lineHeight: 1.16,
            margin: 0,
            maxWidth: 800,
            opacity: interpolate(frame, [18, 42], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp"
            })
          }}
        >
          {hook || description}
        </p>
      </div>

      <div
        style={{
          border: `3px solid ${palette.green}`,
          height: 440,
          marginTop: 72,
          overflow: "hidden",
          position: "relative",
          transform: `scale(${imageScale})`,
          width: "100%"
        }}
      >
        {heroImage ? (
          <Img
            src={heroImage}
            style={{
              height: "100%",
              objectFit: "cover",
              width: "100%"
            }}
          />
        ) : (
          <div
            style={{
              alignItems: "center",
              background: palette.mint,
              color: palette.green,
              display: "flex",
              fontSize: 52,
              fontWeight: 900,
              height: "100%",
              justifyContent: "center",
              width: "100%"
            }}
          >
            PRODUCT STORY
          </div>
        )}
      </div>
    </SceneShell>
  );
}

function ValueScene({ index, label }: { index: number; label: string }) {
  const frame = useCurrentFrame();
  const entrance = spring({ fps: 30, frame, config: { damping: 16, stiffness: 110 } });
  const sweep = interpolate(frame, [24, 112], [-40, 100], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  return (
    <SceneShell>
      <div
        style={{
          color: palette.ochre,
          fontSize: 32,
          fontWeight: 900,
          textTransform: "uppercase"
        }}
      >
        Value 0{index}
      </div>
      <div
        style={{
          alignItems: "center",
          display: "flex",
          flex: 1,
          justifyContent: "center",
          position: "relative",
          transform: `translateY(${interpolate(entrance, [0, 1], [80, 0])}px)`,
          opacity: entrance
        }}
      >
        <div
          style={{
            background: palette.white,
            border: `3px solid #d5e4d9`,
            padding: "86px 64px",
            position: "relative",
            width: "100%"
          }}
        >
          <div
            style={{
              background: palette.mint,
              height: "100%",
              left: `${sweep}%`,
              opacity: 0.6,
              position: "absolute",
              top: 0,
              transform: "skewX(-18deg)",
              width: 180
            }}
          />
          <FitHeadline maxChars={18} text={label} />
        </div>
      </div>
    </SceneShell>
  );
}

function CtaScene({ cta, hostname }: { cta: string; hostname: string }) {
  const frame = useCurrentFrame();
  const pulse = interpolate(Math.sin(frame / 10), [-1, 1], [0.96, 1.03]);

  return (
    <SceneShell>
      <div style={{ marginTop: 260, textAlign: "center" }}>
        <div style={{ color: palette.ochre, fontSize: 34, fontWeight: 900 }}>
          READY WHEN YOU ARE
        </div>
        <div style={{ marginTop: 58 }}>
          <FitHeadline maxChars={15} text={cta} />
        </div>
        <div
          style={{
            background: palette.dark,
            color: palette.white,
            display: "inline-block",
            fontSize: 38,
            fontWeight: 900,
            marginTop: 86,
            padding: "30px 46px",
            transform: `scale(${pulse})`
          }}
        >
          {hostname}
        </div>
      </div>
    </SceneShell>
  );
}

function SceneShell({ children }: { children: ReactNode }) {
  return (
    <AbsoluteFill
      style={{
        display: "flex",
        flexDirection: "column",
        padding: "260px 92px 170px"
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

function FitHeadline({ maxChars, text }: { maxChars: number; text: string }) {
  const frame = useCurrentFrame();
  const entrance = spring({ fps: 30, frame, config: { damping: 18, stiffness: 100 } });
  const lines = wrapText(text, maxChars);
  const size = lines.length > 2 ? 76 : lines.length > 1 ? 88 : 104;

  return (
    <h1
      style={{
        color: palette.dark,
        fontSize: size,
        fontWeight: 950,
        letterSpacing: 0,
        lineHeight: 0.95,
        margin: 0,
        opacity: entrance,
        textTransform: "uppercase",
        transform: `translateY(${interpolate(entrance, [0, 1], [54, 0])}px)`
      }}
    >
      {lines.map((line) => (
        <span key={line} style={{ display: "block" }}>
          {line}
        </span>
      ))}
    </h1>
  );
}

function Transition({ from }: { from: number }) {
  const frame = useCurrentFrame();
  const local = frame - from;
  const x = interpolate(local, [0, 18, 34], [-1080, 0, 1080], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  return (
    <div
      style={{
        background: palette.green,
        height: "100%",
        left: 0,
        opacity: local >= 0 && local <= 34 ? 1 : 0,
        position: "absolute",
        top: 0,
        transform: `translateX(${x}px) skewX(-12deg)`,
        width: "120%"
      }}
    />
  );
}

function wrapText(text: string, maxChars: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;

    if (current && next.length > maxChars) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.slice(0, 3);
}
