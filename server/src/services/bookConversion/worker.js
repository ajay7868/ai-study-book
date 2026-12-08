const { parentPort, workerData } = require('worker_threads');
const { convertBookFile } = require('./index');

convertBookFile(workerData)
  .then((result) => parentPort.postMessage({ ok: true, result }))
  .catch((err) => {
    parentPort.postMessage({
      ok: false,
      error: {
        message: err?.statusCode ? err.message : `Book conversion failed: ${err?.message || err}`,
        statusCode: err?.statusCode || 400,
      },
    });
  });
