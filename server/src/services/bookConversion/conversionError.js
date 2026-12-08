/** Error for unusable input files. statusCode survives the worker-thread boundary. */
class ConversionError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ConversionError';
    this.statusCode = statusCode;
  }
}

module.exports = ConversionError;
