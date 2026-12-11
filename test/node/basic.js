'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const { EventEmitter } = require('node:events');
const { StringDecoder } = require('node:string_decoder');
const getSetup = require('../support/setup');
const request = require('../support/client');

const doesntWorkInHttp2 = !process.env.HTTP2_TEST;

describe('[node] request', () => {
  let setup;
  let base;

  before(async () => {
    setup = await getSetup();
    base = setup.uri;
  });

  describe('with an url', () => {
    it('should preserve the encoding of the url', (done) => {
      request.get(`${base}/url?a=(b%29`).end((error, res) => {
        assert.equal('/url?a=(b%29', res.text);
        done();
      });
    });

    if (doesntWorkInHttp2)
      it('should preserve literal and percent-encoded dot-only path segments', (done) => {
        const http = require('node:http');
        const expected = '/api/v2/../%2e/%2E%2e/error?query=value';
        const server = http.createServer((request_, res) => {
          res.end(request_.url);
        });

        server.listen(0, '127.0.0.1', () => {
          const { port } = server.address();
          request
            .get(`http://127.0.0.1:${port}${expected}#fragment`)
            .end((error, res) => {
              server.close((closeError) => {
                try {
                  assert.ifError(error);
                  assert.ifError(closeError);
                  assert.equal(res.text, expected);
                  done();
                } catch (err) {
                  done(err);
                }
              });
            });
        });
      });

    it('should preserve literal placeholder text alongside dot segments', async () => {
      const expected =
        '/__superagent_dot_segment_0__/../url?name=__superagent_dot_segment_0__';
      const server = http.createServer((request_, res) => {
        res.end(request_.url);
      });

      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
        const { port } = server.address();
        const res = await request
          .get(`http://127.0.0.1:${port}${expected}`)
          .http2(false);
        assert.strictEqual(res.text, expected);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });

  describe('with an object', () => {
    it('should format the url', () =>
      request.get(new URL(`${base}/login`)).then((res) => {
        assert.ok(res.ok);
      }));
  });

  describe('without a schema', () => {
    it('should default to http', () =>
      request.get(`${base}/login`).then((res) => {
        assert.equal(res.status, 200);
      }));
  });

  describe('res.toJSON()', () => {
    it('should describe the response', () =>
      request
        .post(`${base}/echo`)
        .send({ foo: 'baz' })
        .then((res) => {
          const object = res.toJSON();
          assert.equal('object', typeof object.header);
          assert.equal('object', typeof object.req);
          assert.equal(200, object.status);
          assert.equal('{"foo":"baz"}', object.text);
        }));
  });

  describe('res.links', () => {
    it('should default to an empty object', () =>
      request.get(`${base}/login`).then((res) => {
        assert.deepEqual(res.links, {});
      }));

    it('should parse the Link header field', (done) => {
      request.get(`${base}/links`).end((error, res) => {
        assert.equal(
          res.links.next,
          'https://api.github.com/repos/visionmedia/mocha/issues?page=2'
        );
        done();
      });
    });
  });

  describe('content-type parameters', () => {
    it('should not clobber response properties', () =>
      request.get(`${base}/content-type-parameter-collision`).then((res) => {
        const charset = 'utf' + '-8';
        assert.equal(typeof res.header, 'object');
        assert.equal(res.header.foo, 'a');
        assert.equal(res.charset, charset);
        assert.equal(typeof res.get, 'function');
        assert.equal(res.get('foo'), 'a');
      }));
  });

  describe('req.unset(field)', () => {
    it('should remove the header field', (done) => {
      request
        .post(`${base}/echo`)
        .unset('User-Agent')
        .end((error, res) => {
          assert.equal(res.header['user-agent'], undefined);
          done();
        });
    });

    it('should remove the default Accept-Encoding', async () => {
      const res = await request
        .get(`${base}/echo-headers`)
        .unset('Accept-Encoding');
      assert.strictEqual(res.body['accept-encoding'], undefined);
    });

    it('should keep the default Accept-Encoding removed across redirects', async () => {
      const res = await request
        .get(`${base}/header`)
        .unset('accept-encoding');
      assert.deepStrictEqual(res.redirects, [`${base}/header/2`]);
      assert.strictEqual(res.body['accept-encoding'], undefined);
    });

    it('should send a header set again after unset', async () => {
      const res = await request
        .get(`${base}/echo-headers`)
        .unset('Accept-Encoding')
        .set('Accept-Encoding', 'identity');
      assert.strictEqual(res.body['accept-encoding'], 'identity');
    });

    it('should remove a header set with different case', async () => {
      const res = await request
        .get(`${base}/echo-headers`)
        .set('x-custom', 'value')
        .unset('X-Custom');
      assert.strictEqual(res.body['x-custom'], undefined);
    });

    it('should still send the default Accept-Encoding', async () => {
      const res = await request.get(`${base}/echo-headers`);
      assert.strictEqual(res.body['accept-encoding'], 'gzip, deflate');
    });
  });

  describe('case-insensitive', () => {
    it('should set/get header fields case-insensitively', () => {
      const request_ = request.post(`${base}/echo`);
      request_.set('MiXeD', 'helloes');
      assert.strictEqual(request_.get('mixed'), 'helloes');
    });

    it('should unset header fields case-insensitively', () => {
      const request_ = request.post(`${base}/echo`);
      request_.set('MiXeD', 'helloes');
      request_.unset('MIXED');
      assert.strictEqual(request_.get('mixed'), undefined);
    });
  });

  describe('req.write(str)', () => {
    it('should write the given data', (done) => {
      const request_ = request.post(`${base}/echo`);
      request_.set('Content-Type', 'application/json');
      assert.equal('boolean', typeof request_.write('{"name"'));
      assert.equal('boolean', typeof request_.write(':"tobi"}'));
      request_.end((error, res) => {
        assert.equal(res.text, '{"name":"tobi"}');
        done();
      });
    });
  });

  describe('req.pipe(stream)', () => {
    it('should pipe the response to the given stream', (done) => {
      const stream = new EventEmitter();

      let buf = '';
      stream.writable = true;

      stream.write = function (chunk) {
        buf += chunk;
      };

      stream.end = function () {
        assert.equal(buf, '{"name":"tobi"}');
        done();
      };

      request.post(`${base}/echo`).send('{"name":"tobi"}').pipe(stream);
    });
  });

  describe('ipv6 address', () => {
    it('should successfully query an ipv6 address', (done) => {
      request
        .get(`http://[::]:${process.env.ZUUL_PORT}/url?a=(b%29`)
        .end((error, res) => {
          assert.equal('/url?a=(b%29', res.text);
          done();
        });
    });

    it('should successfully query an ipv6 address', (done) => {
      request
        .get(`http://[::1]:${process.env.ZUUL_PORT}/url?a=(b%29`)
        .end((error, res) => {
          assert.equal('/url?a=(b%29', res.text);
          done();
        });
    });
  });

  describe('.buffer()', () => {
    it('should enable buffering', (done) => {
      request
        .get(`${base}/custom`)
        .buffer()
        .end((error, res) => {
          assert.ifError(error);
          assert.equal('custom stuff', res.text);
          assert.ok(res.buffered);
          done();
        });
    });
    it("should take precedence over request.buffer['someMimeType'] = false", (done) => {
      const type = 'application/barbaz';
      const send = 'some text';
      request.buffer[type] = false;
      request
        .post(`${base}/echo`)
        .type(type)
        .send(send)
        .buffer()
        .end((error, res) => {
          delete request.buffer[type];
          assert.ifError(error);
          assert.equal(res.type, type);
          assert.equal(send, res.text);
          assert.ok(res.buffered);
          done();
        });
    });
  });

  describe('.buffer(false)', () => {
    it('should disable buffering', (done) => {
      request
        .post(`${base}/echo`)
        .type('application/x-dog')
        .send('hello this is dog')
        .buffer(false)
        .end((error, res) => {
          assert.ifError(error);
          assert.equal(null, res.text);
          assert.deepEqual(res.body, {});
          let string_ = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            string_ += chunk;
          });
          res.on('end', () => {
            assert.equal(string_, 'hello this is dog');
            done();
          });
        });
    });

    it("should take precedence over request.buffer['someMimeType'] = true", (done) => {
      const type = 'application/foobar';
      const send = 'hello this is a dog';
      request.buffer[type] = true;
      request
        .post(`${base}/echo`)
        .type(type)
        .send(send)
        .buffer(false)
        .end((error, res) => {
          delete request.buffer[type];
          assert.ifError(error);
          assert.equal(null, res.text);
          assert.equal(res.type, type);
          assert.equal(res.buffered, false);
          assert.deepEqual(res.body, {});
          let string_ = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            string_ += chunk;
          });
          res.on('end', () => {
            assert.equal(string_, send);
            done();
          });
        });
    });
  });

  describe('.withCredentials()', () => {
    it('should not throw an error when using the client-side "withCredentials" method', (done) => {
      request
        .get(`${base}/custom`)
        .withCredentials()
        .end((error, res) => {
          assert.ifError(error);
          done();
        });
    });
  });

  describe('.agent()', () => {
    it('should return the defaut agent', (done) => {
      const agent = request.post(`${base}/echo`).agent();
      assert.equal(agent, false);
      done();
    });
  });

  describe('.agent(undefined)', () => {
    it('should set an agent to undefined and ensure it is chainable', (done) => {
      const request_ = request.get(`${base}/echo`);
      const returnValue = request_.agent(undefined);
      assert.equal(returnValue, request_);
      assert.strictEqual(request_.agent(), undefined);
      done();
    });
  });

  describe('.agent(new http.Agent())', () => {
    it('should set passed agent', (done) => {
      const http = require('node:http');
      const request_ = request.get(`${base}/echo`);
      const agent = new http.Agent();
      const returnValue = request_.agent(agent);
      assert.equal(returnValue, request_);
      assert.equal(request_.agent(), agent);
      done();
    });
  });

  describe('.agent({ cert: "cert", key: "key" })', () => {
    it('should reject configuration objects with a helpful error', () => {
      assert.throws(
        () =>
          request
            .get('https://example.com')
            .agent({ cert: 'cert', key: 'key' }),
        /Did you mean to use .cert\(\) and .key\(\)\?/
      );
    });

    it('should preserve Agent-compatible objects', () => {
      const agent = { addRequest() {} };
      const request_ = request.get(`${base}/echo`).agent(agent);
      assert.strictEqual(request_.agent(), agent);
    });
  });

  describe('with a content type other than application/json or text/*', () => {
    it('should still use buffering', () => {
      return request
        .post(`${base}/echo`)
        .type('application/x-dog')
        .send('hello this is dog')
        .then((res) => {
          assert.equal(res.text, null);
          assert.equal(res.body.toString(), 'hello this is dog');
          assert.equal(res.buffered, true);
        });
    });
  });

  describe('content-length', () => {
    it('should be set to the byte length of a non-buffer object', (done) => {
      const decoder = new StringDecoder('utf8');
      let img = fs.readFileSync(`${__dirname}/fixtures/test.png`);
      img = decoder.write(img);
      request
        .post(`${base}/echo`)
        .type('application/x-image')
        .send(img)
        .buffer(false)
        .end((error, res) => {
          assert.ifError(error);
          assert.equal(res.buffered, false);
          assert.equal(res.header['content-length'], Buffer.byteLength(img));
          done();
        });
    });

    it('should be set to the length of a buffer object', (done) => {
      const img = fs.readFileSync(`${__dirname}/fixtures/test.png`);
      request
        .post(`${base}/echo`)
        .type('application/x-image')
        .send(img)
        .buffer(true)
        .end((error, res) => {
          assert.ifError(error);
          assert(res.buffered);
          assert.equal(res.header['content-length'], img.length);
          done();
        });
    });
  });

  if (doesntWorkInHttp2)
    it('should send body with .get().send()', (next) => {
      request
        .get(`${base}/echo`)
        .set('Content-Type', 'text/plain')
        .send('wahoo')
        .end((error, res) => {
          try {
            assert.equal(res.text, 'wahoo');
            next();
          } catch (err) {
            next(err);
          }
        });
    });
});
