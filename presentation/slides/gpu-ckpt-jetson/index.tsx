import { type DesignSystem, type Page, type SlideMeta, useIsActivePage, useSlidePageNumber } from '@open-slide/core';
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import demoMigrate from './assets/demo-migrate.mp4';
import demoMigrateStill from './assets/demo-migrate.jpg';
import demoSingle from './assets/demo-single.mp4';
import demoSingleStill from './assets/demo-single.jpg';

export const design: DesignSystem = {
  palette: { bg: '#f5f4ef', text: '#16181d', accent: '#0f6e5a' },
  fonts: {
    display: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", system-ui, sans-serif',
    body: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", system-ui, sans-serif',
  },
  typeScale: { hero: 104, body: 32 },
  radius: 10,
};

const ink = {
  soft: '#3a3e46',
  muted: '#62666f',
  rule: '#d6d3c8',
  panel: '#ebe9e1',
  card: '#fbfaf7',
  gap: '#b5461d',
  gapSoft: 'rgba(181, 70, 29, 0.08)',
  accentSoft: 'rgba(15, 110, 90, 0.08)',
};

const mono = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';

const pageBase: CSSProperties = {
  width: '100%',
  height: '100%',
  position: 'relative',
  boxSizing: 'border-box',
  background: 'var(--osd-bg)',
  color: 'var(--osd-text)',
  fontFamily: 'var(--osd-font-body)',
};

/* ---------- shared pieces ---------- */

const Footer = () => {
  const { current, total } = useSlidePageNumber();
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 44,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: mono,
        fontSize: 22,
        color: ink.muted,
      }}
    >
      <span>GPU checkpoint and restore on Jetson</span>
      <span>
        {String(current).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </span>
    </div>
  );
};

const Frame = ({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) => (
  <div style={{ ...pageBase, padding: '92px 120px 0' }}>
    <div
      style={{
        fontFamily: mono,
        fontSize: 24,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        color: 'var(--osd-accent)',
      }}
    >
      {eyebrow}
    </div>
    <h2
      style={{
        fontFamily: 'var(--osd-font-display)',
        fontSize: 60,
        fontWeight: 800,
        lineHeight: 1.12,
        letterSpacing: '-0.02em',
        margin: '12px 0 0',
      }}
    >
      {title}
    </h2>
    <div style={{ marginTop: 52 }}>{children}</div>
    <Footer />
  </div>
);

const Sources = ({ children }: { children: ReactNode }) => (
  <div
    style={{
      position: 'absolute',
      left: 120,
      right: 120,
      bottom: 92,
      paddingTop: 14,
      borderTop: `1px solid ${ink.rule}`,
      fontSize: 22,
      lineHeight: 1.4,
      color: ink.muted,
    }}
  >
    {children}
  </div>
);

const Ref = ({ n }: { n: number }) => (
  <span style={{ color: 'var(--osd-accent)', fontWeight: 650 }}>[{n}]</span>
);

const Code = ({ children }: { children: ReactNode }) => (
  <span
    style={{
      fontFamily: mono,
      fontSize: '0.86em',
      background: ink.panel,
      padding: '2px 8px',
      borderRadius: 6,
    }}
  >
    {children}
  </span>
);

const Missing = ({ children }: { children: ReactNode }) => (
  <span style={{ color: ink.gap, fontWeight: 750 }}>{children}</span>
);

const Label = ({ children, color }: { children: ReactNode; color?: string }) => (
  <div
    style={{
      fontFamily: mono,
      fontSize: 22,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color: color ?? ink.muted,
    }}
  >
    {children}
  </div>
);

const ArrowRight = ({ width = 96 }: { width?: number }) => (
  <svg width={width} height={40} viewBox={`0 0 ${width} 40`} style={{ flexShrink: 0, color: ink.muted }}>
    <line x1={4} y1={20} x2={width - 14} y2={20} stroke="currentColor" strokeWidth={4} />
    <path d={`M${width - 18} 8 L${width - 4} 20 L${width - 18} 32`} fill="none" stroke="currentColor" strokeWidth={4} />
  </svg>
);

/* ---------- 01 cover ---------- */

const Member = ({ name, id }: { name: string; id: string }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <span style={{ fontSize: 30, fontWeight: 700, color: 'var(--osd-text)' }}>{name}</span>
    <span style={{ fontFamily: mono, fontSize: 22 }}>{id}</span>
  </div>
);

const Cover: Page = () => (
  <div
    style={{
      ...pageBase,
      padding: '0 120px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 120,
        top: 92,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: mono,
        fontSize: 24,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        color: ink.muted,
      }}
    >
      <span>Virtualization · Final project</span>
      <span>December 2026</span>
    </div>
    <div style={{ width: 96, height: 8, background: 'var(--osd-accent)', marginBottom: 48 }} />
    <h1
      style={{
        fontFamily: 'var(--osd-font-display)',
        fontSize: 'var(--osd-size-hero)',
        fontWeight: 850,
        lineHeight: 1.04,
        letterSpacing: '-0.03em',
        margin: 0,
        maxWidth: 1560,
      }}
    >
      Lightweight GPU checkpoint and instant restore on Jetson
    </h1>
    <p style={{ fontSize: 38, lineHeight: 1.45, color: ink.soft, margin: '44px 0 0', maxWidth: 1400 }}>
      Saving a running CUDA program and resuming it on the same or another board, with no checkpoint
      support in the GPU driver
    </p>
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 92,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        fontSize: 28,
        color: ink.muted,
      }}
    >
      <div style={{ display: 'flex', gap: 48 }}>
        <Member name="李敬紳" id="112000202" />
        <Member name="莊宗翰" id="113030002" />
        <Member name="林柏均" id="113033150" />
        <Member name="施閔智" id="112062109" />
      </div>
      <span style={{ fontFamily: mono, fontSize: 24 }}>
        2 × Jetson Orin Nano Super 8 GB · JetPack 6.2.1 · CUDA 12.6
      </span>
    </div>
  </div>
);

/* ---------- 02 motivation ---------- */

const UseCase = ({ label, text }: { label: string; text: string }) => (
  <div
    style={{
      display: 'flex',
      gap: 28,
      alignItems: 'baseline',
      padding: '22px 0',
      borderTop: `1px solid ${ink.rule}`,
    }}
  >
    <div style={{ width: 250, flexShrink: 0, fontSize: 30, fontWeight: 750 }}>{label}</div>
    <div style={{ fontSize: 30, lineHeight: 1.4, color: ink.soft }}>{text}</div>
  </div>
);

const Why: Page = () => (
  <Frame eyebrow="Motivation" title="Why checkpoint a running GPU program?">
    <div style={{ display: 'flex', gap: 96 }}>
      <div style={{ width: 560, flexShrink: 0 }}>
        <div
          style={{
            fontSize: 200,
            fontWeight: 800,
            lineHeight: 0.95,
            letterSpacing: '-0.04em',
            color: 'var(--osd-accent)',
          }}
        >
          419
        </div>
        <p style={{ fontSize: 32, lineHeight: 1.45, margin: '28px 0 0' }}>
          unexpected interruptions in 54 days of training Llama 3.1 405B on 16,000 GPUs; 78% from hardware
        </p>
        <p style={{ fontSize: 24, color: ink.muted, margin: '20px 0 0' }}>
          In a datacenter, as reported in CRIUgpu <Ref n={1} />, §1
        </p>
      </div>
      <div style={{ flex: 1 }}>
        <Label color="var(--osd-accent)">On an edge board</Label>
        <div style={{ marginTop: 18 }}>
          <UseCase
            label="Fault tolerance"
            text="It runs unattended, on power that can fail. Our lab lost power mid-experiment."
          />
          <UseCase label="Migration" text="Hand a running job to another board, for maintenance or free GPU memory" />
          <UseCase label="Fast startup" text="Bring a detector back warm instead of loading it again" />
        </div>
        <p style={{ fontSize: 30, lineHeight: 1.45, fontWeight: 650, margin: '36px 0 0' }}>
          Hardest to lose: what the board learned itself, like a model fine-tuned on local data.
        </p>
      </div>
    </div>
    <Sources>[1] CRIUgpu, arXiv:2502.16631 (2025)</Sources>
  </Frame>
);

/* ---------- 03 the gap ---------- */

const gapGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '300px 640px 1fr',
  columnGap: 40,
};

const GapRow = ({ label, dc, ours, last }: { label: string; dc: ReactNode; ours: ReactNode; last?: boolean }) => (
  <div
    style={{
      ...gapGrid,
      padding: '20px 0',
      borderTop: `1px solid ${ink.rule}`,
      borderBottom: last ? `1px solid ${ink.rule}` : undefined,
      fontSize: 28,
      lineHeight: 1.4,
    }}
  >
    <div style={{ fontWeight: 750 }}>{label}</div>
    <div style={{ color: ink.soft }}>{dc}</div>
    <div>{ours}</div>
  </div>
);

const Gap: Page = () => (
  <Frame eyebrow="The gap" title="Today’s tools stop at the datacenter">
    <div style={{ ...gapGrid, paddingBottom: 14 }}>
      <span />
      <Label>Datacenter: CRIUgpu, PhoenixOS</Label>
      <Label color={ink.gap}>Our boards: Jetson Orin Nano Super</Label>
    </div>
    <GapRow
      label="GPU driver checkpoint API"
      dc={
        <>
          cuda-checkpoint, display driver ≥ 550; ARM CPUs from driver 595 <Ref n={3} />
        </>
      }
      ours={
        <>
          <Missing>None.</Missing> No <Code>cuCheckpoint*</Code> in Jetson’s libcuda (checked on both
          boards)
        </>
      }
    />
    <GapRow
      label="CRIU kernel support"
      dc="On in stock Ubuntu kernels (CRIUgpu used Ubuntu 22.04)"
      ours={
        <>
          <Missing>Off</Missing> in the stock L4T kernel, so we rebuilt it
        </>
      }
    />
    <GapRow
      label="Evaluated on"
      dc={
        <>
          H100, A100, V100, A6000, MI210 on Xeon servers <Ref n={1} />; 8× A800, 100 Gbps RDMA{' '}
          <Ref n={2} />
        </>
      }
      ours="8 GB memory shared by CPU and GPU, NVMe, 1 GbE and 5 GHz WiFi between the boards"
      last
    />
    <p style={{ fontSize: 30, lineHeight: 1.45, margin: '44px 0 0', maxWidth: 1600 }}>
      Edge migration work so far moves <b>CPU-only</b> containers: Docker + CRIU across Raspberry Pi
      edge nodes <Ref n={5} />, CRIU on edge devices <Ref n={4} />. GPU state is the missing piece.
    </p>
    <Sources>
      [1] CRIUgpu · [2] PhoenixOS · [3] NVIDIA cuda-checkpoint README · [4] Tošić, arXiv:2307.12113 ·
      [5] Deshpande &amp; Liu, SJSU
    </Sources>
  </Frame>
);

/* ---------- 04 goal ---------- */

// The demo run, recorded for the talk (results/jetson-42/demo/): mlp_train, checkpointed on
// jetson-42 after iteration 240, restored on jetson-43. Lines copied from the two logs; the t=
// column is left out, since each board's clock starts at its own boot.
const LogCard = ({ host, children }: { host: string; children: ReactNode }) => (
  <div
    style={{
      width: 650,
      flexShrink: 0,
      boxSizing: 'border-box',
      padding: '22px 26px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${ink.rule}`,
      background: ink.card,
    }}
  >
    <div style={{ fontFamily: mono, fontSize: 22, color: ink.muted, marginBottom: 12 }}>{host}</div>
    <div style={{ fontFamily: mono, fontSize: 24, lineHeight: 1.5, whiteSpace: 'pre' }}>{children}</div>
  </div>
);

const LogLine = ({ children, tone }: { children: string; tone?: 'accent' | 'muted' }) => (
  <div style={{ color: tone === 'accent' ? 'var(--osd-accent)' : tone === 'muted' ? ink.muted : undefined }}>
    {children}
  </div>
);

const Constraint = ({ label, text }: { label: string; text: string }) => (
  <div style={{ flex: 1, borderTop: '4px solid var(--osd-accent)', paddingTop: 22 }}>
    <div style={{ fontSize: 32, fontWeight: 750 }}>{label}</div>
    <div style={{ fontSize: 28, lineHeight: 1.4, color: ink.soft, marginTop: 8 }}>{text}</div>
  </div>
);

const Goal: Page = () => (
  <Frame eyebrow="Backup · Goal" title="Stop on one board, resume on the other">
    <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
      <LogCard host="jetson-42 · training">
        <LogLine>iter    200 loss 0.00585247</LogLine>
        <LogLine>iter    220 loss 0.00593213</LogLine>
        <LogLine>iter    240 loss 0.00527705</LogLine>
        <LogLine tone="accent">[gpushim] paused for checkpoint</LogLine>
      </LogCard>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ fontSize: 26, fontWeight: 750 }}>19 MB snapshot</div>
        <ArrowRight width={220} />
        <div style={{ fontSize: 26, fontWeight: 750 }}>1.25 s downtime</div>
        <div style={{ fontSize: 22, lineHeight: 1.4, color: ink.muted, marginTop: 6, textAlign: 'center' }}>
          dump 0.24 · copy 0.57
          <br />
          restore 0.44 s
        </div>
      </div>
      <LogCard host="jetson-43 · restored">
        <LogLine>iter    260 loss 0.00438493</LogLine>
        <LogLine>iter    280 loss 0.00414196</LogLine>
        <LogLine tone="muted">…</LogLine>
        <LogLine>done weights_checksum -2.531686563409e+02</LogLine>
      </LogCard>
    </div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 20, marginTop: 44, fontSize: 32 }}>
      <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>✓</span>
      <span>
        Pass condition: every loss value equals a run <b>never stopped</b>. Here all 76 do, and the checksum.
      </span>
    </div>
    <p style={{ fontSize: 22, color: ink.muted, margin: '12px 0 0 44px' }}>
      Recorded for this talk: MLP training in raw CUDA, jetson-42 → jetson-43 over 1 GbE · log excerpt,
      timestamps left out
    </p>
    <div style={{ display: 'flex', gap: 56, marginTop: 60 }}>
      <Constraint label="Unchanged program" text="Built the normal way; only LD_PRELOAD is added" />
      <Constraint label="No driver support" text="Uses the public CUDA API only" />
      <Constraint label="Standard CRIU" text="Saves everything on the CPU side" />
    </div>
  </Frame>
);

