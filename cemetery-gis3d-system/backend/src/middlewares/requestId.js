const crypto = require('crypto');

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Gắn mã định danh duy nhất (Correlation ID) cho mỗi HTTP request.
 * Chỉ chấp nhận X-Request-Id hợp lệ ([A-Za-z0-9._-], tối đa 64 ký tự) để chống Header/Log Injection.
 */
const requestIdMiddleware = (req, res, next) => {
  const incomingId = typeof req.headers['x-request-id'] === 'string'
    ? req.headers['x-request-id'].trim()
    : '';
  const requestId = SAFE_REQUEST_ID_RE.test(incomingId) ? incomingId : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

module.exports = requestIdMiddleware;
