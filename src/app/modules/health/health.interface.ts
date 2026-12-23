export interface IHealthStatus {
  status: 'UP' | 'DEGRADED';
  uptime: number;
  timestamp: string;
  environment: string;
  database?: 'CONNECTED' | 'DISCONNECTED';
}
