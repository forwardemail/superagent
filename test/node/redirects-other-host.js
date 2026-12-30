'use strict';
const assert = require('node:assert');
const request = require('../support/client');
const express = require('../support/express');

const app = express();
const app2 = express();
const should = require('should');
let http = require('node:http');

if (process.env.HTTP2_TEST) {
  http = require('node:http2');
}

let base = 'http://localhost';
let server;
before(function listen(done) {
  server = http.createServer(app);
  server = server.listen(0, function listening() {
    base += `:${server.address().port}`;
    done();
  });
});

let base2 = 'http://localhost';
let server2;
before(function listen(done) {
  server2 = http.createServer(app2);
  server2 = server2.listen(0, function listening() {
    base2 += `:${server2.address().port}`;
    done();
  });
});

app.all('/test-301', (request_, res) => {
  res.redirect(301, `${base2}/`);
});
app.all('/test-302', (request_, res) => {
  res.redirect(302, `${base2}/`);
});
app.all('/test-303', (request_, res) => {
  res.redirect(303, `${base2}/`);
});
app.all('/test-307', (request_, res) => {
  res.redirect(307, `${base2}/`);
});
app.all('/test-308', (request_, res) => {
  res.redirect(308, `${base2}/`);
});
app.all('/test-307-credentials', (request_, res) => {
  res.redirect(307, `${base2}/credentials`);
});
app.all('/test-308-credentials', (request_, res) => {
  res.redirect(308, `${base2}/credentials`);
});
app.all('/test-307-same-origin-credentials', (request_, res) => {
  res.redirect(307, `${base}/credentials`);
});
// 305 is followed by isRedirect() but was handled by none of the status
// branches, so it carried credentials to whatever host it named.
app.all('/test-305-credentials', (request_, res) => {
  res.status(305).location(`${base2}/credentials`).end();
});
app.all('/test-301-credentials', (request_, res) => {
  res.redirect(301, `${base2}/credentials`);
});

app2.all('/', (request_, res) => {
  res.send(request_.method);
});
app2.all('/credentials', (request_, res) => {
  res.json({
    method: request_.method,
    authorization: request_.headers.authorization,
    cookie: request_.headers.cookie,
    proxyAuthorization: request_.headers['proxy-authorization']
  });
});
app.all('/credentials', (request_, res) => {
  res.json({
    method: request_.method,
    authorization: request_.headers.authorization,
    cookie: request_.headers.cookie
  });
});

describe('request.get', () => {
  describe('on 301 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.get(`${base}/test-301`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 302 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.get(`${base}/test-302`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 303 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.get(`${base}/test-303`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 307 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.get(`${base}/test-307`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 308 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.get(`${base}/test-308`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
});

describe('request.post', () => {
  describe('on 301 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.post(`${base}/test-301`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 302 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.post(`${base}/test-302`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 303 redirect', () => {
    it('should follow Location with a GET request', (done) => {
      const request_ = request.post(`${base}/test-303`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('GET');
        done();
      });
    });
  });
  describe('on 307 redirect', () => {
    it('should follow Location with a POST request', (done) => {
      const request_ = request.post(`${base}/test-307`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('POST');
        done();
      });
    });

    it('should strip credentials on a cross-origin redirect', () =>
      request
        .post(`${base}/test-307-credentials`)
        .set('Authorization', 'Bearer secret-token')
        .set('Cookie', 'sid=123456')
        .redirects(1)
        .then((res) => {
          res.body.should.eql({ method: 'POST' });
        }));

    it('should preserve credentials on a same-origin redirect', () =>
      request
        .post(`${base}/test-307-same-origin-credentials`)
        .set('Authorization', 'Bearer secret-token')
        .set('Cookie', 'sid=123456')
        .redirects(1)
        .then((res) => {
          res.body.should.eql({
            method: 'POST',
            authorization: 'Bearer secret-token',
            cookie: 'sid=123456'
          });
        }));
  });
  describe('on 308 redirect', () => {
    it('should follow Location with a POST request', (done) => {
      const request_ = request.post(`${base}/test-308`).redirects(1);
      request_.end((error, res) => {
        const headers = request_.req.getHeaders
          ? request_.req.getHeaders()
          : request_.req._headers;
        headers.host.should.eql(`localhost:${server2.address().port}`);
        res.status.should.eql(200);
        res.text.should.eql('POST');
        done();
      });
    });

    it('should strip credentials on a cross-origin redirect', () =>
      request
        .post(`${base}/test-308-credentials`)
        .set('Authorization', 'Bearer secret-token')
        .set('Cookie', 'sid=123456')
        .redirects(1)
        .then((res) => {
          res.body.should.eql({ method: 'POST' });
        }));
  });
});

describe('cross-origin redirects and credentials', () => {
  // Every one of these sends a secret the caller meant for `base` and checks
  // that `base2`, a different origin, never receives it.
  it('should not send credentials to another origin on a 305', (done) => {
    request
      .get(`${base}/test-305-credentials`)
      .set('Authorization', 'Bearer secret-token')
      .set('Cookie', 'session=secret-session')
      .redirects(1)
      .end((error, res) => {
        if (error) return done(error);
        assert.strictEqual(res.body.authorization, undefined);
        assert.strictEqual(res.body.cookie, undefined);
        done();
      });
  });

  it('should not send Proxy-Authorization to another origin', (done) => {
    request
      .get(`${base}/test-301-credentials`)
      .set('Proxy-Authorization', 'Basic proxy-secret')
      .redirects(1)
      .end((error, res) => {
        if (error) return done(error);
        assert.strictEqual(res.body.proxyAuthorization, undefined);
        done();
      });
  });

  it('should drop credentials whatever case the header was set in', (done) => {
    request
      .get(`${base}/test-301-credentials`)
      .set('AUTHORIZATION', 'Bearer secret-token')
      .redirects(1)
      .end((error, res) => {
        if (error) return done(error);
        assert.strictEqual(res.body.authorization, undefined);
        done();
      });
  });

  it('should keep credentials when the origin does not change', (done) => {
    request
      .get(`${base}/test-307-same-origin-credentials`)
      .set('Authorization', 'Bearer secret-token')
      .redirects(1)
      .end((error, res) => {
        if (error) return done(error);
        assert.strictEqual(res.body.authorization, 'Bearer secret-token');
        done();
      });
  });
});
