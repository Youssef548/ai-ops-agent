import pino from 'pino';
import { config } from './config.js';

// Always stderr (fd 2): the MCP stdio server must never write to stdout.
const STDERR_FD = 2;

export const logger =
  config.nodeEnv === 'development'
    ? pino({
        level: config.logLevel,
        transport: {
          target: 'pino-pretty',
          options: { destination: STDERR_FD },
        },
      })
    : pino({ level: config.logLevel }, pino.destination(STDERR_FD));
