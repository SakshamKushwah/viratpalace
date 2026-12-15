function stripForbiddenKeys(target) {
  if (!target || typeof target !== 'object') return target;
  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i += 1) {
      target[i] = stripForbiddenKeys(target[i]);
    }
    return target;
  }

  for (const key of Object.keys(target)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
    } else {
      target[key] = stripForbiddenKeys(target[key]);
    }
  }
  return target;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body) stripForbiddenKeys(req.body);
  if (req.query) stripForbiddenKeys(req.query);
  if (req.params) stripForbiddenKeys(req.params);
  next();
}
