const winston = require('winston');
const path = require('path');
const { LOG } = require('../utils/constants');

const isProd = process.env.NODE_ENV === 'production';

const structuredFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format((info) => {
    if (info.password) info.password = '[REDACTED]';
    if (info.token) info.token = '[REDACTED]';
    if (info.otp) info.otp = '[REDACTED]';
    return info;
  })(),
  winston.format.json()
);

const devFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const { service, ...rest } = meta;
    const metaStr = Object.keys(rest).length > 0 ? ` ${JSON.stringify(rest)}` : '';
    return `${timestamp} ${level}: ${message}${metaStr}`;
  })
);

const logger = winston.createLogger({
  level: isProd ? 'info' : 'debug',
  format: structuredFormat,
  defaultMeta: { service: LOG.SERVICE_NAME },
  transports: [
    new winston.transports.Console({
      format: isProd ? structuredFormat : devFormat,
    }),
  ],
});

if (isProd) {
  logger.add(new winston.transports.File({
    filename: path.join(LOG.DIR, 'error.log'),
    level: 'error',
    maxsize: LOG.ERROR_MAX_SIZE,
    maxFiles: LOG.ERROR_MAX_FILES,
    tailable: true,
  }));

  logger.add(new winston.transports.File({
    filename: path.join(LOG.DIR, 'combined.log'),
    maxsize: LOG.COMBINED_MAX_SIZE,
    maxFiles: LOG.COMBINED_MAX_FILES,
    tailable: true,
  }));

  logger.add(new winston.transports.File({
    filename: path.join(LOG.DIR, 'access.log'),
    level: 'http',
    maxsize: LOG.ACCESS_MAX_SIZE,
    maxFiles: LOG.ACCESS_MAX_FILES,
    tailable: true,
  }));
}

winston.addColors({ http: 'magenta' });

module.exports = logger;
