import { type DesignSystem, type Page, type SlideMeta, useSlidePageNumber } from '@open-slide/core';
import type { CSSProperties, ReactNode } from 'react';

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
      <span>[ Team member names ]</span>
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
      <div style={{ width: 640, flexShrink: 0 }}>
        <div
          style={{
            fontSize: 220,
            fontWeight: 800,
            lineHeight: 0.95,
            letterSpacing: '-0.04em',
            color: 'var(--osd-accent)',
          }}
        >
          419
        </div>
        <p style={{ fontSize: 34, lineHeight: 1.45, margin: '28px 0 0' }}>
          unexpected interruptions over 54 days of training Llama 3.1 405B on 16,000 GPUs; 78% were
          hardware failures.
        </p>
        <p style={{ fontSize: 24, color: ink.muted, margin: '20px 0 0' }}>
          As reported in CRIUgpu <Ref n={1} />, §1
        </p>
      </div>
      <div style={{ flex: 1 }}>
        <blockquote
          style={{
            margin: 0,
            paddingLeft: 32,
            borderLeft: '6px solid var(--osd-accent)',
            fontSize: 36,
            lineHeight: 1.4,
          }}
        >
          Checkpoint/restore is “a fundamental capability for critical tasks such as fault tolerance,
          process migration, and fast startup.”
          <div style={{ fontSize: 24, color: ink.muted, marginTop: 16 }}>
            PhoenixOS, SOSP ’25 <Ref n={2} />
          </div>
        </blockquote>
        <div style={{ marginTop: 48 }}>
          <UseCase label="Fault tolerance" text="Resume after a crash, don’t start over" />
          <UseCase label="Migration" text="Move a running job to another machine" />
          <UseCase label="Fast startup" text="Restore a warm process, skip cold start" />
        </div>
      </div>
    </div>
    <Sources>[1] CRIUgpu, arXiv:2502.16631 (2025) · [2] PhoenixOS, SOSP ’25, arXiv:2405.12079</Sources>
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
      ours="8 GB memory shared by CPU and GPU, 1 GbE, NVMe or USB storage"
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

const Stage = ({ host, main, sub, accent }: { host: string; main: string; sub: string; accent?: boolean }) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '28px 32px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${accent ? 'var(--osd-accent)' : ink.rule}`,
      background: accent ? ink.accentSoft : ink.card,
    }}
  >
    <div style={{ fontFamily: mono, fontSize: 24, color: accent ? 'var(--osd-accent)' : ink.muted }}>{host}</div>
    <div style={{ fontSize: 36, fontWeight: 750, marginTop: 10 }}>{main}</div>
    <div style={{ fontSize: 28, color: ink.soft, marginTop: 8 }}>{sub}</div>
  </div>
);

const Constraint = ({ label, text }: { label: string; text: string }) => (
  <div style={{ flex: 1, borderTop: '4px solid var(--osd-accent)', paddingTop: 22 }}>
    <div style={{ fontSize: 32, fontWeight: 750 }}>{label}</div>
    <div style={{ fontSize: 28, lineHeight: 1.4, color: ink.soft, marginTop: 8 }}>{text}</div>
  </div>
);

const Goal: Page = () => (
  <Frame eyebrow="Goal" title="Stop on one board, resume on the other">
    <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
      <Stage host="jetson-42" main="Train: iter 1 … N" sub="checkpoint at iteration N" />
      <ArrowRight />
      <Stage host="snapshot folder" main="GPU + app state" sub="USB drive or 1 GbE" accent />
      <ArrowRight />
      <Stage host="jetson-43" main="Resume: iter N+1 …" sub="or back on jetson-42" />
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 52, fontSize: 34 }}>
      <span style={{ color: 'var(--osd-accent)', fontWeight: 800 }}>✓</span>
      <span>
        Pass condition: every loss value equals a run that was <b>never stopped</b>
      </span>
    </div>
    <div style={{ display: 'flex', gap: 56, marginTop: 72 }}>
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

