/**
 * Return the mime type for the given `str`.
 *
 * @param {String} str
 * @return {String}
 * @api private
 */

exports.type = (string_) => string_.split(/ *; */).shift();

/**
 * Property names that must never be set from values a remote server controls
 * (header parameters, Link relations), as they would alter the prototype
 * chain or shadow constructors of the receiving object.
 */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

exports.isSafeKey = (key) => !UNSAFE_KEYS.has(key);

/**
 * Return header field parameters.
 *
 * @param {String} str
 * @return {Object}
 * @api private
 */

exports.params = (value) => {
  const object = {};
  for (const string_ of value.split(/ *; */)) {
    // Split at the first "=" only, as a value such as a multipart boundary
    // may contain more.
    const [key, ...rest] = string_.split(/ *= */);
    const value = rest.join('=');

    if (key && value && exports.isSafeKey(key)) object[key] = value;
  }

  return object;
};

// Split a Link header on `delimiter`, ignoring delimiters inside the
// angle brackets around a URI and inside quoted parameter values. Both
// may contain commas and semicolons, for example
// <https://example.com/items?ids=1,2>; title="Page 1, of 2"; rel="next"
const splitLinkHeader = (value, delimiter) => {
  const parts = [];
  let current = '';
  let inQuotes = false;
  let inAngleBrackets = false;
  let escaped = false;

  for (const character of value) {
    if (escaped) {
      escaped = false;
    } else if (inQuotes && character === '\\') {
      escaped = true;
    } else if (character === '"' && !inAngleBrackets) {
      inQuotes = !inQuotes;
    } else if (!inQuotes && character === '<') {
      inAngleBrackets = true;
    } else if (!inQuotes && character === '>') {
      inAngleBrackets = false;
    } else if (character === delimiter && !inQuotes && !inAngleBrackets) {
      parts.push(current);
      current = '';
      continue;
    }

    current += character;
  }

  parts.push(current);
  return parts;
};

/**
 * Parse Link header fields.
 *
 * @param {String} str
 * @return {Object}
 * @api private
 */

exports.parseLinks = (value) => {
  const object = {};
  for (const string_ of splitLinkHeader(value, ',')) {
    const parts = splitLinkHeader(string_, ';');
    const urlPart = parts[0].trim();
    if (!urlPart.startsWith('<') || !urlPart.endsWith('>')) continue;
    const url = urlPart.slice(1, -1);
    for (const part of parts.slice(1)) {
      const equalsIndex = part.indexOf('=');
      if (equalsIndex === -1) continue;
      const key = part.slice(0, equalsIndex).trim();
      const keyValue = part.slice(equalsIndex + 1).trim();
      if (key.toLowerCase() === 'rel' && keyValue) {
        // A rel value may list several space-separated relation types.
        for (const relationship of keyValue.replace(/^"|"$/g, '').split(/ +/)) {
          if (relationship && exports.isSafeKey(relationship))
            object[relationship] = url;
        }

        break;
      }
    }
  }

  return object;
};

/**
 * Strip content related fields from `header`.
 *
 * @param {Object} header
 * @return {Object} header
 * @api private
 */

exports.cleanHeader = (header, changesOrigin) => {
  delete header['content-type'];
  delete header['content-length'];
  delete header['transfer-encoding'];
  delete header.host;
  // secuirty
  if (changesOrigin) {
    delete header.authorization;
    delete header.cookie;
  }

  return header;
};

exports.normalizeHostname = (hostname) => {
  const [, normalized] = hostname.match(/^\[([^\]]+)]$/) || [];
  return normalized || hostname;
};

/**
 * Check if `obj` is an object.
 *
 * @param {Object} object
 * @return {Boolean}
 * @api private
 */
exports.isObject = (object) => {
  return object !== null && typeof object === 'object';
};

/**
 * Object.hasOwn fallback/polyfill.
 *
 * @type {(object: object, property: string) => boolean} object
 * @api private
 */
exports.hasOwn =
  Object.hasOwn ||
  function (object, property) {
    if (object === null || object === undefined) {
      throw new TypeError('Cannot convert undefined or null to object');
    }

    return Object.prototype.hasOwnProperty.call(Object(object), property);
  };

exports.mixin = (target, source) => {
  for (const key in source) {
    if (exports.hasOwn(source, key)) {
      target[key] = source[key];
    }
  }
};

/**
 * Check if the response is compressed using Gzip or Deflate.
 * @param {Object} res
 * @return {Boolean}
 */

exports.isGzipOrDeflateEncoding = (res) => {
  // content-coding tokens are case-insensitive (RFC 9110 Section 8.4.1)
  return /^\s*(?:deflate|gzip)\s*$/i.test(res.headers['content-encoding']);
};

/**
 * Check if the response is compressed using Brotli.
 * @param {Object} res
 * @return {Boolean}
 */

exports.isBrotliEncoding = (res) => {
  return /^\s*br\s*$/i.test(res.headers['content-encoding']);
};