/* ---------- 05 key idea: architecture ---------- */

const Box = ({
  x,
  y,
  w,
  h,
  tone,
  dashed,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tone?: 'accent' | 'plain';
  dashed?: boolean;
  children: ReactNode;
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      boxSizing: 'border-box',
      padding: '22px 26px',
      borderRadius: 'var(--osd-radius)',
      border: `2px ${dashed ? 'dashed' : 'solid'} ${tone === 'accent' ? 'var(--osd-accent)' : ink.rule}`,
      background: tone === 'accent' ? ink.accentSoft : ink.card,
    }}
  >
    {children}
  </div>
);

const BoxTitle = ({ children }: { children: ReactNode }) => (
  <div style={{ fontFamily: mono, fontSize: 24, fontWeight: 700, marginBottom: 14 }}>{children}</div>
);

const Architecture: Page = () => (
  <Frame eyebrow="Key idea · API remoting" title="Virtualize the GPU at the CUDA API">
    <div style={{ position: 'relative', height: 500 }}>
      <Box x={0} y={0} w={560} h={290}>
        <BoxTitle>app process</BoxTitle>
        <div
          style={{
            fontSize: 28,
            padding: '14px 18px',
            border: `1px solid ${ink.rule}`,
            borderRadius: 8,
            background: '#fff',
          }}
        >
          CUDA program, unchanged
        </div>
        <div
          style={{
            fontSize: 26,
            lineHeight: 1.35,
            padding: '14px 18px',
            marginTop: 14,
            borderRadius: 8,
            border: '2px solid var(--osd-accent)',
            background: ink.accentSoft,
          }}
        >
          <span style={{ fontFamily: mono, fontWeight: 700 }}>libgpushim.so</span> (LD_PRELOAD)
          <br />
          replaces the CUDA runtime
        </div>
      </Box>

      <div style={{ position: 'absolute', left: 580, top: 96, width: 200, textAlign: 'center' }}>
        <div style={{ fontSize: 24, fontWeight: 700 }}>CUDA calls</div>
        <ArrowRight width={200} />
        <div style={{ fontFamily: mono, fontSize: 22, color: ink.muted }}>Unix socket</div>
      </div>

      <Box x={800} y={0} w={520} h={290} tone="accent">
        <BoxTitle>gpu-proxy</BoxTitle>
        <div style={{ fontSize: 30, lineHeight: 1.55 }}>
          Runs every forwarded call
          <br />
          Owns every GPU buffer
          <br />
          Keeps the allocation log
        </div>
      </Box>

      <div style={{ position: 'absolute', left: 1326, top: 125 }}>
        <ArrowRight width={68} />
      </div>

      <Box x={1400} y={0} w={280} h={290}>
        <BoxTitle>driver + GPU</BoxTitle>
        <div style={{ fontSize: 26, lineHeight: 1.4, color: ink.soft }}>
          Only the proxy opens the GPU device files
        </div>
      </Box>

      <svg
        width={1680}
        height={90}
        viewBox="0 0 1680 90"
        style={{ position: 'absolute', left: 0, top: 290, color: ink.muted }}
      >
        <line x1={280} y1={6} x2={280} y2={70} stroke="currentColor" strokeWidth={4} strokeDasharray="8 8" />
        <path d="M268 64 L280 84 L292 64" fill="none" stroke="currentColor" strokeWidth={4} />
        <line x1={1060} y1={6} x2={1060} y2={70} stroke="currentColor" strokeWidth={4} strokeDasharray="8 8" />
        <path d="M1048 64 L1060 84 L1072 64" fill="none" stroke="currentColor" strokeWidth={4} />
      </svg>
      <div style={{ position: 'absolute', left: 304, top: 318, fontFamily: mono, fontSize: 22, color: ink.muted }}>
        checkpoint
      </div>
      <div style={{ position: 'absolute', left: 1084, top: 318, fontFamily: mono, fontSize: 22, color: ink.muted }}>
        checkpoint
      </div>

      <Box x={0} y={380} w={560} h={120} dashed>
        <div style={{ fontSize: 28, lineHeight: 1.35 }}>
          <b>CRIU</b> dumps the app: it holds no GPU device files
        </div>
      </Box>
      <Box x={800} y={380} w={520} h={120} dashed>
        <div style={{ fontSize: 28, lineHeight: 1.35 }}>
          <b>Proxy</b> writes <span style={{ fontFamily: mono }}>gpu.img</span>: buffers, allocation
          log, kernels
        </div>
      </Box>
      <div
        style={{
          position: 'absolute',
          left: 1400,
          top: 412,
          width: 280,
          fontSize: 26,
          lineHeight: 1.35,
          color: ink.muted,
        }}
      >
        = one snapshot folder
      </div>
    </div>
    <p style={{ fontSize: 30, lineHeight: 1.45, margin: '40px 0 0', maxWidth: 1600 }}>
      The app sees a virtual GPU; the proxy maps it onto the real one, like a hypervisor’s device model.
      Same family as rCUDA <Ref n={6} /> and Cricket <Ref n={7} />.
    </p>
    <Sources>
      [6] Duato et al., rCUDA, HPCS 2010 · [7] Eiling et al., Cricket, Concurrency and Computation:
      Practice and Experience, 2022
    </Sources>
  </Frame>
);

/* ---------- 06 same-address restore ---------- */

const Buf = ({ left, width, label }: { left: number; width: number; label: string }) => (
  <div
    style={{
      position: 'absolute',
      left,
      top: 10,
      width,
      height: 70,
      boxSizing: 'border-box',
      borderRadius: 6,
      background: 'var(--osd-accent)',
      color: '#fff',
      fontSize: 24,
      fontWeight: 650,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {label}
  </div>
);

const AddressBar = ({ caption }: { caption: string }) => (
  <div>
    <div style={{ fontFamily: mono, fontSize: 22, color: ink.muted, marginBottom: 12 }}>{caption}</div>
    <div
      style={{
        position: 'relative',
        width: 864,
        height: 90,
        boxSizing: 'border-box',
        borderRadius: 8,
        border: `2px solid ${ink.rule}`,
        background: ink.panel,
      }}
    >
      <Buf left={52} width={190} label="weights" />
      <Buf left={294} width={121} label="grads" />
      <Buf left={484} width={259} label="batch" />
    </div>
  </div>
);

const SameAddress: Page = () => (
  <Frame eyebrow="Key idea · address space" title="Buffers come back at the same GPU address">
    <div style={{ display: 'flex', gap: 96 }}>
      <div style={{ width: 720, flexShrink: 0 }}>
        <Label color={ink.gap}>Problem</Label>
        <p style={{ fontSize: 32, lineHeight: 1.5, margin: '12px 0 0' }}>
          The app keeps raw GPU pointers in its own memory. CRIU restores them unchanged, so every buffer
          must come back at the same address.
        </p>
        <div style={{ marginTop: 44 }}>
          <Label color="var(--osd-accent)">Our fix</Label>
        </div>
        <p style={{ fontSize: 32, lineHeight: 1.5, margin: '12px 0 0' }}>
          At start-up the proxy reserves one fixed 16 GB address range and places every buffer inside
          it. On restore, a new proxy reserves the same range again.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 36, fontSize: 26 }}>
          <Code>cuMemAddressReserve</Code>
          <Code>cuMemCreate</Code>
          <Code>cuMemMap</Code>
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <AddressBar caption="proxy #1 · jetson-42 · before checkpoint" />
        <svg width={864} height={80} viewBox="0 0 864 80" style={{ display: 'block', color: ink.muted }}>
          <line x1={52} y1={4} x2={52} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={242} y1={4} x2={242} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={294} y1={4} x2={294} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={415} y1={4} x2={415} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={484} y1={4} x2={484} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={743} y1={4} x2={743} y2={76} stroke="currentColor" strokeWidth={2} strokeDasharray="6 6" />
        </svg>
        <AddressBar caption="proxy #2 · jetson-43 · after restore" />
        <p style={{ fontSize: 30, lineHeight: 1.45, margin: '36px 0 0' }}>
          Same offsets, same base: pointers inside the app stay valid. No rewriting of app memory or
          kernel arguments.
        </p>
        <p style={{ fontSize: 24, lineHeight: 1.45, color: ink.muted, margin: '20px 0 0' }}>
          cuda-checkpoint does this inside the driver: mappings are “restored at their original addresses”{' '}
          <Ref n={3} />
        </p>
      </div>
    </div>
    <Sources>[3] NVIDIA cuda-checkpoint README, github.com/NVIDIA/cuda-checkpoint</Sources>
  </Frame>
);

/* ---------- 07 flow ---------- */

const FlowStep = ({ n, children }: { n: number; children: ReactNode }) => (
  <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginTop: 24 }}>
    <div
      style={{
        width: 40,
        height: 40,
        flexShrink: 0,
        borderRadius: 20,
        background: 'var(--osd-accent)',
        color: '#fff',
        fontSize: 22,
        fontWeight: 750,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 0,
      }}
    >
      {n}
    </div>
    <div style={{ fontSize: 28, lineHeight: 1.4 }}>{children}</div>
  </div>
);

const FlowColumn = ({ title, cmd, children }: { title: string; cmd: string; children: ReactNode }) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '30px 32px 36px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${ink.rule}`,
      background: ink.card,
    }}
  >
    <div style={{ fontSize: 36, fontWeight: 800 }}>{title}</div>
    <div style={{ fontFamily: mono, fontSize: 24, color: 'var(--osd-accent)', marginTop: 6 }}>{cmd}</div>
    {children}
  </div>
);

const EngNote = ({ label, tone, children }: { label: string; tone?: 'gap'; children: ReactNode }) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '22px 28px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${tone === 'gap' ? ink.gap : ink.rule}`,
      background: tone === 'gap' ? ink.gapSoft : ink.card,
    }}
  >
    <Label color={tone === 'gap' ? ink.gap : ink.muted}>{label}</Label>
    <div style={{ fontSize: 26, lineHeight: 1.4, marginTop: 8 }}>{children}</div>
  </div>
);

const Flow: Page = () => (
  <Frame eyebrow="How it runs" title="Checkpoint, restore, migrate">
    <div style={{ display: 'flex', gap: 40 }}>
      <FlowColumn title="Checkpoint" cmd="gpuckpt dump DIR">
        <FlowStep n={1}>Proxy drains GPU work; the shim disconnects</FlowStep>
        <FlowStep n={2}>Proxy saves buffers, allocations and kernels</FlowStep>
        <FlowStep n={3}>CRIU dumps the app</FlowStep>
      </FlowColumn>
      <FlowColumn title="Restore" cmd="gpuckpt restore DIR">
        <FlowStep n={1}>New proxy reserves the same range</FlowStep>
        <FlowStep n={2}>Maps and refills each buffer, reloads kernels</FlowStep>
        <FlowStep n={3}>CRIU restores the app; it resumes at its next CUDA call</FlowStep>
      </FlowColumn>
      <FlowColumn title="Migrate" cmd="dump → copy → restore">
        <FlowStep n={1}>Checkpoint on jetson-42</FlowStep>
        <FlowStep n={2}>rsync the folder over 1 GbE</FlowStep>
        <FlowStep n={3}>Restore on jetson-43: same JetPack, build and paths</FlowStep>
      </FlowColumn>
    </div>
    <div style={{ display: 'flex', gap: 40, marginTop: 40 }}>
      <EngNote label="To run CRIU on a Jetson">
        Rebuilt the L4T kernel with 5 CRIU options and NVIDIA’s GPU modules to match; installed as a second
        boot entry, so the board is never at risk
      </EngNote>
      <EngNote label="Found on the way" tone="gap">
        apt’s CRIU 3.16 cannot restore glibc 2.35’s rseq areas, so restored apps crashed: we built CRIU 4.3.1
      </EngNote>
    </div>
  </Frame>
);

/* ---------- 08–09 demo videos ---------- */

// Plays from the start when the page is shown; thumbnails and the PDF export show the still.
const DemoVideo = ({ src, still }: { src: string; still: string }) => {
  const active = useIsActivePage();
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [active]);
  return (
    <video
      ref={ref}
      src={src}
      poster={still}
      muted
      playsInline
      preload={active ? 'auto' : 'none'}
      style={{
        display: 'block',
        width: 1680,
        height: 788,
        marginTop: 28,
        borderRadius: 'var(--osd-radius)',
        background: '#1b1d1b',
      }}
    />
  );
};

const DemoStat = ({ value, label, tone }: { value: string; label: string; tone?: 'gap' }) => (
  <div style={{ textAlign: 'right' }}>
    <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1, color: tone === 'gap' ? ink.gap : undefined }}>
      {value}
    </div>
    <Label color={tone === 'gap' ? ink.gap : undefined}>{label}</Label>
  </div>
);