const Flow: Page = () => (
  <Frame eyebrow="How it runs" title="Checkpoint, restore, migrate">
    <div style={{ display: 'flex', gap: 40 }}>
      <FlowColumn title="Checkpoint" cmd="gpuckpt dump DIR">
        <FlowStep n={1}>Proxy drains queued GPU work</FlowStep>
        <FlowStep n={2}>Shim disconnects: the app holds nothing outside itself</FlowStep>
        <FlowStep n={3}>Proxy saves buffers, allocation log and kernels to gpu.img</FlowStep>
        <FlowStep n={4}>criu dump freezes the app into image files</FlowStep>
      </FlowColumn>
      <FlowColumn title="Restore" cmd="gpuckpt restore DIR">
        <FlowStep n={1}>New proxy creates a fresh CUDA context</FlowStep>
        <FlowStep n={2}>Reserves the same range, maps each buffer back</FlowStep>
        <FlowStep n={3}>Copies the contents back, reloads the kernels</FlowStep>
        <FlowStep n={4}>criu restore; the app resumes at its next CUDA call</FlowStep>
      </FlowColumn>
      <FlowColumn title="Migrate" cmd="dump → copy → restore">
        <FlowStep n={1}>Checkpoint on jetson-42</FlowStep>
        <FlowStep n={2}>Move the snapshot folder: USB drive or 1 GbE (rsync)</FlowStep>
        <FlowStep n={3}>Restore on jetson-43</FlowStep>
        <FlowStep n={4}>Both boards need the same JetPack, build and paths</FlowStep>
      </FlowColumn>
    </div>
  </Frame>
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
  <Frame eyebrow="Engineering" title="Making CRIU run on a Jetson">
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
          Fix: CRIU ≥ 3.17, built from source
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
  <Frame eyebrow="Related work" title="Where this project sits">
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
      cost="To be measured (E6)"
      highlight
    />
    <div style={{ borderTop: `1px solid ${ink.rule}` }} />
    <p style={{ fontSize: 28, lineHeight: 1.45, margin: '36px 0 0' }}>
      Closest prior design: Cricket <Ref n={7} /> runs CUDA calls in a separate process over RPC, with
      checkpoint/restart.
    </p>
    <p style={{ fontSize: 28, lineHeight: 1.45, margin: '14px 0 0' }}>
      Course link: HAMi (last year) shares one GPU between apps; this project saves and moves one app’s
      GPU state.
    </p>
    <Sources>[1] CRIUgpu · [2] PhoenixOS · [7] Cricket</Sources>
  </Frame>
);

/* ---------- 10 the critique ---------- */

const Answer = ({ label, text }: { label: string; text: ReactNode }) => (
  <div style={{ padding: '18px 0', borderTop: `1px solid ${ink.rule}` }}>
    <div style={{ fontSize: 30, fontWeight: 800 }}>{label}</div>
    <div style={{ fontSize: 28, lineHeight: 1.4, color: ink.soft, marginTop: 6 }}>{text}</div>
  </div>
);

const Critique: Page = () => (
  <Frame eyebrow="Related work" title="The case against interception, and our answer">
    <div style={{ display: 'flex', gap: 96 }}>
      <div style={{ width: 800, flexShrink: 0 }}>
        <blockquote
          style={{
            margin: 0,
            paddingLeft: 36,
            borderLeft: `6px solid ${ink.gap}`,
            fontSize: 40,
            lineHeight: 1.38,
          }}
        >
          “this interception mechanism is in the critical path of GPU-accelerated operations and
          inherently introduces steady-state performance overhead with each API call.”
        </blockquote>
        <div style={{ fontSize: 24, color: ink.muted, margin: '20px 0 0 42px' }}>
          CRIUgpu <Ref n={1} />, §1
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <Answer
          label="No driver path on Jetson"
          text={
            <>
              Interception is the only way in; PhoenixOS <Ref n={2} /> intercepts too.
            </>
          }
        />
        <Answer label="Measure, don’t assume" text="E6: shim on vs. off. E7: ours vs. cuda-checkpoint." />
        <Answer label="Small API surface" text="Memory, copies, kernel launches and sync only." />
        <Answer
          label="Containers don’t avoid it"
          text="A GPU container gets the device files passed in, so CRIU refuses it too."
        />
      </div>
    </div>
    <Sources>[1] CRIUgpu, arXiv:2502.16631 · [2] PhoenixOS, SOSP ’25</Sources>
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
      padding: '15px 0',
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
  <Frame eyebrow="Evaluation plan" title="Seven experiments, one question each">
    <div style={{ ...expGrid, paddingBottom: 12 }}>
      <Label>#</Label>
      <Label>Experiment</Label>
      <Label>Varies → measures</Label>
      <Label>Question</Label>
    </div>
    <ExpRow id="E1" name="Correctness" how="checkpoint point → loss vs. uninterrupted run" question="Is restore exact?" />
    <ExpRow id="E2" name="Size sweep" how="GPU memory 64 MB–4 GB → dump/restore time, size" question="How does cost grow?" />
    <ExpRow id="E3" name="Cold start" how="from scratch vs. restore → time to first iteration" question="Faster than starting over?" />
    <ExpRow id="E4" name="Storage" how="RAM disk / NVMe / USB 3, zstd → write/read time" question="Where is the I/O bottleneck?" />
    <ExpRow id="E5" name="Migration" how="local / USB / 1 GbE → dump + transfer + restore" question="What does moving cost?" />
    <ExpRow id="E6" name="Overhead" how="shim on vs. off → time per iteration" question="What does interception cost?" />
    <ExpRow id="E7" name="Baseline" how="ours vs. cuda-checkpoint + CRIU, RTX 3050" question="How close to driver support?" />
    <div style={{ borderTop: `1px solid ${ink.rule}` }} />
    <p style={{ fontSize: 26, color: ink.muted, margin: '28px 0 0' }}>
      Median of ≥ 5 runs · workloads: MLP training in raw CUDA, memfill (pseudo-random buffers) ·
      jetson-42 / jetson-43; laptop for E7
    </p>
  </Frame>
);

