var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports2, module2) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module2.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: /* @__PURE__ */ Symbol("kIsForOnEventAttribute"),
      kListener: /* @__PURE__ */ Symbol("kListener"),
      kStatusCode: /* @__PURE__ */ Symbol("status-code"),
      kWebSocket: /* @__PURE__ */ Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports2, module2) {
    "use strict";
    var { websocketMask, websocketUnmask } = require("http");
    var {
      types: { isAnyArrayBuffer }
    } = require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function concatSlow(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) {
        const buf = list[0];
        if (buf.length === buf.buffer.byteLength) return buf;
        const target2 = Buffer.allocUnsafeSlow(buf.length);
        target2.set(buf);
        return target2;
      }
      const target = Buffer.allocUnsafeSlow(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (isAnyArrayBuffer(data)) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module2.exports = {
      concat,
      concatSlow,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module2.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module2.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (false) {
      try {
        const bufferUtil = null;
        module2.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module2.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports2, module2) {
    "use strict";
    var kDone = /* @__PURE__ */ Symbol("kDone");
    var kRun = /* @__PURE__ */ Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module2.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports2, module2) {
    "use strict";
    var zlib = require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode, NOOP } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = /* @__PURE__ */ Symbol("permessage-deflate");
    var kTotalLength = /* @__PURE__ */ Symbol("total-length");
    var kCallback = /* @__PURE__ */ Symbol("callback");
    var kBuffers = /* @__PURE__ */ Symbol("buffers");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers2) {
        const opts = this._options;
        const accepted = offers2.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        if (response.length > 1) {
          throw new Error("Multiple extension negotiation responses");
        }
        const params = response[0];
        if (!params.client_no_context_takeover) {
          if (this._options.clientNoContextTakeover) {
            params.client_no_context_takeover = true;
          }
        } else if (this._options.clientNoContextTakeover === false) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) {
          throw new Error('Missing parameter "server_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) {
          throw new Error('Missing or invalid parameter "server_max_window_bits"');
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                if (!windowBitsRegex.test(value)) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = +value;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = +value;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          if (!this._inflate) {
            return;
          }
          const concat = fin ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module2.exports = PerMessageDeflate2;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this.removeListener("data", inflateOnData);
      this.removeListener("error", inflateOnError);
      this.on("error", NOOP);
      this.close();
      this[kPerMessageDeflate]._inflate = null;
      const err = new RangeError("Max payload size exceeded");
      err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      err[kStatusCode] = 1009;
      this[kCallback](err);
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports2, module2) {
    "use strict";
    var { isUtf8 } = require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module2.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module2.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (false) {
      try {
        const isValidUTF8 = null;
        module2.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports2, module2) {
    "use strict";
    var { Writable } = require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._headIndex = 0;
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
          cb();
          return;
        }
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        const head = this._buffers[this._headIndex];
        if (n === head.length) {
          this._headIndex++;
          if (!this._fin && !this._compressed && this._state === GET_DATA && head.length !== head.buffer.byteLength) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(head);
            return dst2;
          }
          return head;
        }
        if (n < head.length) {
          this._buffers[this._headIndex] = new FastBuffer(
            head.buffer,
            head.byteOffset + n,
            head.length - n
          );
          if (!this._fin && !this._compressed && this._state === GET_DATA) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(new Uint8Array(head.buffer, head.byteOffset, n));
            return dst2;
          }
          return new FastBuffer(head.buffer, head.byteOffset, n);
        }
        let dst;
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          dst = Buffer.allocUnsafeSlow(n);
        } else {
          dst = Buffer.allocUnsafe(n);
        }
        do {
          const buf = this._buffers[this._headIndex];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(buf, offset);
            this._headIndex++;
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[this._headIndex] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Flushes already consumed buffers.
       *
       * @private
       */
      flushConsumedBuffers() {
        if (this._headIndex === 0) return;
        this._buffers.splice(0, this._headIndex);
        this._headIndex = 0;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this.flushConsumedBuffers();
              this._loop = false;
              return;
          }
        } while (this._loop);
        this.flushConsumedBuffers();
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[this._headIndex];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[this._headIndex] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module2.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports2, module2) {
    "use strict";
    var { Duplex } = require("stream");
    var { randomFillSync } = require("crypto");
    var {
      types: { isUint8Array }
    } = require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = /* @__PURE__ */ Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset - 4] = mask[0];
        target[offset - 3] = mask[1];
        target[offset - 2] = mask[2];
        target[offset - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module2.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports2, module2) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = /* @__PURE__ */ Symbol("kCode");
    var kData = /* @__PURE__ */ Symbol("kData");
    var kError = /* @__PURE__ */ Symbol("kError");
    var kMessage = /* @__PURE__ */ Symbol("kMessage");
    var kReason = /* @__PURE__ */ Symbol("kReason");
    var kTarget = /* @__PURE__ */ Symbol("kTarget");
    var kType = /* @__PURE__ */ Symbol("kType");
    var kWasClean = /* @__PURE__ */ Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module2.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers2 = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start2 = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start2 === -1) start2 = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start2 !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start2 === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start2, end);
            if (code === 44) {
              push(offers2, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start2 = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start2 === -1) start2 = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start2 !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start2 === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start2, end), true);
            if (code === 44) {
              push(offers2, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start2 = end = -1;
          } else if (code === 61 && start2 !== -1 && end === -1) {
            paramName = header.slice(start2, i);
            start2 = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start2 === -1) start2 = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start2 === -1) start2 = i;
            } else if (code === 34 && start2 !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start2 === -1) start2 = i;
          } else if (start2 !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start2 === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start2, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers2, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start2 = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start2 === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token2 = header.slice(start2, end);
      if (extensionName === void 0) {
        push(offers2, token2, params);
      } else {
        if (paramName === void 0) {
          push(params, token2, true);
        } else if (mustUnescape) {
          push(params, paramName, token2.replace(/\\/g, ""));
        } else {
          push(params, paramName, token2);
        }
        push(offers2, extensionName, params);
      }
      return offers2;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module2.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var https = require("https");
    var http = require("http");
    var net = require("net");
    var querystring = require("querystring");
    var tls = require("tls");
    var { randomBytes: randomBytes2, createHash } = require("crypto");
    var { Duplex, Readable } = require("stream");
    var { URL } = require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = /* @__PURE__ */ Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver2 = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver2;
        this._sender = sender;
        this._socket = socket;
        receiver2[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver2.on("conclude", receiverOnConclude);
        receiver2.on("drain", receiverOnDrain);
        receiver2.on("error", receiverOnError);
        receiver2.on("message", receiverOnMessage);
        receiver2.on("ping", receiverOnPing);
        receiver2.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module2.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes2(16).toString("base64");
      const request = isSecure ? https.request : http.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("information", (info) => {
        if (req[kAborted]) return;
        abortHandshake(
          websocket,
          req,
          `Unexpected server response: ${info.statusCode}`
        );
      });
      req.on("response", (res) => {
        if (req[kAborted]) return;
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        if (req[kAborted]) return;
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
        websocket._closeMessage.set(reason);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports2, module2) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk, encoding, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module2.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start2 = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start2 === -1) start2 = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start2 !== -1) end = i;
        } else if (code === 44) {
          if (start2 === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start2, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start2 = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start2 === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start2, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module2.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var http = require("http");
    var { Duplex } = require("stream");
    var { createHash } = require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http.createServer((req, res) => {
            const body2 = http.STATUS_CODES[426];
            res.writeHead(426, {
              Connection: "Upgrade",
              "Content-Length": body2.length,
              "Content-Type": "text/plain",
              Upgrade: "websocket"
            });
            res.end(body2);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message, {
            Allow: "GET"
          });
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== "13" && version !== "8") {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers2 = extension2.parse(secWebSocketExtensions);
            if (offers2[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers2[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module2.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server) {
      server._state = CLOSED;
      server.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
      if (server.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// node_modules/ws/wrapper.mjs
var import_stream, import_extension, import_permessage_deflate, import_receiver, import_sender, import_subprotocol, import_websocket, import_websocket_server, wrapper_default;
var init_wrapper = __esm({
  "node_modules/ws/wrapper.mjs"() {
    import_stream = __toESM(require_stream(), 1);
    import_extension = __toESM(require_extension(), 1);
    import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
    import_receiver = __toESM(require_receiver(), 1);
    import_sender = __toESM(require_sender(), 1);
    import_subprotocol = __toESM(require_subprotocol(), 1);
    import_websocket = __toESM(require_websocket(), 1);
    import_websocket_server = __toESM(require_websocket_server(), 1);
    wrapper_default = import_websocket.default;
  }
});

// shared/design.js
function normalizeName(s) {
  const name = String(s || "").normalize("NFC").replace(/[^\p{L}\p{N}\-_. ]+/gu, "").replace(/\s+/g, " ").trim();
  return Array.from(name).slice(0, 16).join("").trimEnd();
}
var VERSION, PROTOCOL, MAX_PLAYERS, CALF_REACH, CALF_BONUS, CALF_TEAM_BONUS, SIGNS, WAKE_COUNT, validWake, CODELETTERS, SKILLS, dailySeed, needed, allowedTime, isLive, isEnd;
var init_design = __esm({
  "shared/design.js"() {
    VERSION = "1.0.0";
    PROTOCOL = 1;
    MAX_PLAYERS = 4;
    CALF_REACH = 460;
    CALF_BONUS = 1250;
    CALF_TEAM_BONUS = 350;
    SIGNS = ["Спасибо!", "Дай пас!", "Дуэт?", "Ура!"];
    WAKE_COUNT = 6;
    validWake = (n) => Number.isInteger(n) && n >= 0 && n < WAKE_COUNT;
    CODELETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    SKILLS = [
      { title: "Тихий дрейф", detail: "Больше времени, редкие атаки", factor: 0.75 },
      { title: "Экспедиция", detail: "Обычная сложность", factor: 1 },
      { title: "Шторм", detail: "Мало времени, очки ×2", factor: 2 }
    ];
    dailySeed = (when = Date.now()) => Math.imul(Math.floor(when / 864e5), 1781302263) >>> 0;
    needed = (stage, count, skill) => {
      const base = [
        [0, 4, 6, 7],
        [0, 5, 8, 10],
        [0, 6, 10, 12]
      ][skill];
      const extra = [
        [0, 2, 2, 3],
        [0, 3, 4, 5],
        [0, 4, 5, 6]
      ][skill];
      return base[stage] + (count - 1) * extra[stage];
    };
    allowedTime = (stage, skill, players = 1) => [
      [0, 129, 160, 192],
      [0, 89, 106, 124],
      players === 1 ? [0, 46, 69, 85] : players === 2 ? [0, 46, 65, 79] : [0, 46, 61, 72]
    ][skill][stage];
    isLive = (phase) => phase === "dive" || phase === "rise";
    isEnd = (phase) => phase === "win" || phase === "loss";
  }
});

// shared/math.js
function random(seed) {
  let s = seed | 0;
  return function rand(a = 0, b = 1) {
    s = s + 1831565813 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return a + (b - a) * (((t ^ t >>> 14) >>> 0) / 4294967296);
  };
}
function shuffle(items, r) {
  const v = items.slice();
  for (let i = v.length - 1; i > 0; i--) {
    const j = Math.floor(r(0, i + 1));
    [v[i], v[j]] = [v[j], v[i]];
  }
  return v;
}
function unit(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}
function ellipse(p, rock, r = 0) {
  return ((p.x - rock.x) / (rock.rx + r)) ** 2 + ((p.y - rock.y) / (rock.ry + r)) ** 2;
}
function crossesRock(a, b, rocks, padding = 0) {
  for (const c of rocks) {
    const u = c.rx + padding, v = c.ry + padding;
    if (Math.max(a.x, b.x) < c.x - u || Math.min(a.x, b.x) > c.x + u || Math.max(a.y, b.y) < c.y - v || Math.min(a.y, b.y) > c.y + v)
      continue;
    const x = (a.x - c.x) / u, y = (a.y - c.y) / v, dx = (b.x - a.x) / u, dy = (b.y - a.y) / v;
    const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if ((x + dx * t) ** 2 + (y + dy * t) ** 2 < 1) return true;
  }
  return false;
}
var TAU, clamp, mix, dist2, near;
var init_math = __esm({
  "shared/math.js"() {
    TAU = Math.PI * 2;
    clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
    mix = (x, y, t) => x + (y - x) * t;
    dist2 = (p, q2) => (p.x - q2.x) ** 2 + (p.y - q2.y) ** 2;
    near = (p, q2, r) => dist2(p, q2) <= r * r;
  }
});

// shared/motion.js
function createBody(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    dir: 1,
    tilt: 0,
    boost: 0,
    ember: 0,
    dash: 0,
    dx: 1,
    dy: 0,
    pulse: 0,
    mods: 0,
    count: 0,
    down: 0
  };
}
function slide(p, map, r = HULL, bounce = 0.07) {
  const { width: w, height: h, rocks } = map;
  if (p.x < r || p.x > w - r) {
    p.x = clamp(p.x, r, w - r);
    p.vx *= -bounce;
  }
  if (p.y < r || p.y > h - r) {
    p.y = clamp(p.y, r, h - r);
    p.vy *= -bounce;
  }
  for (const rock of rocks) {
    const x = p.x - rock.x, y = p.y - rock.y, rx = rock.rx + r, ry = rock.ry + r;
    if (Math.abs(x) >= rx || Math.abs(y) >= ry) continue;
    const f = (x / rx) ** 2 + (y / ry) ** 2;
    if (f >= 1) continue;
    if (f < 1e-8) {
      p.y = rock.y - ry;
      continue;
    }
    const gx = x / (rx * rx), gy = y / (ry * ry), ll = gx * gx + gy * gy;
    if (f > 0.62) {
      const c = (1 - f) / (2 * ll);
      p.x += gx * c;
      p.y += gy * c;
    } else {
      const j = 1 / Math.sqrt(f);
      p.x = rock.x + x * j;
      p.y = rock.y + y * j;
    }
    const impact = (p.vx * gx + p.vy * gy) / ll;
    if (impact < 0) {
      p.vx -= (1 + bounce) * gx * impact;
      p.vy -= (1 + bounce) * gy * impact;
    }
  }
}
function steer(p, u, map, dt = STEP) {
  p.ember = Math.max(0, (p.ember || 0) - dt);
  p.boost = Math.max(0, p.boost - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.pulse = Math.max(0, p.pulse - dt);
  let x = u.x, y = u.y;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  if (Math.abs(x) > 0.08) p.dir = x < 0 ? -1 : 1;
  if (u.a & DASH && p.boost <= 0) {
    const n = Math.hypot(x, y);
    p.dx = n > 0.1 ? x / n : p.dir;
    p.dy = n > 0.1 ? y / n : 0;
    p.boost = boostOf(p);
    p.dash = 0.205;
  }
  let vx = 0, vy = 0;
  for (const c of map.flows) {
    const d = ((p.x - c.x) / c.rx) ** 2 + ((p.y - c.y) / c.ry) ** 2;
    if (d < 1) {
      const f = Math.min(1, 2 * (1 - d)) * (map.tide === 1 ? 1.65 : 1);
      vx += c.vx * f;
      vy += c.vy * f;
    }
  }
  if (p.dash > 0) {
    const force = map.tide === 1 ? 1010 : 785;
    p.vx = p.dx * force;
    p.vy = p.dy * force;
  } else {
    const speed = (p.mods & 32 ? 357 : 305) * (1 - Math.min(0.33, p.count * (p.mods & 8 ? 0.04 : 0.09)));
    const f = 1 - Math.exp(-dt * (len < 0.08 ? 6.6 : 8.7));
    p.vx = mix(p.vx, vx + speed * x, f);
    p.vy = mix(p.vy, vy + speed * y, f);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  slide(p, map);
  p.tilt = mix(p.tilt, Math.atan2(p.vy, Math.max(145, Math.abs(p.vx))) * 0.63, 1 - Math.exp(-dt * 9.5));
}
function trail(star, lead, i, dt = STEP) {
  const x = lead.x - star.x, y = lead.y - star.y, d = Math.hypot(x, y) || 1;
  const rest2 = i ? 50 : 68;
  const spring = (d - rest2) * (i ? 65 : 52) / d;
  const drag = Math.exp(-dt * 7.7);
  star.vx = (star.vx + (x * spring + lead.vx * 2.7) * dt) * drag;
  star.vy = (star.vy + (y * spring + lead.vy * 2.7) * dt) * drag;
  star.x += star.vx * dt;
  star.y += star.vy * dt;
  const max = rest2 + 67;
  if (d > max) {
    star.x = lead.x - x * max / d;
    star.y = lead.y - y * max / d;
  }
}
var STEP, HULL, DOCK_RADIUS, PULSE_RANGE, SONAR, DASH, CALL, rangeOf, chargeOf, boostOf, capacityOf, lifeOf, IDLE;
var init_motion = __esm({
  "shared/motion.js"() {
    init_math();
    STEP = 1 / 60;
    HULL = 24;
    DOCK_RADIUS = 138;
    PULSE_RANGE = 210;
    SONAR = 1;
    DASH = 2;
    CALL = 4;
    rangeOf = (p) => PULSE_RANGE + (p.mods & 1 ? 80 : 0);
    chargeOf = (p) => (p.mods & 2 ? 1.65 : 2.55) * (p.tide === 3 ? 0.62 : 1);
    boostOf = (p) => p.ember > 0 ? 0.49 : p.mods & 4 ? 1.65 : 2.85;
    capacityOf = (p) => p.mods & 8 ? 4 : 3;
    lifeOf = (p) => p.mods & 16 ? 5 : 3;
    IDLE = Object.freeze({ x: 0, y: 0, a: 0 });
  }
});

// shared/world.js
function makeMap(seed, stage = 1, zone = 0, lap = 1) {
  const key = (seed ^ Math.imul(zone + 1, 72897593) ^ Math.imul(stage, 7752967)) >>> 0;
  const r = random(key);
  const rise = zone === 5;
  const side = zone === 1 || zone === 3;
  const tide = lap < 2 || rise ? 0 : 1 + (seed % 4 + stage - 1) % 4;
  const width = rise ? 1620 : 2570 + stage * 510 + (side ? 290 : 0);
  const height = rise ? 5820 : 1510 + stage * 470 + (stage > 1 && !side ? 310 : 0);
  const dock = { x: stage === 1 || rise ? width / 2 : Math.round(width * r(0.39, 0.61)), y: rise ? 238 : 334 };
  const rocks = [], flows = [], stars = [], foes = [], gifts = [];
  const map = {
    key,
    width,
    height,
    dock,
    rocks,
    flows,
    stars,
    foes,
    gifts,
    zone,
    stage,
    tide,
    lap,
    relics: []
  };
  const clear = (q2, extra) => !rocks.some((c) => ellipse(q2, c, extra) < 1);
  function place(out, size, minY, space, minDock, tries = 500) {
    for (let i = 0; i < tries; i++) {
      const q2 = { x: Math.round(r(size + 70, width - 70 - size)), y: Math.round(r(minY, height - 80 - size)) };
      if (!clear(q2, size) || near(q2, dock, minDock) || out.some((c) => near(q2, c, space))) continue;
      return q2;
    }
    return null;
  }
  function rock(x, y, rx, ry) {
    rocks.push({
      x: Math.round(x),
      y: Math.round(y),
      rx: Math.round(rx),
      ry: Math.round(ry),
      variant: Math.floor(r(0, 8))
    });
  }
  function flow(x, y, rx, ry, vx, vy) {
    flows.push({ x, y, rx, ry, vx, vy });
  }
  if (rise) {
    for (let i = 0; i < 10; i++) {
      const y = 730 + i * 480;
      const side2 = i % 2 ? 1 : -1;
      const x = width / 2 + side2 * r(190, 470);
      rock(x, y, r(200, 340), r(74, 158));
      const vx = width / 2 - side2 * r(110, 280);
      flow(vx, y, 185, 510, side2 * r(15, 48), -145);
      gifts.push({ x: vx, y: y + 60, kind: 2 });
      if (i % 2 !== 0) foes.push({ x: width / 2 + side2 * r(15, 65), y: y - 215, kind: 0 });
    }
    return map;
  }
  const front = stage === 1;
  if (front) {
    stars.push({ x: dock.x + 32, y: dock.y + 334, rare: false });
    for (const side2 of [-1, 1]) stars.push({ x: dock.x + side2 * 365, y: dock.y + 427, rare: false });
  } else {
    const dir = r() < 0.5 ? -1 : 1;
    stars.push({ x: Math.round(dock.x + r(132, 350) * dir), y: dock.y + Math.round(r(470, 712)), rare: false });
    stars.push({ x: Math.round(dock.x - r(428, 721) * dir), y: dock.y + Math.round(r(235, 581)), rare: false });
  }
  for (let i = 0; i < 1200 && rocks.length < 6 + stage * 4; i++) {
    const rx = r(118, stage === 1 ? 258 : 325), ry = r(73, 154);
    const x = r(rx + 112, width - rx - 112), y = r(240 + ry, height - ry - 120);
    const c = { x, y, rx, ry };
    if (near(c, dock, 430 + rx) || stars.some((q2) => ellipse(q2, c, 160) < 1) || rocks.some((b) => ellipse(c, { ...b, rx: b.rx + rx, ry: b.ry + ry }, 192) < 1))
      continue;
    if (stage === 1 && Math.abs(x - dock.x) < 210 + rx && y < 1240) continue;
    rock(x, y, rx, ry);
  }
  const goal = needed(stage, MAX_PLAYERS, 2);
  for (let i = stars.length; i < goal + 5; i++) {
    const q2 = place(stars, 104, 418, 277, front ? 635 : 710 + stage * 105) ?? place(stars, 86, 305, 211, 597) ?? place(stars, 74, 240, 158, 542);
    if (q2)
      stars.push({
        ...q2,
        rare: q2.y > height * 0.51 && (i % 4 === 0 || (zone === 1 || tide === 2) && i % 2 === 0 || tide === 2 && i % 3 === 0)
      });
  }
  if (!stars.some((s) => s.rare)) stars.at(-1).rare = true;
  const jelly = zone === 1 ? 16 : 3 + stage * 3, hunters = (zone === 3 ? 8 : stage + 1) + (tide === 3 ? 5 : 0);
  for (let i = 0; i < jelly + hunters; i++) {
    const q2 = place(foes, 95, 540, 315, front ? 826 : 706);
    if (q2) foes.push({ ...q2, kind: i < jelly ? 0 : 1 });
  }
  const count = zone === 2 || zone === 4 ? 8 : stage + 1;
  for (let i = 0; i < count; i++) {
    const q2 = place(flows, 40, 630, 395, 620);
    if (!q2) continue;
    const vertical = zone === 4 || r() > 0.52;
    const v = zone === 4 ? -185 : (i % 2 ? -1 : 1) * r(90, 145);
    flow(q2.x, q2.y, vertical ? 133 : 369, vertical ? 369 : 133, vertical ? 0 : v, vertical ? v : 0);
  }
  for (let i = 0; i < 160 && gifts.length < stage + 3; i++) {
    const q2 = place(gifts, 86, gifts.length ? 520 : height * 0.73, 385, 800);
    if (q2 && stars.every((s) => !near(q2, s, 77))) gifts.push({ ...q2, kind: gifts.length === 0 ? 1 : 0 });
  }
  if (zone > 0) {
    for (let i = 0; i < 2; i++) {
      const side2 = i === 0 ? -1 : 1;
      const end = !(zone === 2 && !i);
      const x = end ? width * (0.5 + side2 * 0.272) : dock.x - 579;
      const y = end ? height * (zone === 2 ? 0.822 : i ? 0.729 : 0.564) : dock.y + 265;
      let pick, best = -Infinity;
      for (let j = 0; j < 320; j++) {
        const d = Math.min(1, 0.17 + j * 5e-3);
        const q2 = {
          x: Math.round(x + r(-1, 1) * width * 0.36 * d),
          y: Math.round(y + r(-1, 1) * height * 0.33 * d)
        };
        if (q2.x < 161 || q2.y < 291 || q2.x > width - 161 || q2.y > height - 160 || near(q2, dock, 483) || !clear(q2, 137) || map.relics.some((a) => near(a, q2, zone === 2 ? 1260 : 995)))
          continue;
        if (!end && (q2.y > dock.y + 575 || Math.abs(q2.x - dock.x) < 332)) continue;
        if (gifts.some((a) => near(a, q2, 148))) continue;
        let space = 300;
        for (const s of stars) space = Math.min(space, Math.hypot(s.x - q2.x, s.y - q2.y));
        const score = Math.min(236, space) - Math.hypot(x - q2.x, y - q2.y) * 0.118;
        if (score > best) {
          best = score;
          pick = q2;
        }
        if (score > 193) break;
      }
      if (pick) map.relics.push(pick);
    }
    if (zone === 2 && map.relics.length !== 2) map.relics = [];
  }
  return map;
}
function offers(seed, id, stage, mods) {
  const rng = random(seed ^ Math.imul(stage, 923) ^ Math.imul(id, 12364323));
  return shuffle(
    [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => !(mods & 1 << v)),
    rng
  ).slice(0, 3);
}
function deployLocation(map, slot) {
  const x = map.dock.x + [0, -179, 179, -157][slot % 4];
  const y = map.zone === 5 ? map.height - 264 + (slot % 4 === 3 ? 110 : 0) : map.dock.y + [158, 79, 79, 296][slot % 4];
  return { x, y };
}
var init_world = __esm({
  "shared/world.js"() {
    init_math();
    init_design();
  }
});

// server/threads.js
function spin(g, p, q2) {
  if (g.phase !== "dive" || !q2 || p.escaped || q2.escaped) return;
  g.threads = g.threads.filter((v) => v.a !== p && v.a !== q2 && v.b !== p && v.b !== q2);
  g.threads.push({ a: p, b: q2, born: g.time, until: g.time + 5.25, blocked: false });
}
function capture(g, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  if (len < 112 ** 2 || a.count >= capacityOf(a) && b.count >= capacityOf(b)) return false;
  for (const s of g.stars) {
    if (s.owner || s.woven) continue;
    const u = ((s.x - a.x) * dx + (s.y - a.y) * dy) / len;
    if (u <= 0.06 || u >= 0.94) continue;
    if ((s.x - a.x - u * dx) ** 2 + (s.y - a.y - u * dy) ** 2 > 51 ** 2) continue;
    let to;
    const preferA = a.count < b.count || a.count === b.count && dist2(a, s) < dist2(b, s);
    for (const p of preferA ? [a, b] : [b, a]) {
      if (p.count < capacityOf(p) && !crossesRock(p, s, g.map.rocks, 2)) {
        to = p;
        break;
      }
    }
    if (!to) continue;
    s.woven = true;
    s.owner = to.id;
    s.order = to.count++;
    a.weaves++;
    b.weaves++;
    g.emit("weave", { id: to.id, x: s.x, y: s.y }, to === a ? b.id : a.id, s.id);
    return true;
  }
  return false;
}
function stepThreads(g) {
  for (let i = g.threads.length - 1; i >= 0; i--) {
    const link = g.threads[i], { a, b } = link;
    if (!a.online || !b.online || a.down || b.down || g.time >= link.until || !near(a, b, 720)) {
      g.threads.splice(i, 1);
      continue;
    }
    link.blocked = crossesRock(a, b, g.map.rocks, 5);
    if (!link.blocked && g.time - link.born >= 0.18 && capture(g, a, b)) g.threads.splice(i, 1);
  }
}
var init_threads = __esm({
  "server/threads.js"() {
    init_motion();
    init_math();
  }
});

// shared/course.js
function graphFor(map) {
  if (graphCache.has(map)) return graphCache.get(map);
  const points = [];
  for (const c of map.rocks) {
    for (let i = 0; i < 10; i++) {
      const a = TAU * i / 10;
      const x = c.x + Math.cos(a) * (c.rx + 40) * 1.072, y = c.y + Math.sin(a) * (c.ry + 40) * 1.072;
      if (x > 31 && y > 31 && x < map.width - 31 && y < map.height - 31) points.push({ x, y });
    }
  }
  const edges = points.map(() => []);
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < i; j++) {
      const cost = distance(points[i], points[j]);
      if (cost > 1120 || crossesRock(points[i], points[j], map.rocks, 29)) continue;
      edges[i].push([j, cost]);
      edges[j].push([i, cost]);
    }
  }
  const graph = { points, edges };
  graphCache.set(map, graph);
  return graph;
}
function waypoint(map, from, to) {
  if (!to || !crossesRock(from, to, map.rocks, 26)) return to;
  for (const rock of map.rocks) {
    const d = Math.sqrt(ellipse(to, rock, HULL + 5));
    if (d < 1)
      to = d < 1e-4 ? { x: rock.x, y: rock.y - rock.ry - HULL - 5 } : { x: rock.x + (to.x - rock.x) / d, y: rock.y + (to.y - rock.y) / d };
  }
  const { points, edges } = graphFor(map);
  const visited = new Uint8Array(points.length), prev = new Int32Array(points.length).fill(-1);
  const costs = points.map(
    (p) => crossesRock(from, p, map.rocks, HULL - 0.75) ? Infinity : distance(from, p)
  );
  const left = points.map((p) => distance(to, p));
  for (let k = 0; k < points.length; k++) {
    let idx = -1, score = Infinity;
    for (let i = 0; i < points.length; i++) {
      const guess = costs[i] + left[i];
      if (!visited[i] && guess < score) {
        score = guess;
        idx = i;
      }
    }
    if (idx < 0) break;
    if (!crossesRock(points[idx], to, map.rocks, 25)) {
      let after = to;
      while (prev[idx] !== -1) {
        after = points[idx];
        idx = prev[idx];
      }
      const first = points[idx];
      const d = distance(from, first);
      if (d < 75) {
        const k2 = Math.min(1, (90 - d) / Math.max(1, distance(first, after)));
        const ahead = { x: mix(first.x, after.x, k2), y: mix(first.y, after.y, k2) };
        if (!crossesRock(from, ahead, map.rocks, HULL - 0.75)) return ahead;
      }
      return first;
    }
    visited[idx] = 1;
    for (const [next, c] of edges[idx])
      if (costs[idx] + c < costs[next]) {
        costs[next] = costs[idx] + c;
        prev[next] = idx;
      }
  }
  return to;
}
var distance, graphCache;
var init_course = __esm({
  "shared/course.js"() {
    init_motion();
    init_math();
    distance = (a, b) => Math.sqrt(dist2(a, b));
    graphCache = /* @__PURE__ */ new WeakMap();
  }
});

// shared/cooperation.js
function receiver(world, p) {
  if (!p.count || p.down || p.escaped) return;
  const { dock, rocks } = world.map;
  let to, best = Math.sqrt(dist2(p, dock)) - 82;
  for (const q2 of world.players) {
    if (q2 === p || q2.id === p.id || !q2.online || q2.down || q2.escaped || q2.count >= capacityOf(q2) || !near(p, q2, 538))
      continue;
    const d = Math.sqrt(dist2(q2, dock));
    if (d >= best || crossesRock(p, q2, rocks, 4)) continue;
    best = d;
    to = q2;
  }
  return to;
}
function handoff(g, p) {
  const to = receiver(g, p);
  if (!to) return false;
  const s = g.stars.find((b) => b.owner === p.id && b.order === p.count - 1);
  if (!s) return false;
  s.order = to.count++;
  s.owner = to.id;
  s.x = to.x;
  s.y = to.y + 43;
  s.vx = to.vx;
  s.vy = to.vy;
  p.count--;
  if (!s.passed) p.passes++;
  s.passed = true;
  g.emit("pass", p, to.id, s.id);
  return true;
}
function resonate(g, p, hit) {
  const a = g.shell;
  if (!a || a.open || !inReach(a, p, g.map.rocks, hit.r + 21)) return;
  if (!hit.other && a.until <= g.time) {
    a.until = g.time + 5.25;
    a.by = p.id;
    g.emit("lock", a, p.id);
    return;
  }
  a.open = true;
  a.until = g.time + 5;
  const ally = hit.other || g.players.find((q2) => q2.id !== p.id && q2.id === a.by);
  p.finds++;
  if (ally) ally.finds++;
  const points = ally ? 1100 : 700;
  g.score += points;
  for (const q2 of g.players) if (q2.online && !q2.down) q2.safe = Math.max(q2.safe, 5);
  for (const m of g.foes) {
    m.stun = Math.max(5, m.stun);
    m.mode = 0;
    m.timer = m.stun;
  }
  g.emit("pearl", a, points, p.id);
}
var inReach;
var init_cooperation = __esm({
  "shared/cooperation.js"() {
    init_math();
    init_motion();
    inReach = (q2, p, rocks, r) => near(q2, p, r) && !crossesRock(q2, p, rocks, 2);
  }
});

// server/calf.js
function makeCalf(map) {
  if (map.stage !== 2 || map.zone === 5) return null;
  const rng = random(map.key ^ 1890222577);
  let best = -Infinity, pos;
  for (let i = 0; i < 78; i++) {
    const area = i < 50;
    const candidate = {
      x: Math.round(map.width * rng(area ? 0.18 : 0.1, area ? 0.82 : 0.9)),
      y: Math.round(map.height * rng(0.48, 0.81))
    };
    const berth = map.rocks.reduce((v, r) => Math.min(v, ellipse(candidate, r, area ? 130 : 78)), Infinity);
    if (berth < 1 || map.relics.some((q2) => near(q2, candidate, 258)) || map.gifts.some((q2) => near(q2, candidate, 171)))
      continue;
    const light = Math.sqrt(Math.min(...map.stars.map((s) => dist2(candidate, s))));
    if (light < 123) continue;
    const cover = map.foes.some((f) => near(f, candidate, 185)) ? -164 : 0;
    const weight = cover - Math.abs(185 - light) + Math.min(3, berth) * 22 - Math.abs(candidate.y - map.height * 0.61) * 0.12;
    if (weight > best) {
      best = weight;
      pos = candidate;
    }
  }
  if (!pos) return null;
  return {
    ...pos,
    vx: 0,
    vy: 0,
    mode: 0,
    dir: pos.x < map.dock.x ? 1 : -1,
    guide: 0,
    first: 0,
    called: -5,
    turnAt: 0,
    far: 0
  };
}
function callCalf(g, p, hit) {
  const a = g.calf;
  if (!a || a.mode === 2 || a.guide === p.id || g.time - a.called < 0.82) return;
  const limit = a.mode === 0 ? hit.r + 55 : CALF_REACH;
  if (!inReach(a, p, g.map.rocks, limit)) return;
  const prev = g.players.find((q2) => q2.id === a.guide && q2.online && !q2.down);
  if (prev && near(a, prev, 420) && Math.sqrt(dist2(prev, g.map.dock)) < Math.sqrt(dist2(p, g.map.dock)) + 90)
    return;
  const waking = a.mode === 0;
  if (waking) a.first = p.id;
  a.mode = 1;
  a.guide = p.id;
  a.called = g.time;
  a.far = 0;
  a.turnAt = 0;
  g.emit(waking ? "calfWake" : "calfCall", a, p.id);
}
function thank(g, a) {
  const together = a.first !== a.guide;
  const bonus = CALF_BONUS + (together ? CALF_TEAM_BONUS : 0);
  g.rescued = true;
  for (const p of g.players) if (p.online) p.family = true;
  a.mode = 2;
  a.homeAt = g.time;
  a.vx = a.vy = 0;
  g.score += bonus;
  g.emit("calfHome", a, bonus, a.guide);
  g.dirty = true;
}
function stepCalf(g) {
  const a = g.calf;
  if (!a || a.mode === 0) return;
  if (a.mode === 2) {
    if (g.time - a.homeAt > 3.1) g.calf = null;
    return;
  }
  const dock = g.map.dock;
  let pilot = g.players.find((p) => p.id === a.guide && p.online && !p.down);
  if (pilot) {
    if (near(a, pilot, 509)) a.far = 0;
    else a.far += STEP;
    if (a.far > 1.3) pilot = null;
  }
  if (!pilot) {
    if (a.guide) {
      g.emit("calfWait", a, a.guide);
      a.guide = 0;
    }
    a.vx *= 0.89;
    a.vy *= 0.89;
  } else {
    if (near(a, dock, 193)) {
      thank(g, a);
      return;
    }
    const home = near(pilot, dock, 250);
    const target = home ? dock : pilot;
    if (g.time >= a.turnAt || home !== a.home) {
      a.home = home;
      a.way = crossesRock(a, target, g.map.rocks, 25) ? waypoint(g.map, a, target) : target;
      a.turnAt = g.time + 0.18;
    }
    const dx = a.way.x - a.x, dy = a.way.y - a.y;
    const d = Math.hypot(dx, dy), dir = unit(dx, dy);
    const direct = a.way === target;
    const rest2 = home || !direct ? 0 : 128;
    const speed = clamp((d - rest2) * 3.1, 0, home ? 322 : 275);
    a.vx += (dir.x * speed - a.vx) * 0.146;
    a.vy += (dir.y * speed - a.vy) * 0.146;
    if (d < 48) a.turnAt = 0;
    if (Math.abs(a.vx) > 26) a.dir = a.vx < 0 ? -1 : 1;
  }
  a.x += STEP * a.vx;
  a.y += STEP * a.vy;
  slide(a, g.map, 23);
}
var init_calf = __esm({
  "server/calf.js"() {
    init_math();
    init_course();
    init_motion();
    init_cooperation();
    init_design();
  }
});

// shared/links.js
function pulse(world, p) {
  if (p.pulse > 0 || p.down) return;
  const { players, stars, map, time } = world;
  p.pulse = chargeOf(p);
  p.echo = time;
  const other = players.find(
    (q2) => q2 !== p && q2.online && !q2.down && !q2.escaped && q2.echo > time - 1.25 && near(q2, p, 360)
  );
  const strength = other ? 1.8 : 1;
  const r = Math.round(rangeOf(p) * strength);
  if (other) {
    p.echo = other.echo = -5;
    p.hull = Math.min(lifeOf(p), p.hull + 1);
    other.hull = Math.min(lifeOf(other), other.hull + 1);
    p.safe = other.safe = 3;
    other.duets++;
    p.duets++;
    world.emit("duet", p, other.id, r);
  } else world.emit("pulse", p, r);
  for (const q2 of players)
    if (q2.down > 0 && q2.online && near(p, q2, r + 60)) {
      q2.down = 0;
      q2.hull = lifeOf(q2);
      q2.safe = 3;
      p.saves++;
      world.emit("revive", q2, p.id);
    }
  let slots = Math.min(other || p.mods & 64 ? 2 : 1, capacityOf(p) - p.count);
  if (slots > 0) {
    const targets = stars.filter((s) => s.owner === 0 && near(s, p, r) && !crossesRock(p, s, map.rocks, 1)).sort((a, b) => dist2(p, a) - dist2(p, b));
    for (const s of targets) {
      s.owner = p.id;
      s.order = p.count++;
      world.emit("hook", s, p.id, p.count);
      if (--slots === 0) break;
    }
  }
  for (const m of world.foes) {
    if (!near(p, m, r + 32)) continue;
    m.stun = Math.max(m.stun, (p.mods & 128 ? 4 : 2.05) * strength);
    m.mode = 0;
    m.timer = m.stun;
    const d = Math.sqrt(dist2(p, m)) || 1;
    m.vx = (m.x - p.x) * 360 / d;
    m.vy = (m.y - p.y) * 360 / d;
    world.emit("stun", m, p.id);
  }
  return { r, other };
}
function cargo(world, p) {
  return world.stars.filter((s) => s.owner === p.id).sort((a, b) => a.order - b.order);
}
function unlink(world, p, all = false) {
  if (!p.count) return;
  const list = cargo(world, p);
  while (list.length) {
    const s = list.pop();
    s.owner = 0;
    s.order = 0;
    if (crossesRock(p, s, world.map.rocks, 20)) {
      s.x = p.x;
      s.y = p.y;
    }
    slide(s, world.map, 22);
    s.vx = p.vx * 0.6;
    s.vy = p.vy * 0.6;
    p.count--;
    world.emit("drop", s, p.id);
    if (!all) break;
  }
}
function follow(world, p) {
  if (!p.count) return;
  let prev = p;
  const chain = cargo(world, p);
  for (const s of chain) {
    trail(s, prev, s.order);
    prev = s;
  }
  if (near(p, world.map.dock, DOCK_RADIUS)) redeem(world, p, chain);
}
function redeem(world, p, chain = cargo(world, p)) {
  if (!chain.length) return;
  let n = 0;
  for (const s of chain) {
    s.owner = -1;
    n += s.rare ? 2 : 1;
  }
  const total = chain.length;
  p.count = 0;
  const pts = (n * (100 + 35 * (total - 1)) + chain.filter((s) => s.passed).length * 65 + chain.filter((s) => s.woven).length * 120) * (world.map.tide === 4 ? 2 : 1);
  p.best = Math.max(p.best, total);
  p.saved += total;
  world.score += pts;
  world.lit += total;
  world.emit("bank", p, total, pts);
}
var init_links = __esm({
  "shared/links.js"() {
    init_math();
    init_motion();
  }
});

// server/relics.js
function strike(g, p) {
  if (!p.dash || p.warpUntil > g.time || !g.map.relics.length) return;
  const sites = g.map.relics;
  const i = sites.findIndex((a, k) => !(g.usedRelics & 1 << k) && near(a, p, 110));
  if (i < 0) return;
  const point = sites[i], at = { ...point, id: p.id };
  const active = g.players.filter((q2) => q2.online && !q2.down && !q2.escaped);
  switch (g.zone) {
    case 1:
      for (const q2 of active) {
        q2.hull = lifeOf(q2);
        if (q2.count >= capacityOf(q2)) continue;
        const free = g.stars.filter((a) => a.owner === 0).sort((a, b) => dist2(q2, a) - dist2(q2, b))[0];
        if (!free) continue;
        Object.assign(free, { x: q2.x, y: q2.y + 54, vx: q2.vx, vy: q2.vy, owner: q2.id, order: q2.count++ });
        g.emit("hook", free, q2.id, q2.count);
      }
      break;
    case 2: {
      const target = sites[1 - i];
      if (!target) return;
      g.emit("mirrorIn", at);
      const shiftX = target.x - p.x, shiftY = target.y - p.y;
      for (const s of cargo(g, p)) {
        s.x += shiftX;
        s.y += shiftY;
      }
      p.x = target.x;
      p.y = target.y;
      p.dash = 0;
      p.vx *= 0.29;
      p.vy *= 0.29;
      p.safe = Math.max(p.safe, 1.86);
      p.warpUntil = g.time + 1.6;
      p.relics |= 1 << g.zone - 1;
      g.emit("relic", p, g.zone, i);
      return;
    }
    case 3: {
      if (!active.some((q2) => q2.count)) return;
      for (const q2 of active) if (q2.count) g.deposit(q2, true);
      break;
    }
    case 4:
      for (const q2 of active) {
        q2.ember = 9;
        q2.safe = Math.max(q2.safe, q2.ember);
        q2.boost = Math.min(q2.boost, 0.32);
      }
      break;
    default:
      return;
  }
  g.usedRelics |= 1 << i;
  p.relics |= 1 << g.zone - 1;
  g.emit("relic", at, g.zone, i);
}
var init_relics = __esm({
  "server/relics.js"() {
    init_motion();
    init_math();
    init_links();
  }
});

// server/foes.js
function roam(m, x, y) {
  m.vx = mix(m.vx, clamp((x - m.x) * 1.45, -118, 118), 0.057);
  m.vy = mix(m.vy, clamp((y - m.y) * 1.45, -98, 98), 0.057);
}
function targetFor(g, m) {
  let target, score = Infinity;
  for (const p of g.players) {
    if (!p.online || p.down || p.escaped || near(p, g.map.dock, DOCK_RADIUS + 42)) continue;
    const d = dist2(m, p);
    const aggro = 1 + 0.22 * p.count + 0.14 * (p.echo > g.time - 2);
    if (d / aggro ** 2 < Math.min(score, (398 + g.stage * 28 + g.skill * 48) ** 2) && !crossesRock(m, p, g.map.rocks, 8)) {
      score = d / aggro ** 2;
      target = p;
    }
  }
  return target;
}
function hunt(g, m, t) {
  const v = [0.78, 1, 1.12][g.skill];
  if (m.mode === 0) {
    roam(m, m.home.x + Math.sin(t * 0.57) * 264, m.home.y + Math.cos(t * 0.99) * 91);
    if (m.timer <= 0 && g.time > 3) {
      const p = targetFor(g, m);
      if (p) {
        const dir = unit(p.x + p.vx * 0.29 - m.x, p.y + p.vy * 0.29 - m.y);
        m.mode = 1;
        m.timer = 1.02 / v;
        m.dx = dir.x;
        m.dy = dir.y;
        g.emit("charge", m, p.id);
      }
    }
  } else if (m.mode === 1) {
    m.vx = mix(m.vx, -m.dx * 56, 0.18);
    m.vy = mix(m.vy, -m.dy * 56, 0.18);
    if (m.timer <= 0) {
      m.mode = 2;
      m.timer = 0.71 / v;
      m.vx = m.dx * 791 * v;
      m.vy = m.dy * 791 * v;
      g.emit("bite", m);
    }
  } else {
    if (m.mode === 2 && (m.timer <= 0 || Math.hypot(m.vx, m.vy) < 425 || near(m, g.map.dock, 187))) {
      m.mode = 3;
      m.timer = 1.95 / v;
    }
    if (m.mode === 3) {
      m.vx *= 0.89;
      m.vy *= 0.89;
      if (m.timer <= 0) {
        m.mode = 0;
        m.timer = 0.36;
      }
    }
  }
}
function moveFoes(g) {
  const { map } = g;
  for (const m of g.foes) {
    m.timer -= STEP;
    m.stun = Math.max(0, m.stun - STEP);
    if (m.stun > 0) {
      m.vx *= 0.935;
      m.vy *= 0.935;
    } else {
      const t = g.time + m.phase;
      if (!m.kind) {
        roam(m, m.home.x + Math.cos(0.74 * t) * 107, m.home.y + Math.sin(1.13 * t) * 85);
        const w = t % 4.8;
        m.mode = w > 4 ? 2 : w > 3.18 ? 1 : 0;
        m.timer = 4.8 - w;
      } else hunt(g, m, t);
    }
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
    slide(m, map, m.kind ? 38 : 29);
    if (m.stun > 0) continue;
    if (m.kind && m.mode !== 2) continue;
    for (const p of g.players) {
      if (!p.online || p.down || p.escaped || p.safe > 0 || p.dash > 0 || near(p, map.dock, DOCK_RADIUS))
        continue;
      if (near(p, m, m.kind ? 62 : m.mode === 2 ? 98 : 47)) {
        g.hit(p, m);
        if (m.kind) {
          m.mode = 3;
          m.timer = 2;
          break;
        }
      }
    }
  }
}
var init_foes = __esm({
  "server/foes.js"() {
    init_math();
    init_motion();
  }
});

// server/events.js
function initEncounters(g) {
  const prize = g.gifts.find((a) => a.kind === 1);
  g.shell = prize ? { x: prize.x, y: prize.y, by: 0, open: false, until: 0 } : null;
  g.warden = g.stage === 3 && g.zone !== 5 ? {
    x: -350,
    y: g.map.height * 0.58,
    dir: g.seed & 1 ? 1 : -1,
    mode: 0,
    timer: 7,
    pace: 0,
    round: 0
  } : null;
}
function rest(g) {
  const w = g.warden;
  w.mode = 0;
  w.timer = [15, 10, 6][g.skill];
}
function stepWarden(g) {
  const w = g.warden;
  if (!w) return;
  w.timer -= STEP;
  if (w.mode === 0 && w.timer <= 0) {
    const exposed = g.players.filter((p2) => p2.online && !p2.down && !p2.escaped && !near(p2, g.map.dock, 225));
    if (!exposed.length) {
      w.timer = 0.6;
      return;
    }
    const p = exposed.sort((a, b) => b.count - a.count)[w.round % exposed.length];
    w.y = clamp(p.y + p.vy * 0.45, 650, g.map.height - 171);
    w.dir = -w.dir;
    w.x = w.dir === 1 ? -280 : g.map.width + 280;
    w.timer = [2.92, 2.38, 1.92][g.skill];
    w.pace = [674, 834, 968][g.skill];
    w.mode = 1;
    w.round++;
    g.emit("omen", { x: p.x, y: w.y }, w.dir);
  } else if (w.mode === 1 && w.timer <= 0) {
    w.mode = 2;
    w.timer = (g.map.width + 560) / w.pace;
    g.emit("rush", w, w.dir);
  } else if (w.mode === 2) {
    w.x += w.dir * w.pace * STEP;
    for (const p of g.players) {
      if (!p.online || p.down || p.escaped || p.safe > 0 || p.dash > 0 || near(p, g.map.dock, 184)) continue;
      if (((p.x - w.x - 23 * w.dir) / 145) ** 2 + ((p.y - w.y) / 86) ** 2 < 1) g.hit(p, w);
    }
    if (w.timer <= 0) rest(g);
  } else if (w.mode === 3 && w.timer <= 0) rest(g);
}
function counter(g, p, hit) {
  const w = g.warden;
  if (!w || w.mode !== 2 || !near(w, p, hit.r + 84)) return;
  w.mode = 3;
  w.timer = 2.35;
  const pts = hit.other ? 720 : 320;
  g.score += pts;
  p.blocks++;
  if (hit.other) hit.other.blocks++;
  g.emit("counter", w, pts, p.id);
}
var init_events = __esm({
  "server/events.js"() {
    init_motion();
    init_math();
  }
});

// server/game.js
function initStage(p, map, index) {
  const { x, y } = deployLocation(map, index), mods = p.mods;
  Object.assign(p, createBody(x, y), {
    mods,
    tide: map.tide,
    hull: lifeOf(p),
    safe: 3,
    echo: -6,
    heal: 0,
    call: 0,
    releaseAt: 0,
    recountAt: 0,
    warpUntil: 0,
    pinAt: -2,
    signAt: -3,
    escaped: false,
    pick: -1,
    vote: -1,
    choices: [],
    u: idle()
  });
}
var resetStats, idle, Game;
var init_game = __esm({
  "server/game.js"() {
    init_design();
    init_math();
    init_motion();
    init_world();
    init_threads();
    init_calf();
    init_relics();
    init_links();
    init_foes();
    init_events();
    init_cooperation();
    resetStats = () => ({
      saved: 0,
      ran: false,
      family: false,
      saves: 0,
      best: 0,
      duets: 0,
      finds: 0,
      hits: 0,
      passes: 0,
      weaves: 0,
      blocks: 0,
      relics: 0,
      mods: 0,
      pick: -1,
      vote: -1,
      choices: []
    });
    idle = () => ({ x: 0, y: 0, a: 0 });
    Game = class {
      players = [];
      threads = [];
      overtime = false;
      next = 0;
      host = 0;
      phase = "lobby";
      seed = 0;
      skill = 1;
      lap = 1;
      series = 0;
      shell = null;
      rescued = false;
      calf = null;
      warden = null;
      daily = false;
      stage = 0;
      zone = 0;
      rev = 0;
      k = 0;
      dirty = true;
      events = [];
      stars = [];
      foes = [];
      gifts = [];
      score = 0;
      lit = 0;
      quota = 0;
      total = 0;
      time = 0;
      remaining = 0;
      finish = 0;
      wall = 0;
      paused = false;
      crewSize = 0;
      chain = 0;
      bonus = 0;
      lastBank = -10;
      results = [];
      get online() {
        return this.players.filter((p) => p.online);
      }
      add(name, paint) {
        if (this.players.length === MAX_PLAYERS) return null;
        const p = {
          id: ++this.next,
          name,
          paint,
          wake: 0,
          ...createBody(0, 0),
          ...resetStats(),
          online: true,
          u: idle(),
          hull: 3,
          safe: 0,
          ack: 0,
          down: 0
        };
        this.players.push(p);
        if (!this.host) this.host = p.id;
        if (this.online.length > 1) this.paused = false;
        if (isLive(this.phase)) {
          initStage(p, this.map, this.players.length - 1);
          this.positionNearTeam(p);
          this.paused = false;
        }
        if (this.phase === "camp") p.choices = offers(this.seed, p.id, this.stage, p.mods);
        this.dirty = true;
        return p;
      }
      disconnect(p, transient = false) {
        p.online = false;
        this.threads = this.threads.filter(({ a, b }) => a !== p && b !== p);
        p.recountAt = this.time + 16;
        p.u = idle();
        if (p.count && transient) p.releaseAt = this.time + 10;
        else if (p.count) unlink(this, p, true);
        if (this.host === p.id) this.host = this.online[0]?.id || 0;
        this.dirty = true;
      }
      returnPlayer(p) {
        p.releaseAt = p.recountAt = 0;
        p.online = true;
        if (!this.host) this.host = p.id;
        if (this.online.length > 1) this.paused = false;
        if (isLive(this.phase)) {
          p.safe = Math.max(p.safe, 1.6);
          if (this.online.length > 1) this.paused = false;
        }
        this.dirty = true;
      }
      remove(p) {
        this.disconnect(p);
        this.players = this.players.filter((q2) => q2 !== p);
        if (this.phase === "dive" && !this.finish) {
          this.crewSize = Math.max(1, Math.min(this.crewSize, this.players.length));
          this.quota = this.target();
        }
      }
      emit(type, at, a = 0, b = 0) {
        if (this.events.length < 80) this.events.push([type, at.id || 0, Math.round(at.x), Math.round(at.y), a, b]);
      }
      change(phase) {
        this.phase = phase;
        this.calf = null;
        this.overtime = false;
        this.threads = [];
        this.rev++;
        this.dirty = true;
        this.time = 0;
        this.k = 0;
        this.finish = 0;
        this.events = [];
        this.paused = false;
        for (const p of this.players) p.u = idle();
      }
      target() {
        return Math.min(
          this.stars.length,
          needed(this.stage, this.crewSize, this.skill) + Math.min(4, this.lap - 1)
        );
      }
      start(seed, skill = 1, daily = false, carry = false) {
        if (!this.online.length || this.phase !== "lobby" && !isEnd(this.phase)) return false;
        const extend = carry && !this.daily && this.phase === "win";
        this.lap = extend ? this.lap + 1 : 1;
        this.series = extend ? this.series + this.score : 0;
        this.seed = seed >>> 0;
        this.rescued = false;
        this.skill = skill;
        this.daily = daily;
        this.score = 0;
        this.total = 0;
        this.bonus = 0;
        this.results = [];
        for (const p of this.players) Object.assign(p, resetStats());
        this.load(1, 0);
        return true;
      }
      lobby() {
        this.change("lobby");
        this.rescued = false;
        this.lap = 1;
        this.series = 0;
        this.shell = this.warden = null;
        this.stage = 0;
        this.zone = 0;
        this.score = 0;
        this.total = 0;
        this.lit = 0;
        this.quota = 0;
        this.remaining = 0;
        this.wall = 0;
        this.stars = [];
        this.gifts = [];
        this.foes = [];
        this.results = [];
        for (const p of this.players) Object.assign(p, resetStats(), createBody(0, 0), { escaped: false, hull: 3 });
      }
      load(stage, zone) {
        const rise = zone === 5;
        this.change(rise ? "rise" : "dive");
        this.stage = stage;
        this.zone = zone;
        this.crewSize = Math.max(1, this.online.length);
        const pressure = Math.max(0.56, 1 - (this.lap - 1) * 0.075);
        this.remaining = rise ? [51, 35, 29][this.skill] : Math.ceil(allowedTime(stage, this.skill, this.crewSize) * pressure);
        this.lit = 0;
        this.chain = 0;
        this.lastBank = -10;
        this.secured = false;
        this.map = makeMap(this.seed, stage, zone, this.lap);
        this.wall = rise ? this.map.height + 654 : 0;
        this.players.forEach((p, i) => initStage(p, this.map, i));
        const r = random(this.map.key ^ 9513644);
        this.stars = this.map.stars.map((s, i) => ({ ...s, id: i + 1, vx: 0, vy: 0, order: 0, owner: 0 }));
        this.foes = this.map.foes.map((m, i) => ({
          ...m,
          id: i + 1,
          home: m,
          vx: 0,
          vy: 0,
          phase: r(1, 14),
          dx: 1,
          dy: 0,
          mode: 0,
          timer: r(0.4, 2.1),
          stun: 0
        }));
        this.gifts = this.map.gifts.map((b, i) => ({ ...b, id: i + 1, taken: false }));
        this.quota = rise ? this.crewSize : this.target();
        this.usedRelics = 0;
        initEncounters(this);
        this.calf = makeCalf(this.map);
      }
      hit(p, m) {
        const dir = unit(p.x - m.x, p.y - m.y);
        p.vx = dir.x * 475;
        p.vy = dir.y * 475;
        p.hits++;
        p.hull--;
        p.safe = 2.1;
        this.emit("hit", p);
        unlink(this, p, p.hull <= 0 || p.tide === 4);
        if (p.hull <= 0) {
          p.down = this.online.length > 1 ? 10 : 4;
          p.dash = 0;
          p.echo = -6;
          this.emit("down", p);
        }
      }
      positionNearTeam(p) {
        const team = this.players.filter((q2) => q2 !== p && q2.online && !q2.escaped);
        if (!team.length) return;
        const distance2 = (pos) => Math.min(...team.map((q2) => dist2(q2, pos)));
        let places;
        if (this.phase === "rise") {
          const ref = team.find((q2) => !q2.down) || team[0];
          places = [
            [-162, -26],
            [162, -26],
            [0, -142],
            [-161, -142],
            [161, -142],
            [0, 149]
          ].map(([x, y]) => {
            const pt = { x: ref.x + x, y: ref.y + y, vx: 0, vy: 0 };
            slide(pt, this.map);
            return pt;
          });
        } else {
          if (distance2(p) >= 135 ** 2) return;
          places = Array.from({ length: MAX_PLAYERS }, (_, i) => deployLocation(this.map, i));
        }
        const best = places.sort((a, b) => distance2(b) - distance2(a))[0];
        p.x = best.x;
        p.y = best.y;
      }
      revive(p) {
        const loc = deployLocation(this.map, 0);
        p.hull = lifeOf(p);
        p.safe = 3.5;
        p.vx = p.vy = 0;
        p.x = loc.x;
        p.y = loc.y;
        if (this.phase === "rise") {
          const q2 = this.online.find((o) => o !== p && !o.down && !o.escaped);
          if (q2) {
            this.positionNearTeam(p);
          } else {
            p.y = clamp(this.wall - 615, 267, this.map.height - 200);
            slide(p, this.map);
          }
        } else {
          this.positionNearTeam(p);
          if (!this.finish) this.remaining = Math.max(0, this.remaining - 5);
        }
        this.emit("revive", p);
      }
      collect(p) {
        for (const g of this.gifts) {
          if (g.taken || g.kind === 1 || !near(p, g, 67)) continue;
          g.taken = true;
          if (g.kind === 0) {
            if (!this.finish && !this.overtime) this.remaining += 8;
            this.score += 40;
          }
          if (g.kind === 2) {
            p.boost = 0;
            p.safe = 2.2;
            this.score += 75;
          }
          this.emit("pickup", p, !g.kind && (this.finish || this.overtime) ? 3 : g.kind);
        }
        if (near(p, this.map.dock, DOCK_RADIUS)) {
          if (this.phase === "rise") {
            p.escaped = true;
            this.lit++;
            this.score += 350;
            this.emit("gate", p);
            if (!this.finish) this.finish = 8;
          } else if (p.hull < lifeOf(p)) {
            p.heal += STEP;
            if (p.heal >= 1.15) {
              p.heal = 0;
              p.hull++;
              this.emit("heal", p);
            }
          }
        } else p.heal = 0;
      }
      deposit(p, remote = false) {
        const before = this.lit;
        if (remote) redeem(this, p);
        else follow(this, p);
        if (this.lit === before) return;
        this.total += this.lit - before;
        this.chain = this.time - this.lastBank < 5 ? Math.min(5, this.chain + 1) : 1;
        this.lastBank = this.time;
        if (this.chain > 1) {
          const bonus = 50 * (this.chain - 1);
          this.score += bonus;
          this.emit("combo", p, this.chain, bonus);
        }
      }
      pilot(p) {
        const u = p.u;
        if (u.a & CALL && p.call <= 0) {
          if (handoff(this, p)) p.call = 0.66;
          else {
            p.call = 1.42;
            this.emit("ping", p, p.down > 0 ? 1 : 0);
          }
        }
        p.call -= STEP;
        if (p.down > 0) {
          p.vx *= 0.89;
          p.vy *= 0.89;
          p.x += p.vx * STEP;
          p.y += p.vy * STEP;
          slide(p, this.map);
          p.down = Math.max(0, p.down - STEP);
          if (!p.down) this.revive(p);
        } else if (!p.escaped) {
          p.ran = true;
          p.safe = Math.max(0, p.safe - STEP);
          const old = p.dash;
          steer(p, u.aim || !u.x && !u.y && u.tap || u, this.map);
          if (p.dash > old) this.emit("boost", p);
          if (u.a & SONAR) {
            const hit = pulse(this, p);
            if (hit) {
              spin(this, p, hit.other);
              resonate(this, p, hit);
              counter(this, p, hit);
              callCalf(this, p, hit);
            }
          }
          strike(this, p);
          if (p.count) this.deposit(p);
          this.collect(p);
          if (this.phase === "rise" && !p.escaped && p.y > this.wall && !p.safe) {
            this.hit(p, { x: p.x, y: p.y + 20 });
            p.vy = -950;
          }
        }
        p.applied = p.ack;
        u.a = 0;
        u.aim = u.tap = null;
      }
      complete() {
        const b = this.overtime ? 0 : Math.max(0, Math.ceil(this.remaining) * 3);
        this.score += b;
        this.results.push({
          zone: this.zone,
          saved: this.lit,
          goal: this.quota,
          time: Math.floor(this.time),
          bonus: b
        });
        if (this.stage === 3) return this.load(3, 5);
        this.change("camp");
        this.remaining = 32;
        for (const p of this.players) {
          p.choices = offers(this.seed, p.id, this.stage, p.mods);
          p.pick = -1;
          p.vote = -1;
          p.count = 0;
        }
      }
      nextStage() {
        const votes = [0, 0];
        for (const p of this.players) {
          if (p.online && p.vote >= 0) votes[p.vote]++;
          const mod = p.choices.includes(p.pick) ? p.pick : p.choices[0];
          p.mods |= 1 << mod;
        }
        const route = votes[0] === votes[1] ? this.seed >> this.stage & 1 : Number(votes[1] > votes[0]);
        this.load(this.stage + 1, this.stage * 2 - 1 + route);
      }
      end(success) {
        if (success) this.score += 1e3;
        this.score = Math.round(this.score * SKILLS[this.skill].factor);
        this.change(success ? "win" : "loss");
      }
      select(p, pick, vote) {
        if (this.phase !== "camp" || !p.choices.includes(pick) || ![0, 1].includes(vote)) return;
        p.pick = pick;
        p.vote = vote;
        this.dirty = true;
      }
      step() {
        if (this.paused || !this.players.some((p) => p.online) || this.phase === "lobby" || isEnd(this.phase))
          return;
        this.k++;
        this.time += STEP;
        this.remaining = Math.max(0, this.remaining - STEP);
        if (this.phase === "camp") {
          if (this.players.every((p) => !p.online || p.pick >= 0)) this.remaining = Math.min(this.remaining, 2.4);
          if (this.remaining <= 0) this.nextStage();
          return;
        }
        const rise = this.phase === "rise";
        if (rise) this.wall = Math.max(286, this.wall - STEP * [151, 218, 267][this.skill]);
        for (const s of this.stars) {
          if (s.owner === 0 && Math.abs(s.vx) + Math.abs(s.vy) > 0.2) {
            s.x += s.vx * STEP;
            s.y += s.vy * STEP;
            s.vx *= 0.933;
            s.vy *= 0.933;
            slide(s, this.map, 18, 0.4);
          }
        }
        for (const p of this.players) {
          if (p.online) this.pilot(p);
          else if (p.count && this.time >= p.releaseAt) unlink(this, p, true);
        }
        if (this.threads.length) stepThreads(this);
        moveFoes(this);
        stepWarden(this);
        stepCalf(this);
        if (!rise && !this.finish && this.crewSize > 1 && this.k % 30 === 0) {
          const helping = this.players.reduce((n, p) => n + Number(p.online || p.recountAt > this.time), 0);
          if (helping < this.crewSize) {
            this.crewSize = Math.max(1, helping);
            this.quota = this.target();
            this.dirty = true;
          }
        }
        if (this.finish > 0) this.finish = Math.max(0, this.finish - STEP);
        if (rise) {
          if (this.lit && (this.finish <= 0 || this.remaining <= 0 || this.players.every((p) => !p.online || p.escaped)))
            this.end(true);
          else if (!this.lit && this.remaining <= 0) this.end(false);
        } else if (this.lit >= this.quota) {
          if (!this.finish && !this.secured) {
            this.finish = this.overtime ? 1.65 : 10;
            this.secured = true;
            this.emit("gate", this.map.dock);
          }
          if (this.finish <= 0 || this.remaining <= 0 || this.lit === this.stars.length) this.complete();
        } else if (this.remaining <= 0) {
          const carrying = this.players.reduce((sum, p) => sum + (p.online && !p.down ? p.count : 0), 0);
          if (!this.overtime && this.lit + carrying >= this.quota) {
            this.overtime = true;
            this.remaining = 8;
            this.emit("lastLight", this.map.dock);
          } else this.end(false);
        }
      }
    };
  }
});

// shared/wire.js
function describe(g, code) {
  return {
    t: "state",
    code,
    version: VERSION,
    v: PROTOCOL,
    rev: g.rev,
    phase: g.phase,
    seed: g.seed,
    lap: g.lap,
    series: g.series,
    tide: isLive(g.phase) ? g.map.tide : 0,
    stage: g.stage,
    zone: g.zone,
    host: g.host,
    skill: g.skill,
    daily: g.daily,
    quota: g.quota,
    score: g.score,
    total: g.total,
    lit: g.lit,
    results: g.results,
    rescued: g.rescued,
    paused: g.paused,
    remaining: g.remaining,
    roster: g.players.map(
      ({
        id,
        ran,
        family,
        name,
        paint,
        wake,
        online,
        saved,
        hits,
        finds,
        duets,
        best,
        saves,
        passes,
        weaves,
        blocks,
        relics,
        mods,
        vote,
        pick,
        choices
      }) => ({
        id,
        ran,
        family,
        name,
        paint,
        wake,
        online,
        saved,
        hits,
        finds,
        duets,
        best,
        saves,
        passes,
        weaves,
        blocks,
        relics,
        mods,
        vote,
        pick,
        choices
      })
    )
  };
}
function frame(g, now) {
  const base = {
    t: "f",
    r: g.rev,
    n: g.k,
    m: q(now),
    left: q(g.remaining * 100),
    fin: q(g.finish * 100),
    score: g.score,
    lit: g.lit,
    total: g.total,
    wall: q(g.wall)
  };
  if (!isLive(g.phase)) return base;
  return {
    ...base,
    used: g.usedRelics,
    calf: g.calf ? [
      q(g.calf.x * 10),
      q(g.calf.y * 10),
      q(g.calf.vx),
      q(g.calf.vy),
      g.calf.dir,
      g.calf.mode,
      g.calf.guide,
      g.calf.homeAt ? q((g.time - g.calf.homeAt) * 100) : 0
    ] : void 0,
    ot: g.overtime ? 1 : void 0,
    ties: g.threads.length ? g.threads.map(({ a, b, until, blocked }) => [a.id, b.id, q((until - g.time) * 100), Number(blocked)]) : void 0,
    a: g.shell ? [g.shell.open ? 1 : 0, q(Math.max(0, g.shell.until - g.time) * 100)] : null,
    w: g.warden?.mode ? [g.warden.mode, q(g.warden.x), q(g.warden.y), g.warden.dir, q(g.warden.timer * 100), g.warden.pace] : null,
    p: g.players.map((b) => [
      b.id,
      q(b.x * 10),
      q(b.y * 10),
      q(b.vx),
      q(b.vy),
      b.dir,
      q(b.tilt * 1e3),
      q(b.boost * 100),
      q(b.dash * 1e3),
      q(b.dx * 1e3),
      q(b.dy * 1e3),
      q(b.pulse * 100),
      b.count,
      b.hull,
      q(b.safe * 100),
      q(b.down * 100),
      b.escaped ? 1 : 0,
      b.applied ?? 0,
      b.saved,
      b.finds,
      q(Math.max(0, b.call) * 100),
      q(b.ember * 100)
    ]),
    s: g.stars.filter((b) => b.owner >= 0).map((b) => [b.id, q(b.x), q(b.y), b.owner, b.order, (b.passed ? 1 : 0) | (b.woven ? 2 : 0)]),
    f: g.foes.map((b) => [
      b.id,
      q(b.x),
      q(b.y),
      q(b.vx),
      q(b.vy),
      b.mode,
      q(Math.max(-1, b.timer) * 100),
      q(b.stun * 100),
      q(b.dx * 100),
      q(b.dy * 100)
    ]),
    g: g.gifts.reduce((bits, b, i) => b.taken ? bits | 1 << i : bits, 0),
    e: g.events.slice()
  };
}
var q;
var init_wire = __esm({
  "shared/wire.js"() {
    init_design();
    q = Math.round;
  }
});

// server/rooms.js
function validInput(u) {
  return u.length === 5 && Number.isSafeInteger(u[1]) && u[1] > 0 && u[1] < 2 ** 31 && Number.isFinite(u[2]) && Math.abs(u[2]) <= 1 && Number.isFinite(u[3]) && Math.abs(u[3]) <= 1 && Number.isInteger(u[4]) && u[4] >= 0 && u[4] < 8;
}
function availableName(g, name, p) {
  const taken = (str) => g.players.some((q2) => q2 !== p && q2.name.toLowerCase() === str.toLowerCase());
  if (!taken(name)) return name;
  const stem = Array.from(name).slice(0, 14).join("").trimEnd();
  let i = 2;
  while (taken(stem + " " + i)) i++;
  return stem + " " + i;
}
function availablePaint(g, paint, p) {
  const first = Number.isInteger(paint) && paint >= 0 && paint < 6 ? paint : 0;
  for (let i = 0; i < 6; i++)
    if (!g.players.some((q2) => q2 !== p && q2.paint === (first + i) % 6)) return (first + i) % 6;
  return first;
}
var import_node_crypto, ROOM_LIMIT, CLIENT_LIMIT, RESERVE_MS, roomCode, token, Buckets, Rooms;
var init_rooms = __esm({
  "server/rooms.js"() {
    import_node_crypto = require("node:crypto");
    init_game();
    init_design();
    init_motion();
    init_wire();
    ROOM_LIMIT = 16;
    CLIENT_LIMIT = 56;
    RESERVE_MS = 75e3;
    roomCode = () => Array.from({ length: 5 }, () => CODELETTERS[(0, import_node_crypto.randomInt)(CODELETTERS.length)]).join("");
    token = () => (0, import_node_crypto.randomBytes)(24).toString("base64url");
    Buckets = class {
      constructor(size, perSecond) {
        this.size = size;
        this.a = size;
        this.speed = perSecond / 1e3;
        this.last = performance.now();
      }
      take(now = performance.now()) {
        this.a = Math.min(this.size, this.a + Math.max(0, now - this.last) * this.speed);
        this.last = now;
        if (this.a < 1) return false;
        this.a--;
        return true;
      }
    };
    Rooms = class {
      rooms = /* @__PURE__ */ new Map();
      clients = /* @__PURE__ */ new Set();
      constructor({ revision = "local", source = "local" } = {}) {
        this.revision = revision;
        this.source = source;
      }
      attach(wire, now = performance.now(), join2) {
        if (this.clients.size >= CLIENT_LIMIT) {
          const room = this.rooms.get(join2?.code);
          const replacing = this.clients.size === CLIENT_LIMIT && typeof join2?.resume === "string" && room?.g.players.some((p) => p.resume === join2.resume && room.links.has(p.id));
          if (!replacing) {
            wire.close();
            return null;
          }
        }
        const client = {
          wire,
          connected: now,
          last: now,
          input: now,
          spam: new Buckets(105, 65),
          buttons: new Buckets(20, 5),
          bad: 0,
          room: null,
          p: null
        };
        this.clients.add(client);
        return client;
      }
      reject(c, why) {
        c.wire.send(JSON.stringify({ t: "error", why }));
        this.detach(c, true);
        c.wire.close();
      }
      invalid(c) {
        if (++c.bad >= 6) this.reject(c, "invalid");
      }
      join(c, msg, now) {
        if (msg.v !== PROTOCOL) {
          this.reject(c, "version");
          return;
        }
        const code = msg.code;
        if (typeof code !== "string" || code.length > 5 || typeof msg.name !== "string" || msg.name.length > 64)
          return this.reject(c, "invalid");
        let room = this.rooms.get(code);
        if (!code) {
          if (this.rooms.size >= ROOM_LIMIT) return this.reject(c, "capacity");
          let fresh;
          do {
            fresh = roomCode();
          } while (this.rooms.has(fresh));
          room = { g: new Game(), code: fresh, links: /* @__PURE__ */ new Map(), last: now, activity: now, acc: 0, sent: -1e4 };
          this.rooms.set(fresh, room);
        }
        if (!room) return this.reject(c, "missing");
        const { g } = room;
        let p = typeof msg.resume === "string" && msg.resume && g.players.find((q2) => q2.resume === msg.resume);
        if (!p) {
          if (msg.resume) return this.reject(c, "expired");
          if (g.players.length >= MAX_PLAYERS) return this.reject(c, "full");
          const name = normalizeName(msg.name) || "Пилот";
          p = g.add(availableName(g, name), availablePaint(g, msg.paint));
          if (validWake(msg.wake)) p.wake = msg.wake;
          p.resume = token();
        } else {
          const old = room.links.get(p.id);
          if (old) {
            room.links.delete(p.id);
            this.clients.delete(old);
            old.wire.send(JSON.stringify({ t: "error", why: "replaced" }));
            old.wire.close();
          }
          p.ack = p.applied = 0;
          p.u = { x: 0, y: 0, a: 0 };
          g.returnPlayer(p);
        }
        c.room = room;
        c.p = p;
        room.links.set(p.id, c);
        room.activity = now;
        c.wire.send(
          JSON.stringify({
            t: "hello",
            id: p.id,
            code: room.code,
            resume: p.resume,
            v: PROTOCOL,
            revision: this.revision,
            source: this.source
          })
        );
        this.send(room, now, true);
      }
      accept(c, msg, now = performance.now()) {
        if (!this.clients.has(c)) return;
        if (!c.spam.take(now)) return this.reject(c, "rate");
        if (!msg || typeof msg !== "object") return this.invalid(c);
        c.last = now;
        if (!c.room) {
          if (msg.t !== "join") return this.reject(c, "invalid");
          return this.join(c, msg, now);
        }
        const { p, room } = c, { g } = room;
        if (Array.isArray(msg)) {
          if (!validInput(msg)) return this.invalid(c);
          if (msg[0] !== g.rev || p.ack >= msg[1] || !isLive(g.phase) || g.paused) return;
          const [, seq, x, y, a] = msg;
          p.ack = seq;
          c.input = now;
          if (x || y || a) room.activity = now;
          if (a & DASH) p.u.aim = { x, y, a };
          if (!p.u.x && !p.u.y && (x || y)) p.u.tap = { x, y, a };
          p.u.x = x;
          p.u.y = y;
          p.u.a |= a;
          return;
        }
        if (!c.buttons.take(now)) return this.invalid(c);
        if (msg.t === "ping" && Number.isFinite(msg.sent)) {
          c.wire.send(JSON.stringify({ t: "pong", sent: msg.sent, now: Math.round(now) }));
          return;
        }
        if (msg.t === "leave") {
          this.detach(c, true, now);
          c.wire.close();
          return;
        }
        if (msg.t === "sync") {
          c.wire.send(JSON.stringify(describe(g, room.code)));
          return;
        }
        if (msg.r !== g.rev) return;
        room.activity = now;
        const setup = g.phase === "lobby" || isEnd(g.phase);
        if (msg.t === "sign" && isLive(g.phase) && !g.paused) {
          if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n >= SIGNS.length) return this.invalid(c);
          if (g.time - p.signAt < 2.2 || g.online.length < 2) return;
          p.signAt = g.time;
          g.emit("sign", p, msg.n, p.paint);
        } else if (msg.t === "pin" && isLive(g.phase) && !g.paused) {
          if (!Number.isInteger(msg.x) || !Number.isInteger(msg.y) || msg.x < 0 || msg.x > g.map.width || msg.y < 0 || msg.y > g.map.height)
            return this.invalid(c);
          if (g.time - p.pinAt < 1.38) return;
          p.pinAt = g.time;
          g.emit("pin", { x: msg.x, y: msg.y, id: p.id }, p.paint);
        } else if (msg.t === "profile" && setup) {
          if (typeof msg.name === "string" && msg.name.length <= 64)
            p.name = availableName(g, normalizeName(msg.name) || p.name, p);
          if (msg.paint !== void 0) p.paint = availablePaint(g, msg.paint, p);
          if (validWake(msg.wake)) p.wake = msg.wake;
          g.dirty = true;
        } else if (msg.t === "pick") g.select(p, msg.pick, msg.vote);
        else if (p.id === g.host) {
          if (msg.t === "options" && setup && [0, 1, 2].includes(msg.skill) && typeof msg.daily === "boolean") {
            g.daily = msg.daily;
            g.skill = g.daily ? 1 : msg.skill;
            g.dirty = true;
          } else if (msg.t === "start" && setup) {
            g.start(g.daily ? dailySeed() : (0, import_node_crypto.randomInt)(4294967296), g.skill, g.daily);
          } else if (msg.t === "continue" && g.phase === "win" && !g.daily) {
            g.start((0, import_node_crypto.randomInt)(4294967296), g.skill, false, true);
          } else if (msg.t === "lobby" && isEnd(g.phase)) g.lobby();
          else if (msg.t === "pause" && (isLive(g.phase) || g.phase === "camp") && g.online.length === 1 && typeof msg.value === "boolean") {
            g.paused = msg.value;
            p.u = { x: 0, y: 0, a: 0 };
            g.dirty = true;
          }
        }
        if (g.dirty) this.send(room, now, true);
      }
      detach(c, leave = false, now = performance.now()) {
        if (!this.clients.delete(c)) return;
        const { room, p } = c;
        if (!room || room.links.get(p.id) !== c) return;
        room.links.delete(p.id);
        if (leave) room.g.remove(p);
        else {
          p.lost = now;
          room.g.disconnect(p, true);
        }
        if (!room.g.players.length) this.rooms.delete(room.code);
        else this.send(room, now, true);
      }
      send(room, now, force = false) {
        const { g, links } = room;
        let meta;
        if (g.dirty || force) {
          meta = JSON.stringify(describe(g, room.code));
          g.dirty = false;
        }
        const active = isLive(g.phase) || g.phase === "camp";
        const wait = g.paused ? now - room.sent < 990 : g.phase === "camp" ? now - room.sent < 198 : g.k - room.sentTick < 3;
        if (!meta && (!active || wait)) return;
        const packet = active ? JSON.stringify(frame(g, room.last - room.acc * 1e3)) : null;
        for (const c of links.values()) {
          if (meta) c.wire.send(meta);
          if (packet) c.wire.send(packet, true);
        }
        g.events.length = 0;
        room.sent = now;
        room.sentTick = g.k;
      }
      tick(now = performance.now()) {
        for (const c of this.clients) {
          if (now - c.last > (c.room ? 18e3 : 6500)) {
            this.detach(c, false, now);
            c.wire.close();
          } else if (c.p && now - c.input > 360 && (c.p.u.x || c.p.u.y || c.p.u.tap)) {
            c.p.u.x = c.p.u.y = 0;
            c.p.u.tap = null;
          }
        }
        for (const room of this.rooms.values()) {
          const { g } = room;
          for (const p of g.players) if (!p.online && now - p.lost >= RESERVE_MS) g.remove(p);
          if (!g.players.length) {
            this.rooms.delete(room.code);
            continue;
          }
          if (now - room.activity > 12e5) {
            for (const c of room.links.values()) this.reject(c, "idle");
            this.rooms.delete(room.code);
            continue;
          }
          const dt = Math.max(0, Math.min(0.2, (now - room.last) / 1e3));
          room.last = now;
          if (!room.links.size) continue;
          if (isLive(g.phase) || g.phase === "camp") {
            room.acc += dt;
            while (room.acc >= STEP) {
              room.acc -= STEP;
              g.step();
            }
          }
          this.send(room, now);
        }
      }
      close() {
        for (const c of this.clients) c.wire.close();
        this.clients.clear();
        this.rooms.clear();
      }
    };
  }
});

// server/application.js
var application_exports = {};
__export(application_exports, {
  application: () => application
});
function facts(root) {
  const d = (0, import_node_fs.statfsSync)(root);
  return {
    cpus: (0, import_node_os.availableParallelism)(),
    ramMiB: Math.round((0, import_node_os.totalmem)() / MiB),
    freeMiB: Math.round((0, import_node_os.freemem)() / MiB),
    diskFreeMiB: Math.round(d.bavail * d.bsize / MiB),
    node: process.versions.node
  };
}
function validOrigin(req) {
  const h = req.headers.host, origin = req.headers.origin;
  return !!h && (origin === "http://" + h || origin === "https://" + h);
}
function rejectUpgrade(socket, status) {
  socket.end("HTTP/1.1 " + status + " Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
}
function serveFile(req, res, site, path, stamp) {
  if (path === "/") path = "/index.html";
  const type = TYPES[(0, import_node_path.extname)(path)];
  if (!type || !/^\/[A-Za-z0-9_][A-Za-z0-9_.\/-]*$/.test(path) || path.includes("..") || path.includes("/."))
    return false;
  const file = site + path;
  const info = (0, import_node_fs.statSync)(file, { throwIfNoEntry: false });
  if (!info?.isFile()) return false;
  const compressed = (req.headers["accept-encoding"] || "").split(",").some((item) => {
    const m = /^\s*gzip\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*)?$/i.exec(item);
    return m && (m[1] === void 0 || Number(m[1]) > 0);
  }) && (0, import_node_fs.existsSync)(file + ".gz");
  const actual = compressed ? file + ".gz" : file;
  const size = compressed ? (0, import_node_fs.statSync)(actual).size : info.size;
  const tag = '"' + stamp + (compressed ? "-gz-" : "-") + size + "-" + Math.round(info.mtimeMs) + '"';
  res.setHeader("content-type", type);
  res.setHeader("etag", tag);
  res.setHeader("vary", "Accept-Encoding");
  res.setHeader("cache-control", "no-cache");
  if (req.headers["if-none-match"] === tag) {
    res.writeHead(304);
    res.end();
    return true;
  }
  if (compressed) res.setHeader("content-encoding", "gzip");
  res.setHeader("content-length", size);
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  const stream = (0, import_node_fs.createReadStream)(actual);
  res.once("close", () => stream.destroy());
  stream.on("error", () => res.destroy());
  stream.pipe(res);
  return true;
}
function json(res, obj, status = 200) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.writeHead(status);
  res.end(JSON.stringify(obj));
}
function body(req, max) {
  return new Promise((ok, fail) => {
    const chunks = [];
    let count = 0;
    req.on("data", (v) => {
      count += v.length;
      if (count <= max) chunks.push(v);
      else fail();
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        fail();
      }
    });
    req.on("aborted", fail);
    req.on("error", fail);
  });
}
function restHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; connect-src 'self' ws: wss:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
  );
}
function application({ site, source = "local", revision = "local", probe = false }) {
  site = (0, import_node_path.resolve)(site);
  const rooms = new Rooms({ source, revision });
  const sockets = new import_websocket_server.default({
    noServer: true,
    clientTracking: true,
    maxPayload: 1024,
    perMessageDeflate: false
  });
  const relay = /* @__PURE__ */ new Map(), origins = /* @__PURE__ */ new Map();
  const startup = facts(site);
  let ready = !probe, selfTest3 = null, draining = false;
  function rate(socket, join2) {
    const ip = socket.remoteAddress;
    let row = origins.get(ip);
    if (!row) {
      if (origins.size >= 1024) return false;
      origins.set(ip, row = { opens: new Buckets(30, 4), posts: new Buckets(220, 146) });
    }
    row.time = performance.now();
    return join2 ? row.opens.take() : row.posts.take();
  }
  function health() {
    return {
      service: "surprise",
      version: VERSION,
      protocol: PROTOCOL,
      revision,
      source,
      ready,
      players: [...rooms.rooms.values()].reduce((s, r) => s + r.links.size, 0),
      rooms: rooms.rooms.size,
      transports: rooms.clients.size,
      boot: startup,
      selfTest: selfTest3
    };
  }
  async function handleRelay(req, res) {
    if (!ready || draining || !validOrigin(req) || req.headers["content-type"] !== "application/json")
      return json(res, {}, 403);
    if (!rate(req.socket, false)) return json(res, {}, 429);
    if (!Number.isInteger(Number(req.headers["content-length"])) || Number(req.headers["content-length"]) > 4096)
      return json(res, {}, 413);
    let b;
    try {
      b = await body(req, 4096);
    } catch {
      return json(res, {}, 400);
    }
    if (!b || !Array.isArray(b.q) || b.q.length > 24 || draining) return json(res, {}, 400);
    let row;
    if (b.open === true) {
      if (b.q[0]?.t !== "join" || !rate(req.socket, true)) return json(res, {}, 429);
      row = {
        key: token(),
        queue: [],
        latest: null,
        credit: new Buckets(44, 34),
        inbox: /* @__PURE__ */ new Map(),
        seen: 0,
        page: 0
      };
      const wire = {
        send(data, isFrame) {
          if (!isFrame) {
            if (row.queue.length < 32) row.queue.push(JSON.parse(data));
            else {
              relay.delete(row.key);
              rooms.detach(row.c);
            }
          } else {
            const f = JSON.parse(data);
            if (row.latest?.e?.length && f.r === row.latest.r) f.e = row.latest.e.concat(f.e || []).slice(-64);
            row.latest = f;
          }
        },
        close() {
          relay.delete(row.key);
        }
      };
      relay.set(row.key, row);
      row.c = rooms.attach(wire, performance.now(), b.q[0]);
      if (!row.c) return json(res, {}, 429);
    } else row = relay.get(b.id);
    if (!row || !row.c) return json(res, {}, 410);
    if (!row.credit.take()) return json(res, {}, 429);
    row.c.last = performance.now();
    if (b.open === true || b.i === void 0) {
      for (const msg of b.q) rooms.accept(row.c, msg);
    } else {
      const i = b.i;
      if (!Number.isSafeInteger(i) || i <= row.seen || i > row.seen + RELAY_WINDOW || row.inbox.has(i))
        return json(res, {}, 400);
      row.inbox.set(i, b.q);
      while (row.inbox.has(row.seen + 1)) {
        const n = ++row.seen;
        for (const msg of row.inbox.get(n)) rooms.accept(row.c, msg);
        row.inbox.delete(n);
      }
    }
    const packets = row.queue.splice(0);
    if (row.latest) {
      packets.push(row.latest);
      row.latest = null;
    }
    json(res, { id: row.key, packets, page: row.page++, seen: row.seen });
  }
  const server = (0, import_node_http.createServer)(
    { maxHeaderSize: 8192, requestTimeout: 1e4, headersTimeout: 8e3, keepAliveTimeout: 5e3 },
    (req, res) => {
      restHeaders(res);
      const path = req.url.split("?", 1)[0];
      if (path === "/relay" && req.method === "POST") {
        handleRelay(req, res).catch(() => res.destroy());
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, {}, 405);
      if (path === "/health") return json(res, health(), ready && !draining ? 200 : 503);
      if (!ready || draining) return json(res, {}, 503);
      try {
        if (serveFile(req, res, site, path, source)) return;
      } catch {
        res.destroy();
        return;
      }
      json(res, {}, 404);
    }
  );
  server.maxConnections = CLIENT_LIMIT * RELAY_WINDOW + 32;
  server.on("upgrade", (req, socket, head) => {
    socket.on("error", () => {
    });
    if (!validOrigin(req) || req.url !== "/ws" || draining || !ready && req.socket.remoteAddress !== req.socket.localAddress)
      return rejectUpgrade(socket, 403);
    if (rooms.clients.size >= CLIENT_LIMIT || !rate(socket, true)) return rejectUpgrade(socket, 429);
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.on("error", () => {
      });
      const wire = {
        send(data, disposable) {
          if (ws.readyState !== 1) return;
          if (ws.bufferedAmount > 256 * 1024) return ws.terminate();
          if (!disposable || ws.bufferedAmount < 48 * 1024) ws.send(data);
        },
        close() {
          ws.close(1e3);
          setTimeout(() => {
            if (ws.readyState !== 3) ws.terminate();
          }, 450).unref();
        }
      };
      const c = rooms.attach(wire);
      if (!c) return;
      ws.on("message", (data, binary) => {
        if (binary) return rooms.invalid(c);
        let msg;
        try {
          msg = JSON.parse(data.toString("utf8"));
        } catch {
          return rooms.invalid(c);
        }
        rooms.accept(c, msg);
      });
      ws.on("close", () => rooms.detach(c));
    });
  });
  const timer = setInterval(() => {
    if (rooms.clients.size || rooms.rooms.size) rooms.tick();
  }, 1e3 / 120);
  timer.unref();
  const gc = setInterval(() => {
    const now = performance.now();
    for (const [ip, c] of origins) if (now - c.time > 6e4) origins.delete(ip);
  }, 3e4);
  gc.unref();
  function close() {
    draining = true;
    clearInterval(timer);
    clearInterval(gc);
    rooms.close();
    relay.clear();
    for (const w of sockets.clients) w.terminate();
    sockets.close();
    return new Promise((resolve2) => {
      server.close(resolve2);
      server.closeAllConnections();
    });
  }
  return {
    server,
    rooms,
    health,
    close,
    listen(host2 = "127.0.0.1", port2 = 0) {
      return new Promise((resolve2, reject) => {
        server.once("error", reject);
        server.listen(port2, host2, () => {
          server.off("error", reject);
          resolve2(server.address().port);
        });
      });
    },
    markReady(results) {
      selfTest3 = results;
      ready = true;
    },
    drain() {
      if (!ready || draining || rooms.rooms.size || rooms.clients.size || sockets.clients.size) return false;
      draining = true;
      return close();
    }
  };
}
var import_node_http, import_node_fs, import_node_path, import_node_os, TYPES, MiB, RELAY_WINDOW;
var init_application = __esm({
  "server/application.js"() {
    import_node_http = require("node:http");
    init_wrapper();
    import_node_fs = require("node:fs");
    import_node_path = require("node:path");
    import_node_os = require("node:os");
    init_rooms();
    init_design();
    TYPES = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json",
      ".webmanifest": "application/manifest+json",
      ".txt": "text/plain; charset=utf-8",
      ".woff2": "font/woff2",
      ".mp3": "audio/mpeg",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".webp": "image/webp",
      ".ico": "image/x-icon"
    };
    MiB = 1024 ** 2;
    RELAY_WINDOW = 5;
  }
});