const DemoFrame = ({ eyebrow, title, stats, children }: { eyebrow: string; title: string; stats: ReactNode; children: ReactNode }) => (
  <div style={{ ...pageBase, padding: '60px 120px 0' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <div>
        <div
          style={{
            fontFamily: mono,
            fontSize: 24,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: 'var(--osd-accent)',
          }}
        >
          {eyebrow}
        </div>
        <h2
          style={{
            fontFamily: 'var(--osd-font-display)',
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
            margin: '8px 0 0',
          }}
        >
          {title}
        </h2>
      </div>
      <div style={{ display: 'flex', gap: 48 }}>{stats}</div>
    </div>
    {children}
    <Footer />
  </div>
);

const DemoRestore: Page = () => (
  <DemoFrame
    eyebrow="Demo · 1 of 2 · YOLOv3 in darknet, unchanged"
    title="Checkpoint and restore, one board"
    stats={
      <>
        <DemoStat value="1.25 GB" label="GPU memory" />
        <DemoStat value="2.8 s" label="dump" />
        <DemoStat value="1.4 s" label="restore" />
      </>
    }
  >
    <DemoVideo src={demoSingle} still={demoSingleStill} />
  </DemoFrame>
);

const DemoMigrate: Page = () => (
  <DemoFrame
    eyebrow="Demo · 2 of 2 · jetson-42 → jetson-43 over 1 GbE"
    title="Move it to the other board"
    stats={
      <>
        <DemoStat value="2.8 s" label="dump" />
        <DemoStat value="17.5 s" label="copy 1.9 GB" tone="gap" />
        <DemoStat value="1.4 s" label="restore" />
        <DemoStat value="21.7 s" label="downtime" />
      </>
    }
  >
    <DemoVideo src={demoMigrate} still={demoMigrateStill} />
  </DemoFrame>
);

/* ---------- 08 engineering ---------- */

const Done = ({ children }: { children: ReactNode }) => (
  <div style={{ display: 'flex', gap: 22, alignItems: 'baseline', marginTop: 26 }}>
    <div
      style={{
        width: 16,
        height: 16,
        flexShrink: 0,
        borderRadius: 3,
        background: 'var(--osd-accent)',
        transform: 'translateY(-3px)',
      }}
    />
    <div style={{ fontSize: 30, lineHeight: 1.45 }}>{children}</div>
  </div>
);

const Flag = ({ children }: { children: ReactNode }) => (
  <span
    style={{
      fontFamily: mono,
      fontSize: 22,
      padding: '6px 12px',
      borderRadius: 6,
      border: `1px solid ${ink.rule}`,
      background: ink.card,
    }}
  >
    {children}
  </span>
);

const Engineering: Page = () => (
  <Frame eyebrow="Backup · Engineering" title="Making CRIU run on a Jetson">
    <div style={{ display: 'flex', gap: 80 }}>
      <div style={{ width: 1000, flexShrink: 0 }}>
        <Done>Rebuilt the L4T 5.15.148 kernel from NVIDIA’s public sources with 5 options on:</Done>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '16px 0 0 38px' }}>
          <Flag>CHECKPOINT_RESTORE</Flag>
          <Flag>UNIX_DIAG</Flag>
          <Flag>NETLINK_DIAG</Flag>
          <Flag>PACKET_DIAG</Flag>
          <Flag>USERFAULTFD</Flag>
        </div>
        <Done>Rebuilt NVIDIA’s out-of-tree GPU and display modules to match (about 33 min on the board)</Done>
        <Done>New boot ramdisk: NVMe and Ethernet drivers are modules on this kernel</Done>
        <Done>Installed next to the stock kernel as a second boot entry, so a bad build cannot brick the board</Done>
        <Done>
          <Code>criu check</Code> → “Looks good”; GPU, CUDA and Ethernet still work
        </Done>
      </div>
      <div
        style={{
          flex: 1,
          alignSelf: 'flex-start',
          marginTop: 26,
          boxSizing: 'border-box',
          padding: '32px 34px',
          borderRadius: 'var(--osd-radius)',
          border: `2px solid ${ink.gap}`,
          background: ink.gapSoft,
        }}
      >
        <Label color={ink.gap}>Found on the way</Label>
        <div style={{ fontSize: 34, fontWeight: 800, marginTop: 14 }}>rseq breaks CRIU restore</div>
        <p style={{ fontSize: 28, lineHeight: 1.45, color: ink.soft, margin: '16px 0 0' }}>
          glibc 2.35 registers an rseq area in every thread. apt’s CRIU 3.16 cannot restore it, so the
          restored process segfaults.
        </p>
        <p style={{ fontSize: 28, lineHeight: 1.45, fontWeight: 750, margin: '20px 0 0' }}>
          Fixed: CRIU 4.3.1 built from source, next to apt’s 3.16
        </p>
      </div>
    </div>
  </Frame>
);

/* ---------- 09 related work ---------- */

const relGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '290px 560px 430px 1fr',
  columnGap: 36,
};

const RelRow = ({
  name,
  venue,
  how,
  where,
  cost,
  highlight,
}: {
  name: ReactNode;
  venue: string;
  how: string;
  where: string;
  cost: string;
  highlight?: boolean;
}) => (
  <div
    style={{
      ...relGrid,
      padding: '18px 16px',
      margin: '0 -16px',
      borderTop: `1px solid ${ink.rule}`,
      background: highlight ? ink.accentSoft : undefined,
      fontSize: 28,
      lineHeight: 1.4,
    }}
  >
    <div>
      <div style={{ fontWeight: 800 }}>{name}</div>
      <div style={{ fontSize: 22, color: ink.muted }}>{venue}</div>
    </div>
    <div>{how}</div>
    <div style={{ color: ink.soft }}>{where}</div>
    <div style={{ color: ink.soft }}>{cost}</div>
  </div>
);

const Related: Page = () => (
  <Frame eyebrow="Backup · Related work" title="Where this project sits">
    <div style={{ ...relGrid, paddingBottom: 12 }}>
      <Label>System</Label>
      <Label>Captures GPU state by</Label>
      <Label>Evaluated on</Label>
      <Label>Per-call cost</Label>
    </div>
    <RelRow
      name={
        <>
          CRIUgpu <Ref n={1} />
        </>
      }
      venue="arXiv 2025"
      how="Driver: cuda-checkpoint + CRIU plugins; Podman, CRI-O"
      where="Datacenter GPUs on Xeon servers"
      cost="None: no interception"
    />
    <RelRow
      name={
        <>
          PhoenixOS <Ref n={2} />
        </>
      }
      venue="SOSP 2025"
      how="Intercepting CUDA calls (LD_PRELOAD); concurrent C/R"
      where="8× A800 servers, 100 Gbps RDMA"
      cost="Validator: 1–12% slowdown"
    />
    <RelRow
      name="This project"
      venue="Jetson, edge"
      how="API remoting proxy + fixed address range + CRIU"
      where="Jetson Orin Nano: no driver checkpoint API"
      cost="+1–26 µs per call; 2–4% on real work"
      highlight
    />
    <div style={{ borderTop: `1px solid ${ink.rule}` }} />
    <div style={{ display: 'flex', gap: 72, marginTop: 40 }}>
      <div style={{ width: 860, flexShrink: 0 }}>
        <blockquote
          style={{
            margin: 0,
            paddingLeft: 32,
            borderLeft: `6px solid ${ink.gap}`,
            fontSize: 30,
            lineHeight: 1.4,
          }}
        >
          “this interception mechanism is in the critical path of GPU-accelerated operations and inherently
          introduces steady-state performance overhead with each API call.”
        </blockquote>
        <div style={{ fontSize: 22, color: ink.muted, margin: '12px 0 0 38px' }}>
          CRIUgpu <Ref n={1} />, §1
        </div>
      </div>
      <div style={{ flex: 1, fontSize: 28, lineHeight: 1.45 }}>
        <p style={{ margin: 0 }}>
          <b>Our answer:</b> on Jetson there is no other way in. So we measured the cost, and the driver
          route’s too (Q2).
        </p>
        <p style={{ margin: '14px 0 0', color: ink.soft }}>
          Closest prior design: Cricket <Ref n={7} />, CUDA calls over RPC with checkpoint/restart.
        </p>
      </div>
    </div>
    <Sources>[1] CRIUgpu · [2] PhoenixOS · [7] Cricket</Sources>
  </Frame>
);

/* ---------- 11 experiment plan ---------- */

const expGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '90px 250px 860px 1fr',
  columnGap: 32,
};

const ExpRow = ({ id, name, how, question }: { id: string; name: string; how: string; question: string }) => (
  <div
    style={{
      ...expGrid,
      padding: '6px 0',
      borderTop: `1px solid ${ink.rule}`,
      fontSize: 28,
      lineHeight: 1.4,
    }}
  >
    <div style={{ fontFamily: mono, fontWeight: 800, color: 'var(--osd-accent)' }}>{id}</div>
    <div style={{ fontWeight: 750 }}>{name}</div>
    <div style={{ color: ink.soft }}>{how}</div>
    <div>{question}</div>
  </div>
);

const Experiments: Page = () => (
  <Frame eyebrow="Backup · Evaluation plan" title="Eleven experiments, one question each">
    <div style={{ ...expGrid, paddingBottom: 12 }}>
      <Label>#</Label>
      <Label>Experiment</Label>
      <Label>Varies → measures</Label>
      <Label>Question</Label>
    </div>
    <ExpRow id="E1" name="Correctness" how="checkpoint point → loss vs. uninterrupted run" question="Is restore exact?" />
    <ExpRow id="E2" name="Size sweep" how="GPU memory 64 MB–3 GB → dump/restore time, size" question="How does cost grow?" />
    <ExpRow id="E3" name="Cold start" how="from scratch vs. restore → time to first iteration" question="Faster than starting over?" />
    <ExpRow id="E4" name="Storage" how="RAM disk / NVMe, zstd → write/read time" question="Where is the I/O bottleneck?" />
    <ExpRow id="E5" name="Migration" how="local / 1 GbE / WiFi → dump + transfer + restore" question="What does moving cost?" />
    <ExpRow id="E6" name="Overhead" how="shim on vs. off → time per training step and per call" question="What does interception cost?" />
    <ExpRow id="E7" name="Baseline" how="ours vs. cuda-checkpoint + CRIU, RTX 4090 host" question="How close to driver support?" />
    <ExpRow id="E8" name="Power cut" how="snapshot from before a power cut → restore after reboot" question="Does a snapshot survive it?" />
    <ExpRow id="E9" name="Coverage" how="31 NVIDIA CUDA samples, unchanged → run under the shim" question="What runs without changes?" />
    <ExpRow id="E10" name="Real detector" how="YOLOv3 (darknet), unchanged → boxes, time, restore, move" question="Does it hold up on real code?" />
    <ExpRow id="E11" name="Fine-tuning" how="YOLOv3-tiny on coco128, moved halfway → loss, downtime" question="Is training progress kept?" />
    <div style={{ borderTop: `1px solid ${ink.rule}` }} />
    <p style={{ fontSize: 26, color: ink.muted, margin: '28px 0 0' }}>
      Median of 5 runs, bars min–max · Orin Nano Super, MAXN_SUPER, L4T R36.4.7, CUDA 12.6 · workloads: MLP
      training in raw CUDA, memfill (pseudorandom buffers), YOLOv3 detection and fine-tuning in darknet · E7 on an x86 RTX 4090 host
    </p>
  </Frame>
);

/* ---------- 12–17 results ---------- */

// Chart marks, checked with the dataviz palette validator (colour-blind separation, contrast on
// the card surface). Dump, transfer and restore keep the same colour on every chart; the gray
// baseline is "without our system", and the shim's added cost wears the rust of transfer.
const mark = { dump: '#0e8a70', restore: '#1f7fb8', transfer: '#c8561c', baseline: ink.muted, shim: '#c8561c' };
const axisText = { fontFamily: 'var(--osd-font-body)', fontSize: 22, fill: ink.muted } as const;
const valueText = { fontFamily: 'var(--osd-font-body)', fontSize: 22, fontWeight: 650, fill: ink.soft } as const;

const Panel = ({ tag, title, children }: { tag?: string; title: string; children: ReactNode }) => (
  <div
    style={{
      flex: 1,
      minWidth: 0,
      height: 640,
      boxSizing: 'border-box',
      padding: '28px 32px',
      display: 'flex',
      flexDirection: 'column',
      borderRadius: 'var(--osd-radius)',
      border: `1px solid ${ink.rule}`,
      background: ink.card,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
      {tag ? (
        <span style={{ fontFamily: mono, fontSize: 26, fontWeight: 800, color: 'var(--osd-accent)' }}>{tag}</span>
      ) : null}
      <span style={{ fontSize: 32, fontWeight: 800 }}>{title}</span>
    </div>
    {children}
  </div>
);

const Finding = ({ children }: { children: ReactNode }) => (
  <p style={{ fontSize: 26, lineHeight: 1.42, color: ink.soft, margin: '16px 0 0' }}>{children}</p>
);

const PanelNote = ({ children }: { children: ReactNode }) => (
  <div style={{ marginTop: 'auto', paddingTop: 12, fontSize: 21, lineHeight: 1.4, color: ink.muted }}>{children}</div>
);

const Key = ({ color, label }: { color: string; label: string }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 22, color: ink.soft }}>
    <span style={{ width: 14, height: 14, borderRadius: 3, background: color }} />
    {label}
  </span>
);

const Legend = ({ children }: { children: ReactNode }) => (
  <div style={{ display: 'flex', gap: 28, marginTop: 20 }}>{children}</div>
);

// Horizontal bar growing from x0: 4px rounded data end, square at the baseline.
const HBar = ({ x0, y, w, color, h = 24 }: { x0: number; y: number; w: number; color: string; h?: number }) => {
  const r = Math.min(4, w / 2);
  return (
    <path
      d={`M${x0} ${y} h${w - r} a${r} ${r} 0 0 1 ${r} ${r} v${h - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${r - w} z`}
      fill={color}
    />
  );
};

