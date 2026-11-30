import type { ResourceRef } from './tree-types.ts';

// ---------------------------------------------------------------------------
// Interactive Container Terminal (K8s Exec WebSocket + xterm.js)
// ---------------------------------------------------------------------------

export type TerminalSessionStatus = 'connecting' | 'connected' | 'closed' | 'error';

export interface TerminalStartRequest {
  context: string;
  namespace: string;
  podName: string;
  podUid: string;
  container: string;
  command?: string[];
  cols?: number;
  rows?: number;
}

export interface TerminalSessionDto {
  sessionId: string;
  context: string;
  namespace: string;
  podName: string;
  podUid: string;
  container: string;
  command: string[];
  cols: number;
  rows: number;
  status: TerminalSessionStatus;
  seq: number;
  startedAt: number;
  exitCode?: number;
  error?: string;
}

export interface TerminalReattachDto {
  session: TerminalSessionDto;
  snapshot: string;
  seq: number;
  truncated: boolean;
}

export interface TerminalInputRequest {
  sessionId: string;
  data: string;
}

export interface TerminalResizeRequest {
  sessionId: string;
  cols: number;
  rows: number;
}

// ---------------------------------------------------------------------------
// Non-Interactive Exec (Fixed Argument Arrays Only)
// ---------------------------------------------------------------------------

export interface ExecRunRequest {
  context: string;
  namespace: string;
  podName: string;
  podUid: string;
  container: string;
  command: string[];
  timeoutMs?: number;
}

export interface ExecRunResult {
  context: string;
  namespace: string;
  podName: string;
  podUid: string;
  container: string;
  command: string[];
  stdout: string;
  stderr: string;
  exitCode: number;
  status: 'Success' | 'Failure';
  statusMessage?: string;
  truncatedStdout?: boolean;
  truncatedStderr?: boolean;
  durationMs: number;
}

// ---------------------------------------------------------------------------
// Loopback Port Forwarding (Pod / Service / Deployment)
// ---------------------------------------------------------------------------

export type PortForwardTargetKind = 'Pod' | 'Service' | 'Deployment';

export interface PortForwardDeclaredPort {
  port: number;
  targetPort?: number | string;
  protocol: string;
  name?: string;
  containerName?: string;
}

export interface PortForwardBackendPod {
  name: string;
  namespace: string;
  uid: string;
  status: string;
  ready: boolean;
  ports: PortForwardDeclaredPort[];
}

export interface PortForwardTargetInfo {
  context: string;
  targetKind: PortForwardTargetKind;
  name: string;
  namespace: string;
  uid?: string;
  declaredTcpPorts: PortForwardDeclaredPort[];
  defaultRemotePort?: number;
  requiresPodSelection: boolean;
  backendPods?: PortForwardBackendPod[];
  warning?: string;
}

export interface PortForwardStartRequest {
  context: string;
  resource: ResourceRef;
  remotePort: number;
  localPort?: number;
  backendPodName?: string;
  backendPodUid?: string;
}

export type PortForwardSessionStatus = 'active' | 'error' | 'stopped';

export interface PortForwardSessionDto {
  sessionId: string;
  context: string;
  targetKind: PortForwardTargetKind;
  targetName: string;
  namespace: string;
  targetUid?: string;
  podName: string;
  podUid: string;
  localHost: '127.0.0.1';
  localPort: number;
  remotePort: number;
  podRemotePort: number;
  url: string;
  status: PortForwardSessionStatus;
  activeConnections: number;
  totalConnections: number;
  bytesIn: number;
  bytesOut: number;
  startedAt: number;
  lastError?: string;
}

// ---------------------------------------------------------------------------
// Kubernetes Dashboard Loopback Proxy
// ---------------------------------------------------------------------------

export type DashboardSessionStatus = 'running' | 'stopped' | 'error';

export interface DashboardSessionDto {
  sessionId: string;
  context: string;
  serviceName: string;
  serviceNamespace: string;
  servicePort: number;
  serviceScheme: 'http' | 'https';
  localHost: '127.0.0.1';
  localPort: number;
  url: string;
  status: DashboardSessionStatus;
  startedAt: number;
  lastError?: string;
}

export interface DashboardStartResult {
  session: DashboardSessionDto;
  reused: boolean;
}