/* ---------- 12–14 results (placeholders) ---------- */

const ResultSlot = ({
  tag,
  title,
  chart,
  look,
  note,
}: {
  tag: string;
  title: string;
  chart: string;
  look: string;
  note?: ReactNode;
}) => (
  <div
    style={{
      flex: 1,
      height: 640,
      boxSizing: 'border-box',
      padding: '28px 32px',
      display: 'flex',
      flexDirection: 'column',
      borderRadius: 'var(--osd-radius)',
      border: `2px dashed ${ink.rule}`,
      background: ink.card,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
      <span style={{ fontFamily: mono, fontSize: 26, fontWeight: 800, color: 'var(--osd-accent)' }}>{tag}</span>
      <span style={{ fontSize: 32, fontWeight: 800 }}>{title}</span>
    </div>
    <div
      style={{
        flex: 1,
        margin: '22px 0',
        borderRadius: 8,
        background: ink.panel,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: mono,
        fontSize: 24,
        letterSpacing: '0.16em',
        color: ink.muted,
      }}
    >
      RESULT PENDING
    </div>
    <div style={{ fontSize: 26, lineHeight: 1.4, color: ink.soft }}>
      <b style={{ color: 'var(--osd-text)' }}>Chart:</b> {chart}
    </div>
    <div style={{ fontSize: 26, lineHeight: 1.4, color: ink.soft, marginTop: 8 }}>
      <b style={{ color: 'var(--osd-text)' }}>Look for:</b> {look}
    </div>
    {note ? <div style={{ fontSize: 22, lineHeight: 1.4, color: ink.muted, marginTop: 12 }}>{note}</div> : null}
  </div>
);

const ResultsExact: Page = () => (
  <Frame eyebrow="Results · 1 of 3" title="Is restore exact, and what does it cost?">
    <div style={{ display: 'flex', gap: 48 }}>
      <ResultSlot
        tag="E1"
        title="Correctness"
        chart="loss per iteration, restored run drawn over an uninterrupted run (jetson-42, jetson-43)"
        look="the curves overlap exactly; final checksum equal"
      />
      <ResultSlot
        tag="E2"
        title="Cost vs. GPU state size"
        chart="dump and restore time (s) vs. GPU memory, 64 MB – 4 GB"
        look="linear growth; the slope is the effective copy bandwidth"
      />
    </div>
  </Frame>
);

const ResultsTime: Page = () => (
  <Frame eyebrow="Results · 2 of 3" title="Where does the time go on the edge?">
    <div style={{ display: 'flex', gap: 48 }}>
      <ResultSlot
        tag="E4"
        title="Storage medium"
        chart="write and read time: RAM disk, NVMe, USB 3; zstd on and off"
        look="which medium bounds checkpoint time on the board"
      />
      <ResultSlot
        tag="E5"
        title="Migration downtime"
        chart="downtime per method, stacked: dump · transfer · restore"
        look="the transfer share as GPU state grows"
        note={
          <>
            Datacenter reference: even over 100 Gbps RDMA, copying Llama2-13B training state takes at
            least 9.8 s <Ref n={2} />
          </>
        }
      />
    </div>
  </Frame>
);

const ResultsWorth: Page = () => (
  <Frame eyebrow="Results · 3 of 3" title="Is it worth it?">
    <div style={{ display: 'flex', gap: 40 }}>
      <ResultSlot
        tag="E3"
        title="Cold start vs. restore"
        chart="time to the first useful iteration"
        look="where restore beats starting over"
      />
      <ResultSlot
        tag="E6"
        title="Shim overhead"
        chart="time per iteration, shim vs. native, 3 MLP widths"
        look="the per-call cost CRIUgpu warns about"
      />
      <ResultSlot
        tag="E7"
        title="vs. driver-level"
        chart="dump and restore: ours vs. cuda-checkpoint + CRIU"
        look="the gap to driver support (laptop RTX 3050)"
      />
    </div>
  </Frame>
);

/* ---------- 15 limits ---------- */

const Limits: Page = () => (
  <Frame eyebrow="Scope" title="What it does not do (yet)">
    <ul style={{ margin: 0, paddingLeft: 40, listStyle: 'disc', fontSize: 34, lineHeight: 1.55 }}>
      <li style={{ marginBottom: 22 }}>
        Forwarded: memory allocation, copies, memset, kernel launches, sync; default stream only
      </li>
      <li style={{ marginBottom: 22 }}>
        Not yet: streams and events, <Code>__device__</Code> globals, cuBLAS, cuDNN, PyTorch
      </li>
      <li style={{ marginBottom: 22 }}>A checkpoint takes effect at the app’s next CUDA call that waits for a reply</li>
      <li style={{ marginBottom: 22 }}>Migration needs the same board model, JetPack, build and file paths</li>
      <li>CRIU restores the original PID, so that PID must be free on the target board</li>
    </ul>
    <p style={{ fontSize: 26, lineHeight: 1.45, color: ink.muted, margin: '48px 0 0' }}>
      Driver-level checkpointing has the same hardware rule: restore needs “the same GPU type and order”{' '}
      <Ref n={1} />
    </p>
    <Sources>[1] CRIUgpu, arXiv:2502.16631, §4.4</Sources>
  </Frame>
);

/* ---------- 16 status ---------- */

const StatusCard = ({ title, tone, children }: { title: string; tone: 'done' | 'doing' | 'next'; children: ReactNode }) => (
  <div
    style={{
      flex: 1,
      boxSizing: 'border-box',
      padding: '28px 32px 32px',
      borderRadius: 'var(--osd-radius)',
      border: `2px solid ${tone === 'done' ? 'var(--osd-accent)' : tone === 'doing' ? ink.gap : ink.rule}`,
      background: tone === 'done' ? ink.accentSoft : tone === 'doing' ? ink.gapSoft : ink.card,
    }}
  >
    <Label color={tone === 'done' ? 'var(--osd-accent)' : tone === 'doing' ? ink.gap : ink.muted}>{title}</Label>
    <ul style={{ margin: '14px 0 0', paddingLeft: 28, listStyle: 'disc', fontSize: 28, lineHeight: 1.4 }}>{children}</ul>
  </div>
);

const Status: Page = () => (
  <Frame eyebrow="Status" title="Where we are, and what comes next">
    <div style={{ display: 'flex', gap: 40 }}>
      <StatusCard title="Done" tone="done">
        <li style={{ marginBottom: 14 }}>Shim, proxy, gpuckpt controller, workloads, bench script</li>
        <li style={{ marginBottom: 14 }}>GPU-only checkpoint/restore on laptop and jetson-42</li>
        <li>CRIU kernel built and booted on jetson-42</li>
      </StatusCard>
      <StatusCard title="In progress" tone="doing">
        <li style={{ marginBottom: 14 }}>Full restore with CRIU: build CRIU{' '}≥{' '}3.17</li>
        <li>jetson-43: same kernel, CRIU and build</li>
      </StatusCard>
      <StatusCard title="Next" tone="next">
        <li style={{ marginBottom: 14 }}>Migration jetson-42 → jetson-43</li>
        <li style={{ marginBottom: 14 }}>E1–E6 on the boards; E7 on the laptop</li>
        <li>Charts and a backup demo video</li>
      </StatusCard>
    </div>
    <div style={{ marginTop: 52 }}>
      <Label>Future work</Label>
      <p style={{ fontSize: 28, lineHeight: 1.5, margin: '12px 0 0' }}>
        Keep a warm proxy on the target, as PhoenixOS pre-creates GPU contexts <Ref n={2} /> · stream the
        snapshot during the dump · compression, listed as future work by CRIUgpu <Ref n={1} /> · app
        containers with no GPU devices mounted
      </p>
    </div>
    <Sources>[1] CRIUgpu, §5.2 and §7 · [2] PhoenixOS, §6</Sources>
  </Frame>
);

/* ---------- 17 takeaway ---------- */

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
        fontSize: 72,
        fontWeight: 800,
        lineHeight: 1.18,
        letterSpacing: '-0.02em',
        margin: '28px 0 0',
        maxWidth: 1600,
      }}
    >
      A layer between the program and the GPU turns closed driver state into state we own.
    </p>
    <p style={{ fontSize: 38, lineHeight: 1.45, color: ink.soft, margin: '36px 0 0', maxWidth: 1500 }}>
      That is what lets us save it and move it, on a board whose driver has no checkpoint support.
    </p>
    <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--osd-accent)', marginTop: 88 }}>Questions?</div>
    <Footer />
  </div>
);