const CheckRow = ({ value, text }: { value: string; text: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'baseline',
      gap: 24,
      padding: '16px 0',
      borderBottom: `1px solid ${ink.rule}`,
    }}
  >
    <span style={{ width: 140, flexShrink: 0, fontSize: 32, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
      {value}
    </span>
    <span style={{ fontSize: 26, lineHeight: 1.4, color: ink.soft }}>{text}</span>
  </div>
);

// Min–max of the runs behind a point (vertical) or a bar (horizontal): a 2px line with end caps.
const VRange = ({ x, y1, y2, color }: { x: number; y1: number; y2: number; color: string }) => (
  <g stroke={color} strokeWidth={2}>
    <line x1={x} x2={x} y1={y1} y2={y2} />
    <line x1={x - 6} x2={x + 6} y1={y1} y2={y1} />
    <line x1={x - 6} x2={x + 6} y1={y2} y2={y2} />
  </g>
);

const HRange = ({ x1, x2, y }: { x1: number; x2: number; y: number }) => (
  <g stroke={ink.soft} strokeWidth={2}>
    <line x1={x1} x2={x2} y1={y} y2={y} />
    <line x1={x1} x2={x1} y1={y - 7} y2={y + 7} />
    <line x1={x2} x2={x2} y1={y - 7} y2={y + 7} />
  </g>
);

// E2, jetson-42, NVMe, median and min–max of 5 (results/jetson-42/e2_sizes_snap-nvme_full*.csv)
const e2 = {
  mb: [64, 256, 512, 1024, 2048, 3072],
  dump: [0.23, 0.567, 1.004, 1.697, 3.192, 5.168],
  dumpLo: [0.211, 0.546, 0.956, 1.687, 3.112, 5.013],
  dumpHi: [0.239, 0.584, 1.04, 1.772, 3.247, 5.65],
  restore: [0.144, 0.24, 0.37, 0.724, 1.483, 2.752],
  restoreLo: [0.14, 0.236, 0.36, 0.721, 1.477, 2.596],
  restoreHi: [0.15, 0.24, 0.37, 0.727, 1.638, 4.47],
};

const SizeChart = () => {
  const W = 752;
  const H = 300;
  const L = 64;
  const R = 170;
  const T = 16;
  const B = 44;
  const x = (mb: number) => L + (mb / 3072) * (W - L - R);
  const y = (s: number) => T + (H - T - B) * (1 - s / 6);
  const line = (ys: number[]) => ys.map((v, i) => `${i ? 'L' : 'M'}${x(e2.mb[i])} ${y(v)}`).join(' ');
  return (
    <svg width={W} height={H} style={{ display: 'block', flexShrink: 0, marginTop: 8 }}>
      {[0, 2, 4, 6].map((s) => (
        <g key={s}>
          <line x1={L} x2={W - R} y1={y(s)} y2={y(s)} stroke={ink.rule} strokeWidth={1} />
          <text x={L - 12} y={y(s) + 7} textAnchor="end" style={axisText}>
            {s === 0 ? '0' : `${s} s`}
          </text>
        </g>
      ))}
      {[0, 1, 2, 3].map((g) => (
        <text key={g} x={x(g * 1024)} y={H - 8} textAnchor="middle" style={axisText}>
          {g === 0 ? '0' : `${g} GB`}
        </text>
      ))}
      <path d={line(e2.dump)} fill="none" stroke={mark.dump} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <path
        d={line(e2.restore)}
        fill="none"
        stroke={mark.restore}
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {e2.mb.map((mb, i) => (
        <g key={mb}>
          <VRange x={x(mb)} y1={y(e2.dumpLo[i])} y2={y(e2.dumpHi[i])} color={mark.dump} />
          <VRange x={x(mb)} y1={y(e2.restoreLo[i])} y2={y(e2.restoreHi[i])} color={mark.restore} />
          <circle cx={x(mb)} cy={y(e2.dump[i])} r={6} fill={mark.dump} stroke={ink.card} strokeWidth={2} />
          <circle cx={x(mb)} cy={y(e2.restore[i])} r={6} fill={mark.restore} stroke={ink.card} strokeWidth={2} />
        </g>
      ))}
      <text x={W - R + 18} y={y(5.168) + 8} style={valueText}>
        dump 5.2 s
      </text>
      <text x={W - R + 18} y={y(2.752) + 8} style={valueText}>
        restore 2.8 s
      </text>
    </svg>
  );
};

// E4, jetson-42, 2 GB, page cache dropped before restore, median and min–max of 5
const StorageChart = () => {
  const W = 752;
  const L = 140;
  const R = 90;
  const x = (s: number) => L + (s / 3.5) * (W - L - R);
  const Row = ({ y, s, lo, hi, color }: { y: number; s: number; lo: number; hi: number; color: string }) => (
    <>
      <HBar x0={L} y={y} w={x(s) - L} color={color} />
      <HRange x1={x(lo)} x2={x(hi)} y={y + 12} />
      <text x={Math.max(x(s), x(hi)) + 10} y={y + 19} style={valueText}>
        {s.toFixed(1)} s
      </text>
    </>
  );
  return (
    <svg width={W} height={222} style={{ display: 'block', flexShrink: 0, marginTop: 14 }}>
      {[0, 1, 2, 3].map((s) => (
        <g key={s}>
          <line x1={x(s)} x2={x(s)} y1={4} y2={192} stroke={ink.rule} strokeWidth={1} />
          <text x={x(s)} y={218} textAnchor="middle" style={axisText}>
            {s === 0 ? '0' : `${s} s`}
          </text>
        </g>
      ))}
      <text x={0} y={52} style={{ ...valueText, fontSize: 24, fill: 'var(--osd-text)' }}>
        RAM disk
      </text>
      <Row y={14} s={1.533} lo={1.527} hi={1.692} color={mark.dump} />
      <Row y={44} s={2.043} lo={2.027} hi={2.056} color={mark.restore} />
      <text x={0} y={150} style={{ ...valueText, fontSize: 24, fill: 'var(--osd-text)' }}>
        NVMe
      </text>
      <Row y={112} s={3.134} lo={3.1} hi={3.249} color={mark.dump} />
      <Row y={142} s={2.608} lo={2.572} hi={2.761} color={mark.restore} />
    </svg>
  );
};

// E5: one bar per row, dump · transfer · restore in seconds (row = the median-downtime run of 5),
// with the min–max downtime of the 5 runs. Every segment is drawn at least 2px wide.
// 1 GbE: rsync over ssh at 108 MB/s; WiFi: 7–13 MB/s.
type Scale = { L: number; plot: number; max: number };
const e5Scale: Scale = { L: 196, plot: 452, max: 300 };
const e5x = (s: number) => (s / e5Scale.max) * e5Scale.plot;

const StackRow = ({
  y,
  label,
  d,
  t,
  r,
  lo,
  hi,
  total,
  sc = e5Scale,
}: {
  y: number;
  label: string;
  d: number;
  t: number;
  r: number;
  lo: number;
  hi: number;
  total: string;
  sc?: Scale;
}) => {
  const px = (s: number) => (s / sc.max) * sc.plot;
  const wd = Math.max(px(d), 2);
  const wt = t > 0 ? Math.max(px(t), 2) : 0;
  const wr = Math.max(px(r), 2);
  const gap = 2;
  const xt = sc.L + wd + gap;
  const xr = wt > 0 ? xt + wt + gap : xt;
  const end = Math.max(xr + wr, sc.L + px(hi));
  return (
    <>
      <text x={0} y={y + 19} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
        {label}
      </text>
      <rect x={sc.L} y={y} width={wd} height={24} fill={mark.dump} />
      {wt > 0 ? <rect x={xt} y={y} width={wt} height={24} fill={mark.transfer} /> : null}
      <HBar x0={xr} y={y} w={wr} color={mark.restore} />
      <HRange x1={sc.L + px(lo)} x2={sc.L + px(hi)} y={y + 12} />
      <text x={end + 10} y={y + 19} style={valueText}>
        {total}
      </text>
    </>
  );
};

const MigrationChart = () => (
  <svg width={752} height={248} style={{ display: 'block', flexShrink: 0, marginTop: 14 }}>
    {[0, 100, 200, 300].map((s) => (
      <g key={s}>
        <line x1={e5Scale.L + e5x(s)} x2={e5Scale.L + e5x(s)} y1={2} y2={218} stroke={ink.rule} strokeWidth={1} />
        <text x={e5Scale.L + e5x(s)} y={244} textAnchor="middle" style={axisText}>
          {s === 0 ? '0' : `${s} s`}
        </text>
      </g>
    ))}
    <StackRow y={8} label="512 MB · local" d={1.19} t={0} r={0.45} lo={1.607} hi={1.714} total="1.6 s" />
    <StackRow y={38} label="512 MB · 1 GbE" d={1.17} t={5.04} r={0.65} lo={6.815} hi={6.962} total="6.9 s" />
    <StackRow y={68} label="512 MB · WiFi" d={1.31} t={48.68} r={1.47} lo={46.687} hi={77.381} total="51 s" />
    <StackRow y={128} label="2 GB · local" d={3.48} t={0} r={1.54} lo={5.001} hi={5.106} total="5.0 s" />
    <StackRow y={158} label="2 GB · 1 GbE" d={3.73} t={18.82} r={1.83} lo={24.362} hi={24.488} total="24 s" />
    <StackRow y={188} label="2 GB · WiFi" d={3.66} t={186.98} r={1.93} lo={159.519} hi={288.711} total="193 s" />
  </svg>
);

// E3, jetson-42, MLP 2048 wide (139 MB snapshot), median and min–max of 5
const ColdRow = ({ y, label, s, lo, hi, color }: { y: number; label: string; s: number; lo: number; hi: number; color: string }) => {
  const sx = (v: number) => (v / 0.3) * 380;
  return (
    <>
      <text x={0} y={y} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
        {label}
      </text>
      <HBar x0={0} y={y + 12} w={sx(s)} color={color} />
      <HRange x1={sx(lo)} x2={sx(hi)} y={y + 24} />
      <text x={Math.max(sx(s), sx(hi)) + 10} y={y + 31} style={valueText}>
        {s.toFixed(2)} s
      </text>
    </>
  );
};

const ColdChart = () => (
  <svg width={469} height={190} style={{ display: 'block', flexShrink: 0, marginTop: 20 }}>
    <ColdRow y={22} label="Start from scratch" s={0.164} lo={0.144} hi={0.164} color={mark.baseline} />
    <ColdRow y={88} label="Restore, GPU only" s={0.193} lo={0.191} hi={0.202} color={mark.restore} />
    <ColdRow y={154} label="Restore, full (CRIU)" s={0.263} lo={0.259} hi={0.272} color={mark.restore} />
  </svg>
);

// E8: what happened to the board between the snapshot and the restore
const TimeRow = ({ time, text }: { time: string; text: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'baseline',
      gap: 18,
      padding: '12px 0',
      borderBottom: `1px solid ${ink.rule}`,
    }}
  >
    <span style={{ width: 96, flexShrink: 0, fontFamily: mono, fontSize: 24, fontWeight: 700 }}>{time}</span>
    <span style={{ fontSize: 24, lineHeight: 1.4, color: ink.soft }}>{text}</span>
  </div>
);

// E7, yoshi (RTX 4090, driver 580, CUDA 12.4), memfill 2 GB, median and min–max of 5
// (results/yoshi/e2_sizes_e7-snap_full.csv, e7_baseline.csv). Driver route: cuda-checkpoint --toggle,
// then CRIU dump; CRIU restore, then --toggle. The GPU ran another project's jobs at the same time.
const DriverChart = ({ W = 469 }: { W?: number }) => {
  const L = 8;
  const R = 74;
  const x = (s: number) => L + (s / 3.5) * (W - L - R);
  const Row = ({ y, s, lo, hi, color }: { y: number; s: number; lo: number; hi: number; color: string }) => (
    <>
      <HBar x0={L} y={y} w={x(s) - L} color={color} />
      <HRange x1={x(lo)} x2={x(hi)} y={y + 12} />
      <text x={Math.max(x(s), x(hi)) + 10} y={y + 19} style={valueText}>
        {s.toFixed(1)} s
      </text>
    </>
  );
  return (
    <svg width={W} height={204} style={{ display: 'block', flexShrink: 0, marginTop: 12 }}>
      {[0, 1, 2, 3].map((s) => (
        <g key={s} stroke={ink.rule} strokeWidth={1}>
          <line x1={x(s)} x2={x(s)} y1={28} y2={84} />
          <line x1={x(s)} x2={x(s)} y1={120} y2={176} />
          <text x={x(s)} y={200} textAnchor="middle" stroke="none" style={axisText}>
            {s === 0 ? '0' : `${s} s`}
          </text>
        </g>
      ))}
      <text x={L} y={20} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
        Ours: shim + proxy
      </text>
      <Row y={30} s={2.314} lo={2.28} hi={2.385} color={mark.dump} />
      <Row y={58} s={0.608} lo={0.543} hi={0.655} color={mark.restore} />
      <text x={L} y={112} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
        cuda-checkpoint + CRIU
      </text>
      <Row y={122} s={2.948} lo={2.692} hi={2.991} color={mark.dump} />
      <Row y={150} s={1.215} lo={1.203} hi={1.342} color={mark.restore} />
    </svg>
  );
};

// E6b, jetson-42, median of 5 (jetson-43 within 1 µs): microseconds per call without and with
// the shim; the label is the shim's added cost.
const latScale = { L: 196, plot: 430, max: 50 };
const latX = (us: number) => latScale.L + (us / latScale.max) * latScale.plot;

const LatRow = ({ y, label, native, shim }: { y: number; label: string; native: number; shim: number }) => (
  <>
    <text x={0} y={y + 21} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
      {label}
    </text>
    <HBar x0={latScale.L} y={y} w={Math.max(latX(native) - latScale.L, 2)} color={mark.baseline} h={13} />
    <HBar x0={latScale.L} y={y + 15} w={latX(shim) - latScale.L} color={mark.shim} h={13} />
    <text x={Math.max(latX(native), latX(shim)) + 10} y={y + 21} style={valueText}>
      +{Math.round(shim - native)} µs
    </text>
  </>
);

