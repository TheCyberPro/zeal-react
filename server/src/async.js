// Express 4 does not catch errors thrown in async handlers. This passes them on to the error handler.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const isConstraint = (e) => /CONSTRAINT|UNIQUE/i.test(`${e?.code} ${e?.message}`);