// server/selftest.js
var selftest_exports = {};
__export(selftest_exports, {
  selfTest: () => selfTest
});
async function selfTest(host2, port2, app2) {
  const start2 = performance.now(), origin = "http://" + host2 + ":" + port2;
  const peers = [];
  function wait(p, test) {
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => {
        p.watch.delete(check);
        fail(Error("No startup response"));
      }, 2700);
      function check(m) {
        if (!test(m)) return;
        clearTimeout(timer);
        p.watch.delete(check);
        ok(m);
      }
      p.watch.add(check);
    });
  }
  async function connect(code = "", resume = "") {
    const ws = new wrapper_default("ws://" + host2 + ":" + port2 + "/ws", { origin, handshakeTimeout: 2500 });
    const p = {
      ws,
      watch: /* @__PURE__ */ new Set(),
      send(x) {
        ws.send(JSON.stringify(x));
      }
    };
    peers.push(p);
    ws.on("error", () => {
    });
    ws.on("message", (data) => {
      const msg = JSON.parse(data);
      if (msg.t === "hello") p.hello = msg;
      if (msg.t === "state") p.state = msg;
      for (const check of p.watch) check(msg);
    });
    ws.on("open", () => p.send({ t: "join", v: PROTOCOL, name: "Проверка", paint: 0, code, resume }));
    await wait(p, (m) => m.t === "state");
    return p;
  }
  async function leave(p) {
    if (p.ws.readyState !== 1) return;
    const closed = new Promise((resolve2) => p.ws.once("close", resolve2));
    p.send({ t: "leave" });
    await closed;
  }
  try {
    const first = await connect(), code = first.hello.code;
    const [two, three] = await Promise.all([connect(code), connect(code)]);
    const inPlay = Promise.all(peers.map((p) => wait(p, (m) => m.t === "f" && m.p.length === 3)));
    first.send({ t: "start", r: first.state.rev });
    const [f] = await inPlay;
    const x0 = f.p[0][1];
    const moved = wait(three, (m) => m.t === "f" && m.p[0][1] > x0 + 80 && m.p[0][17] === 1);
    first.send([f.r, 1, 1, 0, 0]);
    await moved;
    const back = two.hello;
    const away = wait(first, (m) => m.t === "state" && m.roster.some((p) => !p.online));
    two.ws.terminate();
    await away;
    const again = await connect(code, back.resume);
    if (again.hello.id !== back.id || again.state.phase !== "dive" || again.state.roster.length !== 3)
      throw Error("Could not resume");
    await Promise.all([leave(first), leave(three), leave(again)]);
    if (app2.rooms.rooms.size || app2.rooms.clients.size) throw Error("Startup cleanup failed");
    return { clients: 3, sync: true, resume: true, ms: Math.round(performance.now() - start2) };
  } finally {
    for (const p of peers) if (p.ws.readyState !== 3) p.ws.terminate();
  }
}
var init_selftest = __esm({
  "server/selftest.js"() {
    init_wrapper();
    init_design();
  }
});

// server/main.cjs
var { application: application2 } = (init_application(), __toCommonJS(application_exports));
var { selfTest: selfTest2 } = (init_selftest(), __toCommonJS(selftest_exports));
var { join } = require("node:path");
var host = process.env.HOST || "127.0.0.1";
var port = Number(process.env.PORT || 4104);
var app = application2({
  site: join(__dirname, "site"),
  source: process.env.SOURCE,
  revision: process.env.RELEASE,
  probe: true
});
async function start() {
  const actual = await app.listen(host, port);
  const check = await selfTest2(host === "0.0.0.0" ? "127.0.0.1" : host, actual, app);
  app.markReady(check);
  console.log("Ready on http://" + host + ":" + actual + "/");
}
process.on("SIGUSR2", () => {
  const closing = app.drain();
  if (closing) closing.then(() => process.exit(0));
});
process.on("SIGTERM", () => app.close().then(() => process.exit(0)));
start().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