const LatencyChart = () => (
  <svg width={752} height={256} style={{ display: 'block', flexShrink: 0, marginTop: 10 }}>
    {[0, 25, 50].map((us) => (
      <g key={us}>
        <line x1={latX(us)} x2={latX(us)} y1={22} y2={226} stroke={ink.rule} strokeWidth={1} />
        <text x={latX(us)} y={250} textAnchor="middle" style={axisText}>
          {us === 0 ? '0' : `${us} µs`}
        </text>
      </g>
    ))}
    <text x={0} y={14} style={{ ...axisText, fontSize: 20, letterSpacing: '0.08em' }}>
      ONE-WAY
    </text>
    <LatRow y={24} label="kernel launch" native={7.2} shim={8.65} />
    <LatRow y={60} label="copy 4 B to GPU" native={15.69} shim={19.41} />
    <text x={0} y={116} style={{ ...axisText, fontSize: 20, letterSpacing: '0.08em' }}>
      ROUND TRIP
    </text>
    <LatRow y={126} label="synchronize" native={0.92} shim={16.98} />
    <LatRow y={162} label="copy 4 B to host" native={16.93} shim={43.37} />
    <LatRow y={198} label="malloc + free" native={5.05} shim={18.18} />
  </svg>
);

const ResultsExact: Page = () => (
  <Frame eyebrow="Backup · E1, E2" title="Is restore exact, and how does cost grow?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E1" title="Correctness">
        <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1, marginTop: 28 }}>
          20 / 20
        </div>
        <p style={{ fontSize: 30, fontWeight: 650, lineHeight: 1.4, margin: '16px 0 0' }}>
          restored runs identical to an unbroken run
        </p>
        <p style={{ fontSize: 26, lineHeight: 1.42, color: ink.soft, margin: '10px 0 0' }}>
          every loss value and the final weight checksum · 2 boards × full / GPU-only × 5 pause points
        </p>
        <div style={{ marginTop: 24, borderTop: `1px solid ${ink.rule}` }}>
          <CheckRow value="77 / 77" text="memfill restores, 64 MB – 3 GB, every word checked" />
          <CheckRow value="5 / 5" text="training runs moved to jetson-43, same losses" />
          <CheckRow value="3 / 3" text="restores after a power cut, same losses (E8)" />
        </div>
      </Panel>
      <Panel tag="E2" title="Cost vs. GPU state size">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <SizeChart />
        <Finding>
          Linear in GPU memory, ≈ 650 MB/s to save; CRIU’s own part stays at 0.06 s. The edge limit is
          memory: CPU and GPU share 7.6 GB, and a 3 GB dump already peaks at 6 GB.
        </Finding>
        <PanelNote>jetson-42 · NVMe, warm page cache · median of 5, bars min–max</PanelNote>
      </Panel>
    </div>
  </Frame>
);

const ResultsTime: Page = () => (
  <Frame eyebrow="Backup · E4, E5" title="Where does the time go on the edge?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E4" title="Storage medium, 2 GB">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <StorageChart />
        <Finding>
          Dumping to RAM is 2× faster than to NVMe. Restore gains less: the copy into GPU memory sets its
          pace, not the disk.
        </Finding>
        <Finding>
          zstd does not pay: snapshots shrink 1.00–1.12×, and compressing 2&nbsp;GB (3.6&nbsp;s) takes longer than
          writing it.
        </Finding>
        <PanelNote>jetson-42 · page cache dropped before restore · median of 5, bars min–max</PanelNote>
      </Panel>
      <Panel tag="E5" title="Migration downtime">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.transfer} label="transfer" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <MigrationChart />
        <Finding>
          The network sets the downtime: on 1 GbE, 2&nbsp;GB spends 19 of 24&nbsp;s on the wire (77%); over
          5&nbsp;GHz WiFi, 97%. The training run moves in 1.3&nbsp;s.
        </Finding>
        <PanelNote>
          jetson-42 → jetson-43, rsync over ssh: 1 GbE 108 MB/s, WiFi 7–13 MB/s · median of 5, bars min–max
        </PanelNote>
      </Panel>
    </div>
  </Frame>
);

const ResultsWorth: Page = () => (
  <Frame eyebrow="Backup · E3, E8, E7" title="Cold start, power cut, driver baseline">
    <div style={{ display: 'flex', gap: 40 }}>
      <Panel tag="E3" title="Cold start vs. restore">
        <ColdChart />
        <Finding>
          Starting over is faster, but it redoes all finished work: after 25 steps (0.1&nbsp;s), restoring
          wins.
        </Finding>
        <Finding>Checkpointing this run pauses it ≈ 0.7&nbsp;s; once every 5 minutes costs 0.2% of training.</Finding>
        <PanelNote>MLP 2048 wide, 139&nbsp;MB snapshot · jetson-42 · median of 5, bars min–max</PanelNote>
      </Panel>
      <Panel tag="E8" title="Survives a power cut">
        <div style={{ marginTop: 16, borderTop: `1px solid ${ink.rule}` }}>
          <TimeRow time="17:03" text="Training checkpointed at step 1200, to NVMe" />
          <TimeRow time="≈18:00" text="Lab power cut; both boards off" />
          <TimeRow time="18:10" text="Boards boot again" />
          <TimeRow time="19:44" text="Restored 3 times; each run matched an unbroken run to step 5000" />
        </div>
        <Finding>Only the snapshot on disk has to survive. Restore took 0.17–0.25&nbsp;s.</Finding>
        <PanelNote>jetson-42 · same MLP and snapshot as E3</PanelNote>
      </Panel>
      <Panel tag="E7" title="vs. driver-level">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <DriverChart />
        <Finding>
          Not slower: the driver route copies GPU memory twice. What it buys is reach: any CUDA program, no cost
          per call.
        </Finding>
        <PanelNote>
          2&nbsp;GB · RTX 4090 host, GPU shared with other jobs · CRIU’s CUDA plugin: same times · median of 5,
          bars min–max
        </PanelNote>
      </Panel>
    </div>
  </Frame>
);

// E9: how the 31 samples that pass natively fare under the shim
const CoverRow = ({ count, text }: { count: string; text: ReactNode }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'baseline',
      gap: 20,
      padding: '13px 0',
      borderBottom: `1px solid ${ink.rule}`,
    }}
  >
    <span style={{ width: 64, flexShrink: 0, fontSize: 34, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
      {count}
    </span>
    <span style={{ fontSize: 25, lineHeight: 1.4, color: ink.soft }}>{text}</span>
  </div>
);

const ResultsCost: Page = () => (
  <Frame eyebrow="Backup · E6, E9" title="What does interception cost, and what can it run?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E6" title="Cost per call and per step">
        <Legend>
          <Key color={mark.baseline} label="native" />
          <Key color={mark.shim} label="with shim" />
        </Legend>
        <LatencyChart />
        <Finding>
          A call that waits for the proxy pays one socket round trip, ≈ 16 µs; one-way calls 1–4 µs. 64 MB
          copies run 2.6–3.6× slower. In a training step: +2% at 256 hidden units, noise from 1024 up.
        </Finding>
        <PanelNote>per call: callbench, jetson-42 (jetson-43 within 1 µs) · per step: MLP, both boards · median of 5</PanelNote>
      </Panel>
      <Panel tag="E9" title="Programs we did not write">
        <p style={{ fontSize: 26, lineHeight: 1.42, color: ink.soft, margin: '18px 0 0' }}>
          31 NVIDIA CUDA samples, source unchanged, under the shim:
        </p>
        <div style={{ marginTop: 12, borderTop: `1px solid ${ink.rule}` }}>
          <CoverRow count="1" text="runs and never opens the GPU, so it can be checkpointed" />
          <CoverRow count="14" text="correct, but a call we don’t forward opens the GPU" />
          <CoverRow
            count="13"
            text={
              <>
                abort on <Code>__device__</Code> variables, 12 from CUDA’s headers
              </>
            }
          />
          <CoverRow count="3" text="wrong result: device assert, occupancy, zero-copy" />
        </div>
        <Finding>
          Device queries (used by 29) and hidden header variables are the only blockers in 16 more: the
          next two things to support.
        </Finding>
        <PanelNote>cuda-samples v12.5 built with -cudart shared · jetson-42</PanelNote>
      </Panel>
    </div>
  </Frame>
);

// E10, darknet YOLOv3 at 416×416, 100 images, checkpoint after about 50 on jetson-42. Start over:
// native launch until the first image is done, 5 runs. Restore: median of 13 restores of one
// snapshot; one took 16.2 s (cause unknown) and is left out of the bar. Move: to jetson-43 over
// 1 GbE, median of 5, drawn like E5 (results/jetson-42/e10_yolo_yolov3-416_migrate_gbe.csv).
const yoloScale: Scale = { L: 196, plot: 452, max: 30 };
const yx = (s: number) => yoloScale.L + (s / yoloScale.max) * yoloScale.plot;

// One bar from 0 to s on the scale sc, with an optional min–max whisker.
const YoloRow = ({
  y,
  label,
  s,
  lo,
  hi,
  color,
  total,
  sc = yoloScale,
}: {
  y: number;
  label: string;
  s: number;
  lo?: number;
  hi?: number;
  color: string;
  total: string;
  sc?: Scale;
}) => {
  const px = (v: number) => sc.L + (v / sc.max) * sc.plot;
  return (
    <>
      <text x={0} y={y + 19} style={{ ...valueText, fontWeight: 500, fill: 'var(--osd-text)' }}>
        {label}
      </text>
      <HBar x0={sc.L} y={y} w={px(s) - sc.L} color={color} />
      {lo !== undefined && hi !== undefined ? <HRange x1={px(lo)} x2={px(hi)} y={y + 12} /> : null}
      <text x={Math.max(px(s), px(hi ?? s)) + 10} y={y + 19} style={valueText}>
        {total}
      </text>
    </>
  );
};

const YoloChart = () => (
  <svg width={752} height={178} style={{ display: 'block', flexShrink: 0, marginTop: 14 }}>
    {[0, 10, 20, 30].map((s) => (
      <g key={s}>
        <line x1={yx(s)} x2={yx(s)} y1={2} y2={148} stroke={ink.rule} strokeWidth={1} />
        <text x={yx(s)} y={174} textAnchor="middle" style={axisText}>
          {s === 0 ? '0' : `${s} s`}
        </text>
      </g>
    ))}
    <YoloRow y={8} label="Start over" s={5.19} lo={5.14} hi={5.36} color={mark.baseline} total="5.2 s" />
    <YoloRow y={58} label="Restore" s={1.35} lo={1.32} hi={1.69} color={mark.restore} total="1.4 s" />
    <StackRow y={108} label="Move, 1 GbE" d={3.47} t={18.42} r={1.77} lo={23.461} hi={23.769} total="24 s" sc={yoloScale} />
  </svg>
);

const ResultsYolo: Page = () => (
  <Frame eyebrow="Backup · E10" title="Does it hold up on a real detector?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E10" title="YOLOv3, source unchanged">
        <p style={{ fontSize: 26, lineHeight: 1.42, color: ink.soft, margin: '18px 0 0' }}>
          darknet, 100 images at 416×416, under the shim:
        </p>
        <div style={{ marginTop: 12, borderTop: `1px solid ${ink.rule}` }}>
          <CheckRow value="2,406" text="boxes, the same native, restored and moved" />
          <CheckRow value="0" text="GPU device files held by the app (native: 2)" />
          <CheckRow value="+3.7%" text="time per image (YOLOv3-tiny: +7.4%)" />
          <CheckRow value="3" text="cuBLAS calls forwarded: create, destroy, SGEMM" />
        </div>
        <Finding>
          The extra time is each image crossing the socket (E6). The one library left out, cuRAND, is only
          used in training.
        </Finding>
        <PanelNote>jetson-42 · darknet, cuDNN off · 5 runs each · YOLOv3-tiny: 200 images, same result</PanelNote>
      </Panel>
      <Panel tag="E10" title="Restore it, or move it">
        <Legend>
          <Key color={mark.baseline} label="start over" />
          <Key color={mark.dump} label="dump" />
          <Key color={mark.transfer} label="transfer" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <YoloChart />
        <Finding>
          Restored, it detects again 3.5× sooner than a fresh start: weights and buffers are already in GPU
          memory.
        </Finding>
        <Finding>
          Moving 2&nbsp;GB takes longer than starting over on the target, even counting the ≈&nbsp;50 images
          redone (≈&nbsp;11&nbsp;s): most of it could be rebuilt there.
        </Finding>
        <PanelNote>
          checkpoint after ≈&nbsp;50 of 100 images · restore: median of 13, one 16.2&nbsp;s run left out of the bar ·
          others median of 5
        </PanelNote>
      </Panel>
    </div>
  </Frame>
);

// E11, darknet fine-tuning YOLOv3-tiny on coco128 for 300 iterations (results/jetson-42/
// e11_finetune*.csv). darknet's running loss (its "avg", an exponential average) every 5
// iterations: the band is the min–max of the 20 runs never stopped (10 native, 10 under the shim,
// two batches: e11_finetune_curves.csv and _rerun), the lines are the 5 runs moved to jetson-43
// (paused in iteration 156; their last logged value before it is at 154).
const e11Iters = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165, 170, 175, 180, 185, 190, 195, 200, 205, 210, 215, 220, 225, 230, 235, 240, 245, 250, 255, 260, 265, 270, 275, 280, 285, 290, 295, 300];
const e11Lo = [373.6, 386.2, 403.7, 348.2, 266.1, 198.1, 153.1, 114.7, 86.5, 63.9, 47.2, 34.2, 27.2, 21.4, 18.0, 16.6, 14.5, 14.2, 12.7, 12.2, 12.4, 12.4, 12.8, 12.0, 12.1, 11.2, 11.6, 12.2, 12.0, 11.4, 11.1, 11.0, 11.5, 11.3, 11.3, 10.8, 10.7, 10.8, 10.0, 10.0, 9.6, 9.7, 10.6, 10.4, 10.0, 10.1, 9.7, 9.8, 10.4, 9.6, 9.2, 9.4, 9.1, 8.8, 8.8, 9.0, 9.0, 9.2, 9.0, 8.6, 8.6];
const e11Hi = [518.8, 523.6, 498.5, 425.0, 302.2, 225.7, 175.2, 131.0, 100.1, 75.2, 53.6, 42.1, 35.1, 29.1, 26.3, 23.2, 22.2, 19.9, 18.7, 18.9, 19.9, 20.0, 20.1, 19.9, 17.8, 16.5, 16.2, 16.6, 17.0, 17.8, 16.0, 14.3, 15.1, 14.4, 15.2, 14.8, 13.8, 13.9, 14.3, 14.9, 14.4, 15.1, 12.9, 12.9, 13.0, 12.9, 12.5, 12.7, 12.9, 12.4, 11.3, 11.3, 11.6, 11.3, 10.9, 11.1, 11.7, 11.0, 11.4, 10.7, 10.6];
// moved runs, at iteration 154, then 155, 160, ..., 300
const e11MovedIters = [154, 155, 160, 165, 170, 175, 180, 185, 190, 195, 200, 205, 210, 215, 220, 225, 230, 235, 240, 245, 250, 255, 260, 265, 270, 275, 280, 285, 290, 295, 300];
const e11Moved0 = [11.0, 10.7, 11.4, 12.2, 13.1, 12.5, 13.1, 12.0, 13.8, 13.4, 13.2, 13.3, 12.7, 13.4, 13.1, 11.1, 11.2, 11.1, 10.1, 10.1, 10.1, 9.4, 10.0, 10.4, 10.5, 10.2, 10.5, 9.7, 9.8, 9.9, 11.5];
const e11Moved1 = [11.7, 12.2, 13.0, 12.5, 12.3, 12.7, 13.0, 13.9, 12.9, 12.5, 12.4, 13.2, 12.5, 11.7, 11.4, 11.8, 11.1, 12.5, 12.2, 11.3, 11.1, 11.1, 10.2, 11.0, 10.4, 9.7, 9.4, 9.4, 9.9, 9.2, 9.8];
const e11Moved2 = [12.4, 12.4, 13.4, 11.6, 11.6, 11.6, 11.6, 11.6, 11.8, 12.0, 11.7, 11.4, 12.8, 13.3, 13.2, 12.6, 11.5, 12.1, 12.1, 12.8, 11.6, 11.1, 11.2, 11.1, 10.2, 10.1, 10.6, 9.8, 10.8, 10.2, 9.2];
const e11Moved3 = [14.4, 13.6, 13.9, 13.8, 13.1, 12.6, 11.7, 10.6, 11.7, 12.2, 10.7, 10.9, 12.4, 11.3, 12.0, 12.4, 11.0, 11.4, 9.5, 9.6, 9.3, 9.3, 9.9, 9.6, 9.6, 9.2, 9.8, 9.6, 9.6, 10.4, 9.3];
const e11Moved4 = [13.5, 12.6, 13.3, 12.7, 11.7, 11.8, 12.0, 11.7, 12.0, 12.8, 13.4, 13.8, 12.9, 13.6, 13.0, 12.3, 13.7, 12.3, 11.9, 10.6, 11.0, 10.1, 9.8, 10.1, 10.2, 10.8, 10.5, 10.2, 9.9, 10.5, 11.4];