/* ---------- 18 references ---------- */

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
  `Introduce the team. One sentence: we save a running CUDA program on a Jetson and resume it later, on the same board or the other one. Our boards are Jetson Orin Nano Super, not the original 2019 Nano.`,
  `Why anyone checkpoints GPU programs. Big training runs get interrupted constantly: 419 times in 54 days, mostly hardware. PhoenixOS names the three uses we care about: fault tolerance, migration, fast startup.`,
  `The tools that exist need driver support. NVIDIA's cuda-checkpoint needs the desktop/server driver; the Jetson driver has no cuCheckpoint functions (we checked both boards). The stock Jetson kernel also has CRIU support off. Edge migration papers only move CPU containers.`,
  `Our goal and the demo: stop training at iteration N on jetson-42, resume at N+1 on jetson-43, and every loss value matches a run that was never stopped. No change to the program, no driver support.`,
  `The core idea is virtualization by API remoting. The shim replaces the CUDA runtime inside the app and forwards every call to a proxy. Only the proxy touches the GPU, so the app becomes a plain process CRIU can freeze, and the proxy saves GPU memory itself.`,
  `The hard part: the app stores raw GPU pointers, and CRIU restores them unchanged. So the proxy reserves one fixed 16 GB range with the CUDA VMM API and places every buffer in it; a new proxy reserves the same range on restore. cuda-checkpoint does the same thing inside the driver.`,
  `Walk through the three columns quickly. Point out step 2 of checkpoint: the shim closes its socket so the app holds nothing that points outside itself.`,
  `This is where much of the effort went: a custom kernel with CRIU options, rebuilt NVIDIA modules, installed next to the stock kernel so the board is never at risk. Mention the rseq problem we found and its fix.`,
  `Position against the papers. CRIUgpu relies on the driver; PhoenixOS intercepts CUDA calls like we do; Cricket is the closest earlier design. We are the only one of these targeting an edge board with no driver checkpoint API.`,
  `CRIUgpu argues that interception costs something on every call. That is fair, so we measure it instead of assuming it (E6 and E7). On Jetson there is no driver-level alternative.`,
  `Seven experiments, each answering one question. Every number is the median of at least five runs.`,
  `[Fill in once E1 and E2 are measured on the boards.]`,
  `[Fill in once E4 and E5 are measured. Expect the transfer to dominate migration time for large GPU state.]`,
  `[Fill in once E3, E6 and E7 are measured.]`,
  `Be upfront about scope: a subset of CUDA, and migration needs identical boards and software.`,
  `Status: what works today, what is in progress, and future work borrowed from the papers.`,
  `Close on the virtualization point: owning the interface means owning the state.`,
];

export default [
  Cover,
  Why,
  Gap,
  Goal,
  Architecture,
  SameAddress,
  Flow,
  Engineering,
  Related,
  Critique,
  Experiments,
  ResultsExact,
  ResultsTime,
  ResultsWorth,
  Limits,
  Status,
  Takeaway,
  References,
] satisfies Page[];