// The loss starts near 450; the y axis stops at 40 so the part after the move is readable.
const loss = { W: 752, H: 270, L: 56, R: 16, T: 10, B: 36, max: 40 };
const lx = (i: number) => loss.L + (i / 300) * (loss.W - loss.L - loss.R);
const ly = (v: number) => loss.T + (1 - Math.min(v, loss.max) / loss.max) * (loss.H - loss.T - loss.B);
const lossLine = (xs: number[], ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${lx(x)} ${ly(ys[i])}`).join(' ');

const MovedLine = ({ ys }: { ys: number[] }) => (
  <path d={lossLine(e11MovedIters, ys)} fill="none" stroke={mark.restore} strokeWidth={2} strokeLinejoin="round" />
);

const LossChart = () => (
  <svg width={loss.W} height={loss.H} style={{ display: 'block', flexShrink: 0, marginTop: 12 }}>
    {[0, 10, 20, 30, 40].map((v) => (
      <g key={v}>
        <line x1={loss.L} x2={loss.W - loss.R} y1={ly(v)} y2={ly(v)} stroke={ink.rule} strokeWidth={1} />
        <text x={loss.L - 12} y={ly(v) + 7} textAnchor="end" style={axisText}>
          {v}
        </text>
      </g>
    ))}
    {[0, 100, 200, 300].map((i) => (
      <text key={i} x={lx(i)} y={loss.H - 6} textAnchor={i === 300 ? 'end' : 'middle'} style={axisText}>
        {i === 300 ? 'iteration 300' : i}
      </text>
    ))}
    <path
      d={`${lossLine(e11Iters, e11Hi)} ${lossLine([...e11Iters].reverse(), [...e11Lo].reverse()).replace('M', 'L')} Z`}
      fill={mark.baseline}
      fillOpacity={0.3}
    />
    <line x1={lx(154)} x2={lx(154)} y1={loss.T} y2={loss.H - loss.B} stroke={ink.soft} strokeWidth={2} strokeDasharray="6 6" />
    <text x={lx(154) + 10} y={loss.T + 22} style={valueText}>
      moved to jetson-43
    </text>
    <MovedLine ys={e11Moved0} />
    <MovedLine ys={e11Moved1} />
    <MovedLine ys={e11Moved2} />
    <MovedLine ys={e11Moved3} />
    <MovedLine ys={e11Moved4} />
  </svg>
);

// Time lost when the run is interrupted in iteration 156 (the one that took the downtime longer;
// darknet's log, buffered, still showed 154). Restore and move: measured, median of 5, drawn like
// E5. Restarts: computed from the measured 3.0 s start-up and 0.687 s per iteration; darknet's own
// backup was saved at iteration 100, so a restart from it redoes 55 iterations, from scratch 155.
const ftScale: Scale = { L: 230, plot: 400, max: 120 };

const FinetuneCostChart = () => (
  <svg width={752} height={194} style={{ display: 'block', flexShrink: 0, marginTop: 14 }}>
    {[0, 30, 60, 90, 120].map((v) => (
      <g key={v}>
        <line x1={ftScale.L + (v / ftScale.max) * ftScale.plot} x2={ftScale.L + (v / ftScale.max) * ftScale.plot} y1={2} y2={164} stroke={ink.rule} strokeWidth={1} />
        <text x={ftScale.L + (v / ftScale.max) * ftScale.plot} y={190} textAnchor="middle" style={axisText}>
          {v === 0 ? '0' : `${v} s`}
        </text>
      </g>
    ))}
    <StackRow y={8} label="Restore, same board" d={3.24} t={0} r={1.12} lo={4.296} hi={4.465} total="4.4 s" sc={ftScale} />
    <StackRow y={50} label="Move, 1 GbE" d={3.23} t={16.28} r={1.25} lo={20.573} hi={20.876} total="21 s" sc={ftScale} />
    <YoloRow y={92} label="Restart from backup" s={40.8} color={mark.baseline} total="41 s" sc={ftScale} />
    <YoloRow y={134} label="Restart from scratch" s={109.5} color={mark.baseline} total="110 s" sc={ftScale} />
  </svg>
);

const ResultsFinetune: Page = () => (
  <Frame eyebrow="Backup · E11" title="Can it save training progress?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E11" title="Fine-tuning YOLOv3-tiny, moved halfway">
        <Legend>
          <Key color={mark.baseline} label="never stopped, 20 runs (min–max)" />
          <Key color={mark.restore} label="moved, 5 runs" />
        </Legend>
        <LossChart />
        <Finding>
          No jump in loss after the pause. Last 50 iterations against 20 runs never stopped: moved +0.26
          (p&nbsp;=&nbsp;0.18), restored on the same board −0.05 (10 runs, p&nbsp;=&nbsp;0.79).
        </Finding>
        <PanelNote>
          darknet’s running loss · coco128, 16 pictures per iteration · darknet training is not deterministic,
          so runs are compared by spread, not bit for bit
        </PanelNote>
      </Panel>
      <Panel tag="E11" title="Move, or restart?">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.transfer} label="transfer" />
          <Key color={mark.restore} label="restore" />
          <Key color={mark.baseline} label="restart, redo" />
        </Legend>
        <FinetuneCostChart />
        <Finding>
          Both keep all progress, momentum included. Restoring beats restarting from darknet’s own backup
          after 2 iterations, moving after 26; darknet saves every 100.
        </Finding>
        <Finding>Under the shim an iteration takes 2.2% longer, and the app holds no GPU device files.</Finding>
        <PanelNote>
          interrupted in iteration 156 of 300 · median of 5, bars min–max · restarts: computed from the
          measured 3.0&nbsp;s start and 0.687&nbsp;s per iteration
        </PanelNote>
      </Panel>
    </div>
  </Frame>
);

/* ---------- results by question ---------- */

// Q1: one experiment per row, with the count that came out identical
const EvRow = ({ tag, value, text }: { tag: string; value: string; text: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'baseline',
      gap: 20,
      padding: '8px 0',
      borderBottom: `1px solid ${ink.rule}`,
    }}
  >
    <span style={{ width: 56, flexShrink: 0, fontFamily: mono, fontSize: 22, fontWeight: 800, color: 'var(--osd-accent)' }}>
      {tag}
    </span>
    <span style={{ width: 132, flexShrink: 0, fontSize: 32, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
      {value}
    </span>
    <span style={{ fontSize: 26, lineHeight: 1.4, color: ink.soft }}>{text}</span>
  </div>
);

const QWork: Page = () => (
  <Frame eyebrow="Results · 1 of 3" title="Does it work, on programs we did not change?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel title="Same result as a run never stopped">
        <p style={{ fontSize: 24, lineHeight: 1.4, color: ink.muted, margin: '8px 0 0' }}>
          identical: every loss value and the final weight checksum
        </p>
        <div style={{ marginTop: 12, borderTop: `1px solid ${ink.rule}` }}>
          <EvRow tag="E1" value="20 / 20" text="training runs restored, identical" />
          <EvRow tag="E1" value="77 / 77" text="memory images, 64 MB – 3 GB, every word" />
          <EvRow tag="E1" value="5 / 5" text="training runs moved to jetson-43, identical" />
          <EvRow tag="E8" value="3 / 3" text="restores after a real power cut, identical" />
          <EvRow tag="E10" value="2,406" text="YOLOv3 boxes, the same restored or moved" />
          <EvRow tag="E11" value="no jump" text="in fine-tuning loss after a move" />
        </div>
        <PanelNote>
          E11: not deterministic, so 5 moved runs are compared with 20 never stopped (p&nbsp;=&nbsp;0.18)
        </PanelNote>
      </Panel>
      <Panel tag="E9" title="Where it stops: API coverage">
        <p style={{ fontSize: 26, lineHeight: 1.42, color: ink.soft, margin: '18px 0 0' }}>
          31 NVIDIA CUDA samples, source unchanged, under the shim:
        </p>
        <div style={{ marginTop: 12, borderTop: `1px solid ${ink.rule}` }}>
          <CoverRow count="1" text="never opens the GPU, so it can be checkpointed" />
          <CoverRow count="14" text="correct, but a call we don’t forward opens the GPU" />
          <CoverRow
            count="13"
            text={
              <>
                stop on <Code>__device__</Code> variables, 12 from CUDA’s headers
              </>
            }
          />
          <CoverRow count="3" text="wrong result" />
        </div>
        <Finding>
          The mechanism holds; coverage is the limit. Device queries and header variables alone block 16
          more.
        </Finding>
        <PanelNote>cuda-samples v12.5 built with -cudart shared · jetson-42</PanelNote>
      </Panel>
    </div>
  </Frame>
);

const StatTile = ({ value, text }: { value: string; text: string }) => (
  <div style={{ flex: 1, paddingTop: 12, borderTop: `1px solid ${ink.rule}` }}>
    <div style={{ fontSize: 52, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{value}</div>
    <div style={{ fontSize: 22, lineHeight: 1.35, color: ink.soft, marginTop: 6 }}>{text}</div>
  </div>
);

const QCost: Page = () => (
  <Frame eyebrow="Results · 2 of 3" title="What does it cost?">
    <div style={{ display: 'flex', gap: 48 }}>
      <Panel tag="E2 · E5" title="Saving and moving state">
        <Legend>
          <Key color={mark.dump} label="dump" />
          <Key color={mark.transfer} label="transfer" />
          <Key color={mark.restore} label="restore" />
        </Legend>
        <MigrationChart />
        <Finding>
          Saving grows linearly with GPU memory, ≈&nbsp;650&nbsp;MB/s (E2). Moving is set by the network: 2&nbsp;GB
          spends 19 of its 24&nbsp;s on the 1&nbsp;GbE wire (E5).
        </Finding>
        <PanelNote>
          jetson-42 → jetson-43, rsync over ssh: 1 GbE 108 MB/s, WiFi 7–13 MB/s · median of 5, bars min–max
        </PanelNote>
      </Panel>
      <Panel tag="E6 · E7" title="The cost of interception">
        <div style={{ display: 'flex', gap: 28, marginTop: 18 }}>
          <StatTile value="+16 µs" text="per waiting call; others 1–4 µs" />
          <StatTile value="+2–4%" text="per training step or image" />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 26 }}>
          <span style={{ fontSize: 24, fontWeight: 700 }}>vs. driver-level checkpoint, 2 GB (E7)</span>
          <span style={{ display: 'flex', gap: 20 }}>
            <Key color={mark.dump} label="dump" />
            <Key color={mark.restore} label="restore" />
          </span>
        </div>
        <DriverChart W={752} />
        <Finding>Not slower: the driver route copies GPU memory twice.</Finding>
        <PanelNote>
          per call: callbench, jetson-42 · per step: MLP, YOLO (E10, E11) · E7: RTX 4090 host, GPU shared
          with other jobs · median of 5
        </PanelNote>
      </Panel>
    </div>
  </Frame>
);

// Q3: what each way back costs, per workload; ✓ marks the ways worth taking
const worthGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '460px 1fr 1fr 1fr',
  columnGap: 40,
};

const Outcome = ({ value, note, verdict }: { value: string; note: string; verdict?: 'yes' | 'no' }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
      <span style={{ fontSize: 40, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      {verdict ? (
        <span style={{ fontSize: 32, fontWeight: 800, color: verdict === 'yes' ? 'var(--osd-accent)' : ink.gap }}>
          {verdict === 'yes' ? '✓' : '✗'}
        </span>
      ) : null}
    </div>
    <div style={{ fontSize: 24, lineHeight: 1.35, color: ink.soft, marginTop: 4 }}>{note}</div>
  </div>
);

const WorthRow = ({
  name,
  sub,
  start,
  restore,
  move,
}: {
  name: string;
  sub: string;
  start: ReactNode;
  restore: ReactNode;
  move: ReactNode;
}) => (
  <div style={{ ...worthGrid, padding: '24px 0', borderTop: `1px solid ${ink.rule}` }}>
    <div>
      <div style={{ fontSize: 32, fontWeight: 800 }}>{name}</div>
      <div style={{ fontSize: 22, lineHeight: 1.4, color: ink.muted, marginTop: 4 }}>{sub}</div>
    </div>
    {start}
    {restore}
    {move}
  </div>
);

const QWorth: Page = () => (
  <Frame eyebrow="Results · 3 of 3" title="When is it worth it?">
    <div style={{ ...worthGrid, paddingBottom: 12 }}>
      <Label>Workload</Label>
      <Label>Start over</Label>
      <Label>Restore, same board</Label>
      <Label>Move, 1 GbE</Label>
    </div>
    <WorthRow
      name="Detector"
      sub="YOLOv3 in darknet, 2 GB on the GPU · E10"
      start={<Outcome value="5.2 s" note="loads the weights again" />}
      restore={<Outcome value="1.4 s" verdict="yes" note="detects 3.5× sooner" />}
      move={<Outcome value="24 s" verdict="no" note="the target can just start it" />}
    />
    <WorthRow
      name="Fine-tuning"
      sub="YOLOv3-tiny, stopped in iteration 156 · E11"
      start={<Outcome value="41–110 s" note="redo 55 or 155 iterations" />}
      restore={<Outcome value="4.4 s" verdict="yes" note="progress and momentum kept" />}
      move={<Outcome value="21 s" verdict="yes" note="pays after 26 iterations" />}
    />
    <div style={{ borderTop: `1px solid ${ink.rule}` }} />
    <p style={{ fontSize: 24, color: ink.muted, margin: '16px 0 0' }}>
      41–110&nbsp;s: from darknet’s backup, or from scratch. Even a small run that starts over in 0.16&nbsp;s is
      worth restoring after 25 steps (E3).
    </p>
    <div
      style={{
        marginTop: 40,
        boxSizing: 'border-box',
        padding: '26px 32px',
        borderRadius: 'var(--osd-radius)',
        border: '2px solid var(--osd-accent)',
        background: ink.accentSoft,
      }}
    >
      <Label color="var(--osd-accent)">Rule of thumb</Label>
      <p style={{ fontSize: 34, lineHeight: 1.45, margin: '10px 0 0' }}>
        Restore whenever rebuilding the state takes longer than loading it back. Move only what the target
        cannot rebuild: training progress, not a model it already has.
      </p>
    </div>
  </Frame>
);

/* ---------- limits and next ---------- */

const ListCard = ({ title, tone, children }: { title: string; tone: 'gap' | 'plain'; children: ReactNode }) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '28px 32px 32px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${tone === 'gap' ? ink.gap : ink.rule}`,
      background: tone === 'gap' ? ink.gapSoft : ink.card,
    }}
  >
    <Label color={tone === 'gap' ? ink.gap : 'var(--osd-accent)'}>{title}</Label>
    <ul style={{ margin: '14px 0 0', paddingLeft: 28, listStyle: 'disc', fontSize: 28, lineHeight: 1.4 }}>{children}</ul>
  </div>
);

const Limits: Page = () => (
  <Frame eyebrow="Backup · Scope" title="Limits, and what comes next">
    <div style={{ display: 'flex', gap: 40 }}>
      <ListCard title="Limits" tone="gap">
        <li style={{ marginBottom: 14 }}>
          A subset of CUDA: no streams, cuDNN or PyTorch yet; 1 of 31 NVIDIA samples can be checkpointed (E9)
        </li>
        <li style={{ marginBottom: 14 }}>Copies cross a socket at ≈ 2 GB/s: data-heavy programs pay most (E6)</li>
        <li style={{ marginBottom: 14 }}>A checkpoint takes effect at the app’s next CUDA call that waits for a reply</li>
        <li>Both boards need the same JetPack, build and paths, and the app’s PID free</li>
      </ListCard>
      <ListCard title="Next" tone="plain">
        <li style={{ marginBottom: 14 }}>Device queries and header variables: unblock 16 more samples (E9)</li>
        <li style={{ marginBottom: 14 }}>Large copies through shared memory, not the socket (E6)</li>
        <li style={{ marginBottom: 14 }}>
          <b>Pre-copy</b>, as in VM live migration: send the snapshot while the app runs, skip what the target
          has (E5, E10)
        </li>
        <li>
          A warm proxy on the target, as PhoenixOS pre-creates GPU contexts <Ref n={2} />
        </li>
      </ListCard>
    </div>
    <p style={{ fontSize: 24, lineHeight: 1.45, color: ink.muted, margin: '32px 0 0' }}>
      Driver-level checkpointing shares the last rule: restore needs “the same GPU type and order” <Ref n={1} />.
      Compression gains little here: 1.00–1.12× (E4).
    </p>
    <Sources>[1] CRIUgpu, arXiv:2502.16631, §4.4 · [2] PhoenixOS, §6</Sources>
  </Frame>
);

/* ---------- how we used AI ---------- */

const AiCard = ({
  label,
  head,
  highlight,
  children,
}: {
  label: string;
  head: string;
  highlight?: boolean;
  children: ReactNode;
}) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '26px 32px 28px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${highlight ? 'var(--osd-accent)' : ink.rule}`,
      background: highlight ? ink.accentSoft : ink.card,
    }}
  >
    <Label color={highlight ? 'var(--osd-accent)' : ink.muted}>{label}</Label>
    <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.2, marginTop: 10 }}>{head}</div>
    <ul style={{ margin: '20px 0 0', paddingLeft: 28, listStyle: 'disc', fontSize: 28, lineHeight: 1.4 }}>
      {children}
    </ul>
  </div>
);

const aiItem: CSSProperties = { marginBottom: 16 };

const UsingAI: Page = () => (
  <Frame eyebrow="How we built it" title="How we used AI, and how we checked it">
    <div style={{ display: 'flex', gap: 40 }}>
      <AiCard label="What the AI did" head="Claude Code, a coding agent">
        <li style={aiItem}>
          Wrote the shim, proxy, <Code>gpuckpt</Code> and test programs with us
        </li>
        <li style={aiItem}>Built the kernel and ran all 11 experiments over ssh</li>
        <li>Drafted the charts, slides, demo cuts and this narration</li>
      </AiCard>
      <AiCard label="What we decided" head="Rules for shared lab boards">
        <li style={aiItem}>Other teams share these boards: nothing gets upgraded</li>
        <li style={aiItem}>Reboots, the kernel install and the shared RTX 4090 only with our OK</li>
        <li>Each change logged with its undo</li>
      </AiCard>
      <AiCard label="How we checked it" head="Measured, not taken on trust" highlight>
        <li style={aiItem}>A restore passes only if every output matches a run never stopped</li>
        <li style={aiItem}>
          Every number here comes from a CSV in <Code>results/</Code>
        </li>
        <li>Gemini’s first plan guessed one paper’s content and its timings: we use neither</li>
      </AiCard>
    </div>
    <div style={{ marginTop: 36 }}>
      <Label>Our loop, for every step</Label>
      <div style={{ display: 'flex', gap: 40, marginTop: -4 }}>
        {[
          'We set goals and limits',
          'The agent writes the code and runs it',
          'We approve anything risky',
          'The result must pass a check set in advance',
        ].map((text, i) => (
          <div key={text} style={{ flex: 1 }}>
            <FlowStep n={i + 1}>{text}</FlowStep>
          </div>
        ))}
      </div>
    </div>
    <p style={{ fontSize: 24, lineHeight: 1.45, color: ink.muted, margin: '26px 0 0' }}>
      Also used: Gemini for the first project plan, and a text-to-speech voice for this narration. Our commits
      name Claude as co-author.
    </p>
  </Frame>
);

/* ---------- takeaway ---------- */

const Takeaway: Page = () => (
  <div
    style={{
      ...pageBase,
      padding: '0 120px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}
  >
    <Label color="var(--osd-accent)">Takeaway</Label>
    <p
      style={{
        fontFamily: 'var(--osd-font-display)',
        fontSize: 64,
        fontWeight: 800,
        lineHeight: 1.18,
        letterSpacing: '-0.02em',
        margin: '28px 0 0',
        maxWidth: 1600,
      }}
    >
      A layer between the program and the GPU turns closed driver state into state we own.
    </p>
    <div style={{ display: 'flex', gap: 56, marginTop: 64 }}>
      <Constraint label="Exact" text="Restored and moved runs match runs never stopped" />
      <Constraint label="Cheap" text="16 µs per waiting call, 2–4% on real work; not slower than the driver route" />
      <Constraint label="Worth it" text="When state is slow to rebuild: restore a detector, move a training run" />
    </div>
    <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--osd-accent)', marginTop: 80 }}>Thank you</div>
    <Footer />
  </div>
);

/* ---------- backup divider ---------- */

const Backup: Page = () => (
  <div
    style={{
      ...pageBase,
      padding: '0 120px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}
  >
    <Label color="var(--osd-accent)">Backup</Label>
    <h2
      style={{
        fontFamily: 'var(--osd-font-display)',
        fontSize: 88,
        fontWeight: 800,
        letterSpacing: '-0.02em',
        margin: '24px 0 0',
      }}
    >
      Detailed results
    </h2>
    <p style={{ fontSize: 34, lineHeight: 1.45, color: ink.soft, margin: '28px 0 0' }}>
      The eleven experiments with their charts, setup and caveats, for questions
    </p>
    <Footer />
  </div>
);

/* ---------- 21 references ---------- */

const RefItem = ({ n, children }: { n: number; children: ReactNode }) => (
  <div style={{ display: 'flex', gap: 20, marginBottom: 18, fontSize: 25, lineHeight: 1.42 }}>
    <div style={{ width: 48, flexShrink: 0, fontWeight: 750, color: 'var(--osd-accent)' }}>[{n}]</div>
    <div>{children}</div>
  </div>
);

const References: Page = () => (
  <Frame eyebrow="References" title="Sources">
    <RefItem n={1}>
      R. Stoyanov, V. Spišaková, J. Ramos, S. Gurfinkel, A. Vagin, A. Reber, W. Armour, R. Bruno.{' '}
      <i>CRIUgpu: Transparent Checkpointing of GPU-Accelerated Workloads.</i> arXiv:2502.16631, 2025.
    </RefItem>
    <RefItem n={2}>
      X. Wei, Z. Huang, T. Sun, Y. Hao, R. Chen, M. Han, J. Gu, H. Chen.{' '}
      <i>PhoenixOS: Concurrent OS-level GPU Checkpoint and Restore with Validated Speculation.</i> SOSP ’25.
      arXiv:2405.12079.
    </RefItem>
    <RefItem n={3}>
      NVIDIA. <i>cuda-checkpoint: CUDA checkpoint and restore utility.</i> github.com/NVIDIA/cuda-checkpoint
    </RefItem>
    <RefItem n={4}>
      A. Tošić. <i>Run-time application migration using checkpoint/restore in userspace.</i>{' '}
      arXiv:2307.12113, 2023.
    </RefItem>
    <RefItem n={5}>
      L. Deshpande, K. Liu. <i>Edge Computing Embedded Platform with Container Migration.</i> San José
      State University; NSF PAR 10092491.
    </RefItem>
    <RefItem n={6}>
      J. Duato, A. J. Peña, F. Silla, R. Mayo, E. S. Quintana-Ortí.{' '}
      <i>rCUDA: Reducing the number of GPU-based accelerators in high performance clusters.</i> HPCS 2010.
    </RefItem>
    <RefItem n={7}>
      N. Eiling, J. Baude, S. Lankes, A. Monti.{' '}
      <i>Cricket: A virtualization layer for distributed execution of CUDA applications with
      checkpoint/restart support.</i> Concurrency and Computation: Practice and Experience 34(14), 2022.
    </RefItem>
  </Frame>
);

export const meta: SlideMeta = {
  title: 'Lightweight GPU checkpoint and instant restore on Jetson',
  createdAt: '2026-12-11T08:03:21.728Z',
};

export const notes: (string | undefined)[] = [
  `Hello. In five minutes, we show how we save a running CUDA program on a Jetson and resume it later, even on another board, with no checkpoint support in the driver.`,
  `Why checkpoint a GPU program? Training Llama 3.1 was interrupted 419 times in 54 days. Edge boards run unattended, on power that can fail; our lab lost power mid-experiment. Work may need to move to another board. And what a board learned on its own cannot be downloaded again.`,
  `Existing tools need the driver. NVIDIA's cuda-checkpoint, which CRIUgpu builds on, runs on datacenter drivers; the Jetson driver has no checkpoint API, and its stock kernel has CRIU turned off.`,
  `Our key idea is API remoting. A small shim, loaded with LD_PRELOAD, replaces the CUDA runtime in the unchanged app and forwards every call to a proxy. Only the proxy opens the GPU. So CRIU can freeze the app like any process, and the proxy saves GPU memory itself, like a hypervisor's device model.`,
  `The catch: the app keeps raw GPU pointers, and CRIU restores them unchanged, so every buffer must come back at the same address, even on another board. The proxy reserves one fixed 16 GB range with CUDA's virtual memory API, and maps each buffer back at its old offset.`,
  `A checkpoint drains GPU work, saves buffers and kernels, and lets CRIU freeze the app; restore is the reverse. Just running CRIU on a Jetson took real work: a rebuilt kernel with five CRIU options and matching GPU modules, and CRIU built from source, because apt's version crashed on every restore.`,
  `The video starts with the page (28.0 s). Say each line at its time:
[0:00] YOLOv3 in darknet, unchanged, detecting objects on jetson-42.
[0:06.5] Checkpoint: 1.25 GB in 2.8 seconds, and the process is gone.
[0:13.0] Restore takes 1.4 seconds, and it carries on where it stopped: frame 56, then frame 60.
[0:21.5] Same process ID. The program never knew it was stopped.`,
  `The video starts with the page (28.4 s). Say each line at its time:
[0:00] Now we move it to the other board.
[0:03.5] Checkpoint on jetson-42, as before.
[0:08.0] The 1.9 GB snapshot crosses gigabit Ethernet in 17.5 seconds.
[0:15.2] Restore on jetson-43, and it keeps detecting, through its own camera.
[0:21.5] Same process ID, on another board. Downtime: 21.7 seconds.`,
  `Does it work? Restore is exact: all 20 restored training runs match a run never stopped, down to every loss value, and the detector finds the same 2,406 boxes, restored or moved. The limit is coverage: only 1 of 31 NVIDIA samples can be checkpointed today.`,
  `What does it cost? Saving 2 GB takes about 3 seconds; moving them, 24, mostly on the network. Each call that waits pays 16 microseconds: 2 to 4 percent on real work. And on an RTX 4090, we are not slower than the driver route: 2.3 against 2.9 seconds.`,
  `When is it worth it? When state is slow to rebuild. A restored detector is back 3.5 times sooner than a fresh start, but moving it does not pay. Training does: a restore keeps all progress in 4.4 seconds; redoing it from darknet's backup takes 41.`,
  `How did we use AI? Claude Code, a coding agent, wrote the code with us, built the kernel, ran all 11 experiments over SSH, and drafted these slides and this script. We set the rules: other teams share these boards, so nothing was upgraded, and every reboot needed our OK. And we took nothing on trust: a restore passes only if it matches a run never stopped, and when Gemini's first plan guessed a paper and its timings, we left them out.`,
  `A layer between the program and the GPU turns closed driver state into state we own: exact, cheap per call, and worth it whenever state is slow to rebuild. Thank you.`,
  undefined,
  undefined,
  `Here is our goal, shown with a real run. A training program runs on jetson-42. We checkpoint it after iteration 240, copy the 19 MB snapshot over Ethernet, and restore it on jetson-43, whose next log line is iteration 260. Downtime: 1.25 seconds. The pass condition is strict: every loss value must equal a run that was never stopped. All 76 do, and so does the final weight checksum. Three constraints: the program is unchanged, we only add LD_PRELOAD; we use no driver support; and the CPU side is plain CRIU.`,
  `Where does this sit? CRIUgpu builds on NVIDIA's driver-level checkpoint: no cost per call, but it needs datacenter drivers. PhoenixOS intercepts CUDA calls like we do, on A800 servers. Cricket is the closest earlier design. We are the only one aimed at an edge board with no driver API. The CRIUgpu paper's main argument against interception is this quote: it costs something on every call. That is fair. On Jetson there is no other way in, so instead of arguing, we measured it, and ran the driver route next to ours.`,
  `Limits. We forward only part of CUDA, so cuDNN and PyTorch don't run yet. Big copies cross a socket at about 2 GB per second. And both boards need the same software and a free process ID. Next: device queries and header variables, which would unblock 16 more programs. And one idea straight from this course: our migration is stop-and-copy. Since the network dominates, the next step is pre-copy, like VM live migration: send the snapshot while the app still runs, and skip what the target already has.`,
  `Eleven experiments, each answering one question. Every number is the median of five runs, and the bars on the charts show the fastest and slowest run. They feed the talk's three questions: does it work (E1, E8 to E11), what does it cost (E2, E4 to E7), and when is it worth it (E3, E10, E11)? E8 to E11 came out of looking for holes in our own argument: a real power cut, code we did not write, a real detector, and real training. E7 ran on an x86 workstation with an RTX 4090, since the Jetson driver has no checkpoint API to compare with; everything else ran on the boards. Migration is measured over both 1 GbE and WiFi; we dropped USB, since it adds a medium but not an argument.`,
  `E1: all 20 restored runs are identical to a run that never stopped: every loss value and the final weight checksum, on both boards, in full and GPU-only mode, paused at five different points. All 77 memfill restores verified too, five training runs moved from jetson-42 to jetson-43 finished with the same losses, and three restores after a real power cut matched as well; more on that in two slides.
E2: cost grows linearly with GPU memory. 2 GB: dump 3.2 s, restore 1.5 s. CRIU's part stays at about 0.06 s, so the cost is moving GPU memory, about 650 MB/s on save. The edge-specific point is memory, not time: CPU and GPU share 7.6 GB, so the GPU state and its copy on the way to disk compete for the same RAM. A 3 GB dump already peaks at 6 GB, so in practice the ceiling is about 40 percent of the board's memory. That is also why restore bends up at 3 GB, with one slow run: the snapshot no longer fits in the page cache. We stopped at 3 GB because these boards are shared.`,
  `E4: with the page cache dropped, dumping 2 GB to RAM takes 1.5 s against 3.1 s to NVMe. Restore is closer, 2.0 against 2.6 s, so the copy into GPU memory sets its pace. Compression does not pay: GPU buffers and float weights barely compress, and zstd on 2 GB takes longer than writing it.
E5: we measured both links between the boards: wired 1 GbE, about 108 MB/s through ssh, and the lab's 5 GHz WiFi, 7 to 13 MB/s. Over 1 GbE, 512 MB moves in 6.9 s and 2 GB in 24 s, 19 of them on the wire: 77 percent. Over WiFi the same 2 GB takes just over three minutes, 97 percent on the wire, and shared WiFi is unpredictable: 160 to 289 s, the wide bar. On one board it costs 5 s. So the network, not the GPU, sets the downtime. Our training run, 19 MB of state, moves in 1.3 s over 1 GbE. Before the cable was in, we estimated 24 s for 2 GB on 1 GbE as dump plus size over link speed plus restore; the measurement matched. For scale, PhoenixOS needs at least 9.8 s to copy Llama2-13B state even over 100 Gbps RDMA.
Two lessons from running it: CRIU refuses to restore when the boards' glibc differ by one patch release, so the app now ships its own sysroot; and rsync's delta transfer made repeated runs look ten times faster until we cleared the target before each run.`,
  `E3: for a fresh run, starting from scratch is faster than restoring, 0.16 s against 0.26 s, because CUDA starts in about 0.1 s on Orin. But starting over also redoes every step already trained. One step takes 4 ms here, so after 25 steps, a tenth of a second of training, restoring wins, and the gap grows with every step. The price is the checkpoint itself: about 0.7 s for this 139 MB run, so checkpointing every 5 minutes costs 0.2 percent of training time.
E8 is the fault-tolerance case, and it happened by accident: the lab lost power during our experiments. A snapshot of this training run was on the NVMe from 17:03. After the boards came back we restored it three times; each run picked up at step 1300 and matched an unbroken run through step 5000. Nothing but the files on disk had to survive.
E7 compares us with the driver-level route CRIUgpu builds on, NVIDIA's cuda-checkpoint plus CRIU. That needs the desktop driver, so we ran both on an x86 workstation with an RTX 4090, same program, 2 GB of GPU memory. Ours dumps in 2.3 s against 2.9 s, and restores in 0.6 s against 1.2 s. Why ours is not slower: cuda-checkpoint first copies all GPU memory into the app's own memory, then CRIU writes the whole process, including about 0.4 GB of CUDA's internal state; we write GPU memory once and build a new context on restore. At 64 MB the gap is a fixed cost: 0.16 against 0.66 s to dump. What the driver route buys is generality: it handles any CUDA program, cuDNN and PyTorch included, and adds nothing to each call. We also ran CRIU's own CUDA plugin, the way CRIUgpu uses it: the same mechanism called from inside CRIU, and within 0.05 s of the manual route at 2 GB, 3.0 s to dump and 1.3 s to restore. So the honest summary is: same speed class, narrower coverage, and on Jetson it is the only option. One caveat: the workstation's GPU was running another project's jobs, about 45 percent busy for both runs, so absolute times are a little pessimistic for both.`,
  `E6 asks what interception costs. Per call: a call that waits for the proxy, like synchronize or a copy back to the host, pays one socket round trip, about 16 microseconds. One-way calls like kernel launches cost 1 to 4 microseconds more, because the shim does not wait. Large copies are the weak spot: 64 MB goes 2.6 to 3.6 times slower, about 2 GB/s through the socket. In a real training step this mostly disappears: plus 2 percent at 256 hidden units, noise from 1024 up, on both boards. That is the per-call cost CRIUgpu warns about: real, and worst for programs that make many small calls or move a lot of data.
E9 tests the claim that programs need no changes, on 31 NVIDIA CUDA samples we did not write. The honest answer: today only one of them, vectorAdd, can be checkpointed. Fourteen compute the right answer, but call something the shim does not forward, so the real CUDA runtime opens the GPU inside the app and CRIU can no longer save it. Thirteen stop at load on a __device__ variable, and twelve of those are hidden variables from CUDA's own C++ headers, not from the program. The useful part: device-property queries, used by 29 of the 31, and those hidden variables are the only blockers in 16 more. That is a short, concrete list of what to support next.`,
  `E10 answers the obvious question: does this work on a real edge workload, not just our own programs? Today's edge YOLO usually runs on PyTorch, which calls hundreds of CUDA, cuDNN and cuBLAS functions; that is future work. darknet is the original YOLO, plain CUDA plus cuBLAS, so forwarding three cuBLAS calls was enough, without touching its source. Left panel: every run, native, under the shim, restored, or moved to the other board halfway, finds exactly the same 2,406 boxes on 100 images. The app holds no GPU device files. The shim adds 3.7 percent per image, 7.4 for the small model, because each image crosses the socket. Right panel: unlike the small MLP in E3, here restoring clearly beats starting over. A fresh start needs 5.2 s to load weights and build the network; a restore needs 1.35 s, so it detects again about 3.5 times sooner. One of 13 restores took 16 s and we do not know why yet; we report it rather than hide it. Moving over 1 GbE takes about 24 s, 18 of them on the wire, and all five moved runs found the same boxes. That is longer than starting over on the target, even counting the 50 images it would redo, about 11 s. The small model, 480 MB, moves in 6.3 s. Moving it also exposed a race in our own proxy: it told the app to pause before closing its socket, so the app could reconnect in between and die when the proxy exited. One of the eight moves before the fix failed that way; the proxy now closes the socket first, and the small model's five moves after the fix all passed. So for a detector, the value is fast restart on the same board; moving pays off when the state cannot be rebuilt, like training, or when the target has no copy of the model.`,
  `E10 showed that moving a detector does not pay: the target can just start it again. Training is different, because stopping it loses progress. E11 fine-tunes YOLOv3-tiny on coco128 with darknet, the way darknet's own instructions do it: from the pretrained backbone, with the detection head trained from scratch, 16 pictures per iteration, 300 iterations, about 3.5 minutes. We pause it in iteration 156 and either restore it on the same board or move it to jetson-43, five times each, and let it finish. darknet training is not deterministic, it seeds from the clock and loads pictures with 64 threads, so two runs never match bit for bit; we compare against the spread of 20 runs that were never stopped. Left: the stopped runs carry on where they paused, with no jump in loss. Over the last 50 iterations, the test we fixed in advance, moved runs are 0.26 higher, p = 0.18, and same-board restores 0.05 lower, p = 0.79: no difference we can detect. To be upfront about one scare: looking afterwards at shorter windows, iterations 201 to 250 of the first five restores looked higher, p = 0.003. We re-ran it with only that window fixed in advance, and it did not repeat: p = 0.41. Right: restoring on the same board costs 4.4 s and moving 21 s, and both keep everything, including the optimizer's momentum, which darknet's own backup file does not store. Restarting from that backup would redo 55 iterations, about 41 s; from scratch, 110 s. Restoring wins once 2 iterations have passed since the last backup, moving once 26 have; darknet saves one every 100. Under the shim each iteration is 2.2 percent slower.`,
  `This is where much of the effort went: a custom kernel with CRIU options, rebuilt NVIDIA modules, installed next to the stock kernel so the board is never at risk. Then the rseq problem: glibc 2.35 registers an rseq area per thread and apt's CRIU 3.16 cannot restore it, so restored programs crashed. CRIU 4.3.1 built from source fixed it, installed next to the apt version.`,
];

export default [
  Cover,
  Why,
  Gap,
  Architecture,
  SameAddress,
  Flow,
  DemoRestore,
  DemoMigrate,
  QWork,
  QCost,
  QWorth,
  UsingAI,
  Takeaway,
  References,
  Backup,
  Goal,
  Related,
  Limits,
  Experiments,
  ResultsExact,
  ResultsTime,
  ResultsWorth,
  ResultsCost,
  ResultsYolo,
  ResultsFinetune,
  Engineering,
] satisfies Page[];
